const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { parseTiempo, formatTiempo, createReminder, getUserReminders, cancelReminder } = require('../../modules/reminders');
const { makeEmbed } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('recordatorio')
        .setDescription('⏰ Programar o consultar tus recordatorios')
        .addSubcommand(sub =>
            sub.setName('crear')
                .setDescription('⏰ Programar un nuevo recordatorio por DM')
                .addStringOption(o =>
                    o.setName('tiempo')
                        .setDescription('¿En cuánto tiempo? Ej: 10m, 2h, 1d, 1h30m')
                        .setRequired(true))
                .addStringOption(o =>
                    o.setName('mensaje')
                        .setDescription('¿Qué querés recordar?')
                        .setRequired(true)
                        .setMaxLength(300))
        )
        .addSubcommand(sub =>
            sub.setName('lista')
                .setDescription('📋 Ver o cancelar tus recordatorios activos')
                .addIntegerOption(o =>
                    o.setName('cancelar_id')
                        .setDescription('ID del recordatorio a cancelar')
                        .setRequired(false))
        ),

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const subcommand = interaction.options.getSubcommand() || 'crear';
        const userId = interaction.user.id;

        if (subcommand === 'crear') {
            const tiempoStr = interaction.options.getString('tiempo');
            const mensaje = interaction.options.getString('mensaje');
            const ms = parseTiempo(tiempoStr);

            if (ms < 10000) {
                return interaction.editReply({
                    embeds: [makeEmbed({
                        title: 'Tiempo muy corto',
                        description: '**Tiempo mínimo:** 10 segundos.\nEjemplo: `10s`, `5m`, `2h`, `1d`.',
                        tone: 'error',
                        footer: 'Recordatorios',
                    })]
                });
            }

            if (ms > 7 * 24 * 3600 * 1000) {
                return interaction.editReply({
                    embeds: [makeEmbed({
                        title: 'Tiempo demasiado largo',
                        description: '**Tiempo máximo:** 7 días.',
                        tone: 'error',
                        footer: 'Recordatorios',
                    })]
                });
            }

            const userRecs = getUserReminders(userId);
            if (userRecs.length >= 10) {
                return interaction.editReply({
                    embeds: [makeEmbed({
                        title: 'Límite alcanzado',
                        description: `Tenés **${userRecs.length}/10** recordatorios activos.\nUsá \`/recordatorio lista\` para cancelar alguno.`,
                        tone: 'warning',
                        footer: 'Recordatorios',
                    })]
                });
            }

            const expira = Date.now() + ms;
            const expiraTs = Math.floor(expira / 1000);
            const reminder = await createReminder(interaction.client, {
                userId,
                guildId: interaction.guildId,
                message: mensaje,
                remindAt: expira,
            });

            return interaction.editReply({
                embeds: [makeEmbed({
                    title: '⏰ Recordatorio programado',
                    iconURL: interaction.user.displayAvatarURL(),
                    tone: 'success',
                    description:
                        `> 📌 **${mensaje}**\n\n` +
                        `> 🕐 Te avisaré <t:${expiraTs}:R> (\`${formatTiempo(ms)}\`)\n` +
                        `> 📩 Llegará a tu **DM** — asegurate de tenerlos abiertos.`,
                    fields: [
                        { name: '🆔 ID', value: `\`#${reminder.id}\``, inline: true },
                        { name: '⏱️ Cuándo', value: `<t:${expiraTs}:F>`, inline: true },
                        { name: '📋 Activos', value: `\`${userRecs.length + 1}/10\``, inline: true }
                    ],
                    footer: 'Usá /recordatorio lista para ver o cancelar los tuyos',
                    timestamp: true,
                })]
            });
        }

        if (subcommand === 'lista') {
            const cancelId = interaction.options.getInteger('cancelar_id');

            if (cancelId) {
                const deleted = cancelReminder(cancelId, userId);
                if (deleted) {
                    return interaction.editReply({
                        embeds: [makeEmbed({
                            title: 'Recordatorio cancelado',
                            description: `✅ Recordatorio \`#${cancelId}\` cancelado correctamente.`,
                            tone: 'success',
                            footer: 'Recordatorios',
                        })]
                    });
                }
                return interaction.editReply({
                    embeds: [makeEmbed({
                        title: 'Recordatorio no encontrado',
                        description: `No se encontró el recordatorio \`#${cancelId}\` o ya venció.`,
                        tone: 'error',
                        footer: 'Recordatorios',
                    })]
                });
            }

            const reminders = getUserReminders(userId);
            if (reminders.length === 0) {
                return interaction.editReply({
                    embeds: [makeEmbed({
                        title: 'Sin recordatorios',
                        description: 'No tenés recordatorios activos. Usá `/recordatorio crear` para programar uno.',
                        tone: 'info',
                        footer: 'Recordatorios',
                    })]
                });
            }

            const ahora = Date.now();
            const descripcion = reminders
                .sort((a, b) => a.remind_at - b.remind_at)
                .map(r => {
                    const expiraTs = Math.floor(r.remind_at / 1000);
                    const restante = r.remind_at > ahora ? `<t:${expiraTs}:R>` : '*(pendiente)*';
                    const texto = r.message.length > 60 ? `${r.message.slice(0, 57)}...` : r.message;
                    return `> \`#${r.id}\` ${restante}\n> 📌 *${texto}*`;
                })
                .join('\n\n');

            return interaction.editReply({
                embeds: [makeEmbed({
                    title: '⏰ Tus Recordatorios',
                    iconURL: interaction.user.displayAvatarURL(),
                    tone: 'primary',
                    description: descripcion,
                    fields: [{ name: '📊 Total activos', value: `\`${reminders.length}/10\``, inline: true }],
                    footer: 'Para cancelar uno, usá /recordatorio lista cancelar_id:[ID]',
                    timestamp: true,
                })]
            });
        }
    },
};
