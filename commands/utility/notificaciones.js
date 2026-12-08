// ═══════════════════════════════════════════════════════════════
// COMANDO: /notificaciones - Sistema de notificaciones inteligentes
// Prophet Bot v2.9
// ═══════════════════════════════════════════════════════════════

const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { NOTIFICATION_TYPES, getUserPreferences, setNotificationPreference, disableNotification, addKeywordWatch, removeKeywordWatch, getUserKeywords } = require('../../modules/smartNotifications');
const { makeEmbed, notice } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('notificaciones')
        .setDescription('Configurá tus notificaciones personalizadas')
        .addSubcommand(sub =>
            sub.setName('ver')
                .setDescription('Ver tus notificaciones activas'))
        .addSubcommand(sub =>
            sub.setName('streamer')
                .setDescription('Recibir alerta cuando un streamer esté en vivo')
                .addStringOption(opt =>
                    opt.setName('nombre')
                        .setDescription('Nombre del streamer de Twitch')
                        .setRequired(true)
                        .setMaxLength(50))
                .addBooleanOption(opt =>
                    opt.setName('activar')
                        .setDescription('Activar (true) o desactivar (false)')
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('keyword')
                .setDescription('Alerta cuando se mencione una palabra clave')
                .addStringOption(opt =>
                    opt.setName('palabra')
                        .setDescription('Palabra o frase a vigilar')
                        .setRequired(true)
                        .setMaxLength(30))
                .addBooleanOption(opt =>
                    opt.setName('activar')
                        .setDescription('Activar (true) o desactivar (false)')
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('progreso')
                .setDescription('Resumen diario de tu progreso')
                .addBooleanOption(opt =>
                    opt.setName('activar')
                        .setDescription('Activar o desactivar el resumen diario')
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('actividad')
                .setDescription('Alertas de actividad del servidor')
                .addBooleanOption(opt =>
                    opt.setName('activar')
                        .setDescription('Activar o desactivar')
                        .setRequired(true))),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const userId = interaction.user.id;

        switch (subcommand) {
            case 'ver':
                return await showPreferences(interaction, userId);
            case 'streamer':
                return await configStreamer(interaction, userId);
            case 'keyword':
                return await configKeyword(interaction, userId);
            case 'progreso':
                return await configProgress(interaction, userId);
            case 'actividad':
                return await configActivity(interaction, userId);
            default:
                return interaction.reply(notice({
                    title: 'Subcomando inválido',
                    description: 'Subcomando no reconocido.',
                    tone: 'error',
                }));
        }
    }
};

async function showPreferences(interaction, userId) {
    const prefs = getUserPreferences(userId);
    const keywords = getUserKeywords(userId);

    const embed = makeEmbed({
        title: '🔔 Tus Notificaciones',
        tone: 'primary',
        description: 'Configuración actual de tus notificaciones:',
        fields: [
            {
                name: '🔴 Streamers',
                value: prefs.filter(p => p.type === NOTIFICATION_TYPES.STREAMER_LIVE).length > 0
                    ? prefs.filter(p => p.type === NOTIFICATION_TYPES.STREAMER_LIVE).map(p => `• ${p.target}`).join('\n')
                    : 'Ninguno configurado',
                inline: true
            },
            {
                name: '📌 Keywords',
                value: keywords.length > 0
                    ? keywords.map(k => `• "${k}"`).join('\n')
                    : 'Ninguna configurada',
                inline: true
            },
            {
                name: '📊 Resumen Diario',
                value: prefs.some(p => p.type === NOTIFICATION_TYPES.PROGRESS_SUMMARY) ? '✅ Activo' : '❌ Inactivo',
                inline: true
            },
            {
                name: '🏠 Actividad Server',
                value: prefs.some(p => p.type === NOTIFICATION_TYPES.SERVER_ACTIVITY) ? '✅ Activo' : '❌ Inactivo',
                inline: true
            }
        ],
        footer: 'Usá los subcomandos para configurar',
        timestamp: true,
    });

    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

async function configStreamer(interaction, userId) {
    const nombre = interaction.options.getString('nombre').toLowerCase();
    const activar = interaction.options.getBoolean('activar');

    if (activar) {
        setNotificationPreference(userId, NOTIFICATION_TYPES.STREAMER_LIVE, nombre);

        const embed = makeEmbed({
            title: '🔴 Streamer añadido',
            tone: 'success',
            description: `Vas a recibir un DM cuando **${nombre}** esté en vivo en Twitch.`,
            fields: [{ name: 'Streamer', value: nombre, inline: true }],
            thumbnail: `https://unavatar.io/twitch/${nombre}?fallback=https://cdn.7tv.app/emote/6043a6a7123e6ceba45865a4/4x.png`,
            footer: 'Podés configurar hasta 10 streamers',
        });

        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
    disableNotification(userId, NOTIFICATION_TYPES.STREAMER_LIVE, nombre);

    return interaction.reply(notice({
        title: 'Notificación desactivada',
        description: `🔕 Notificaciones desactivadas para **${nombre}**.`,
        tone: 'info',
    }));
}

async function configKeyword(interaction, userId) {
    const palabra = interaction.options.getString('palabra').toLowerCase();
    const activar = interaction.options.getBoolean('activar');

    // Verificar límite
    const currentKeywords = getUserKeywords(userId);
    if (activar && currentKeywords.length >= 10) {
        return interaction.reply(notice({
            title: 'Límite alcanzado',
            description: 'Ya tenés 10 keywords configuradas. Eliminá alguna para agregar nuevas.',
            tone: 'warning',
        }));
    }

    if (activar) {
        addKeywordWatch(userId, palabra);

        const embed = makeEmbed({
            title: '📌 Keyword añadida',
            tone: 'success',
            description: `Vas a recibir un DM cuando alguien mencione **"${palabra}"** en el servidor.`,
            fields: [
                { name: 'Keyword', value: `"${palabra}"`, inline: true },
                { name: 'Keywords activas', value: `${currentKeywords.length + 1}/10`, inline: true }
            ],
            footer: 'Solo funciona en canales donde el bot puede leer mensajes',
        });

        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
    removeKeywordWatch(userId, palabra);

    return interaction.reply(notice({
        title: 'Keyword desactivada',
        description: `🔕 Ya no vas a recibir alertas por **"${palabra}"**.`,
        tone: 'info',
    }));
}

async function configProgress(interaction, userId) {
    const activar = interaction.options.getBoolean('activar');

    if (activar) {
        setNotificationPreference(userId, NOTIFICATION_TYPES.PROGRESS_SUMMARY, 'daily');

        const embed = makeEmbed({
            title: '📊 Resumen Diario Activado',
            tone: 'success',
            description: 'Cada día vas a recibir por DM un resumen con tu progreso:',
            fields: [
                { name: 'Incluye', value: '• XP y nivel actual\n• Mensajes del día\n• Coins ganados\n• Racha de actividad' }
            ],
            footer: 'El resumen se envía a las 00:00 Argentina',
        });

        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
    disableNotification(userId, NOTIFICATION_TYPES.PROGRESS_SUMMARY);

    return interaction.reply(notice({
        title: 'Resumen desactivado',
        description: '🔕 Resumen diario desactivado.',
        tone: 'info',
    }));
}

async function configActivity(interaction, userId) {
    const activar = interaction.options.getBoolean('activar');

    if (activar) {
        setNotificationPreference(userId, NOTIFICATION_TYPES.SERVER_ACTIVITY, 'all');

        const embed = makeEmbed({
            title: '🏠 Alertas de Actividad',
            tone: 'success',
            description: 'Vas a recibir notificaciones cuando haya novedades importantes:',
            fields: [
                { name: 'Eventos', value: '• Nuevos sorteos\n• Eventos especiales\n• Anuncios importantes' }
            ],
            footer: 'Notificaciones',
        });

        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
    disableNotification(userId, NOTIFICATION_TYPES.SERVER_ACTIVITY);

    return interaction.reply(notice({
        title: 'Alertas desactivadas',
        description: '🔕 Alertas de actividad desactivadas.',
        tone: 'info',
    }));
}
