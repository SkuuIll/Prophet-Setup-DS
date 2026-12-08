'use strict';

// ═══════════════════════════════════════════════════════════
//  💎 COMANDO: /fuente — Estilizar Nombres del Clan
// ═══════════════════════════════════════════════════════════

const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    MessageFlags,
} = require('discord.js');
const { makeEmbed, notice } = require('../../utils/discordUI');
const {
    convertText,
    canManageMember,
    applyClanFont,
    applyClanFontToAll,
    restoreMemberFont,
    restoreAllMembersFont,
    getFontStylesList,
    isAutoClanFontEnabled,
    setAutoClanFontEnabled,
    getClanFontStyle,
    setClanFontStyle
} = require('../../modules/clanFont');

const FONT_CHOICES = [
    { name: 'Small Caps (Clanes Gaming) — ᴘʀᴏᴘʜᴇᴛ', value: 'small-caps' },
    { name: 'Sans Bold (Moderna Gruesa) — 𝗣𝗿𝗼𝗽𝗵𝗲𝘁', value: 'bold-sans' },
    { name: 'Serif Bold (Elegante) — 𝐏𝐫𝐨𝐩𝐡𝐞𝐭', value: 'bold-serif' },
    { name: 'Gótica / Fraktur — 𝔓𝔯𝔬𝔭𝔥𝔢𝔱', value: 'gothic' },
    { name: 'Doble Línea (Aesthetic) — ℙ𝕣𝕠𝕡𝕙𝕖𝕥', value: 'double-struck' },
    { name: 'Monospace (Código) — 𝙿𝚛𝚘𝚙𝚑𝚎𝚝', value: 'monospace' }
];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('fuente')
        .setDescription('✨ Gestiona la tipografía estilizada de los nombres de vista del clan')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames)
        .addSubcommand(sub =>
            sub.setName('todos')
                .setDescription('✨ Aplica la fuente estilizada al nombre de vista de todos los miembros del clan')
                .addStringOption(opt =>
                    opt.setName('estilo')
                        .setDescription('Estilo de tipografía (Por defecto: Small Caps)')
                        .setRequired(false)
                        .addChoices(...FONT_CHOICES)
                )
        )
        .addSubcommand(sub =>
            sub.setName('usuario')
                .setDescription('✨ Aplica la fuente estilizada al nombre de vista de un usuario específico')
                .addUserOption(opt =>
                    opt.setName('usuario')
                        .setDescription('Usuario al que se le aplicará la tipografía')
                        .setRequired(true)
                )
                .addStringOption(opt =>
                    opt.setName('estilo')
                        .setDescription('Estilo de tipografía (Por defecto: Small Caps)')
                        .setRequired(false)
                        .addChoices(...FONT_CHOICES)
                )
        )
        .addSubcommand(sub =>
            sub.setName('restaurar-todos')
                .setDescription('↩️ Restaura los nombres de vista originales de todos los miembros del clan')
        )
        .addSubcommand(sub =>
            sub.setName('restaurar-usuario')
                .setDescription('↩️ Restaura el nombre de vista original de un usuario específico')
                .addUserOption(opt =>
                    opt.setName('usuario')
                        .setDescription('Usuario a restaurar')
                        .setRequired(true)
                )
        )
        .addSubcommand(sub =>
            sub.setName('lista')
                .setDescription('📜 Muestra todas las fuentes disponibles y sus ejemplos')
        )
        .addSubcommand(sub =>
            sub.setName('preview')
                .setDescription('👀 Previsualiza un texto en el estilo de fuente elegido')
                .addStringOption(opt =>
                    opt.setName('texto')
                        .setDescription('Texto o apodo a previsualizar')
                        .setRequired(true)
                )
                .addStringOption(opt =>
                    opt.setName('estilo')
                        .setDescription('Estilo de tipografía')
                        .setRequired(false)
                        .addChoices(...FONT_CHOICES)
                )
        )
        .addSubcommand(sub =>
            sub.setName('auto')
                .setDescription('⚙️ Configura la auto-aplicación de fuente para nuevos miembros que ingresen')
                .addBooleanOption(opt =>
                    opt.setName('activado')
                        .setDescription('True para activar la auto-aplicación al unirse, False para desactivar')
                        .setRequired(true)
                )
                .addStringOption(opt =>
                    opt.setName('estilo')
                        .setDescription('Estilo por defecto (Por defecto: Small Caps)')
                        .setRequired(false)
                        .addChoices(...FONT_CHOICES)
                )
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'lista') {
            const styles = getFontStylesList();
            const embed = makeEmbed({
                title: '💎 Catálogo de Fuentes Estilizadas del Clan',
                tone: 'primary',
                description:
                    'Podés aplicar cualquiera de estas fuentes con `/fuente todos estilo:...` o `/fuente usuario:...`\n\n' +
                    styles.map(s => `**${s.name}** (\`${s.id}\`)\n> 📝 *Ejemplo:* \`${s.preview}\`\n> ℹ️ ${s.description}`).join('\n\n'),
                footer: 'Tipografías de Clan',
                timestamp: true,
            });

            return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }

        if (subcommand === 'preview') {
            const texto = interaction.options.getString('texto');
            const estilo = interaction.options.getString('estilo') || 'small-caps';
            const convertido = convertText(texto, estilo);

            const embed = makeEmbed({
                title: '👀 Previsualización de Fuente',
                tone: 'info',
                description:
                    `> **Texto Original:** \`${texto}\`\n` +
                    `> **Estilo:** \`${estilo}\`\n` +
                    `> **Resultado:** \`${convertido}\`\n` +
                    `> **Longitud:** \`${convertido.length}/32 caracteres\``,
                footer: 'Tipografías de Clan',
                timestamp: true,
            });

            return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }

        if (subcommand === 'usuario') {
            const targetUser = interaction.options.getUser('usuario');
            const estilo = interaction.options.getString('estilo') || 'small-caps';
            const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

            if (!member) {
                return interaction.reply(notice({
                    title: 'Miembro no encontrado',
                    description: 'No se pudo encontrar al miembro en el servidor.',
                    tone: 'error',
                }));
            }

            if (!canManageMember(member)) {
                return interaction.reply(notice({
                    title: 'Jerarquía insuficiente',
                    description: `No puedo cambiar el apodo de **${member.user.tag}** (es el dueño del servidor o tiene un rol igual/superior al bot).`,
                    tone: 'error',
                }));
            }

            await interaction.deferReply();
            const result = await applyClanFont(member, estilo, `Comando por ${interaction.user.tag}`);

            if (result.success) {
                const embed = makeEmbed({
                    title: '✨ Fuente Aplicada con Éxito',
                    tone: 'success',
                    description:
                        `> **Usuario:** ${member} (\`${member.user.tag}\`)\n` +
                        `> **Estilo:** \`${estilo}\`\n` +
                        `> **Nombre Anterior (Vista):** \`${result.originalDisplayName}\`\n` +
                        `> **Nuevo Apodo:** \`${result.newNickname}\``,
                    footer: 'Tipografías del Clan',
                    timestamp: true,
                });

                return interaction.editReply({ embeds: [embed] });
            }
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'Error aplicando fuente',
                    description: `No se pudo aplicar la fuente: \`${result.reason}\``,
                    tone: 'error',
                    footer: 'Tipografías del Clan',
                })]
            });
        }

        if (subcommand === 'restaurar-usuario') {
            const targetUser = interaction.options.getUser('usuario');
            const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

            if (!member) {
                return interaction.reply(notice({
                    title: 'Miembro no encontrado',
                    description: 'No se pudo encontrar al miembro en el servidor.',
                    tone: 'error',
                }));
            }

            if (!canManageMember(member)) {
                return interaction.reply(notice({
                    title: 'Jerarquía insuficiente',
                    description: `No tengo permisos para gestionar el apodo de **${member.user.tag}**.`,
                    tone: 'error',
                }));
            }

            await interaction.deferReply();
            const result = await restoreMemberFont(member);

            if (result.success) {
                const embed = makeEmbed({
                    title: '↩️ Nombre de Vista Restaurado',
                    tone: 'info',
                    description:
                        `> **Usuario:** ${member} (\`${member.user.tag}\`)\n` +
                        `> **Nombre Restaurado:** \`${result.restoredName}\``,
                    footer: 'Tipografías del Clan',
                    timestamp: true,
                });

                return interaction.editReply({ embeds: [embed] });
            }
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'No se pudo restaurar',
                    description: `Motivo: \`${result.reason}\``,
                    tone: 'warning',
                    footer: 'Tipografías del Clan',
                })]
            });
        }

        if (subcommand === 'todos') {
            const estilo = interaction.options.getString('estilo') || 'small-caps';
            await interaction.deferReply();

            const result = await applyClanFontToAll(interaction.guild, estilo, 250);

            const embed = makeEmbed({
                title: '✨ Fuente del Clan Aplicada a Todos',
                tone: 'success',
                description:
                    `> 📊 **Total de miembros escaneados:** \`${result.total}\`\n` +
                    `> 💎 **Apodos convertidos:** \`${result.applied}\`\n` +
                    `> ⏭️ **Omitidos (Dueño / Roles superiores):** \`${result.skipped}\`\n` +
                    `> 🎨 **Estilo aplicado:** \`${estilo}\`\n\n` +
                    (result.applied > 0
                        ? '> 🔥 ¡Todos los integrantes del clan ahora tienen sus nombres de vista estilizados!'
                        : '> ⚠️ No se pudo modificar ningún apodo. Verificá los permisos del bot.'),
                footer: 'Clan Font Manager',
                timestamp: true,
            });

            return interaction.editReply({ embeds: [embed] });
        }

        if (subcommand === 'restaurar-todos') {
            await interaction.deferReply();

            const result = await restoreAllMembersFont(interaction.guild, 250);

            const embed = makeEmbed({
                title: '↩️ Restauración Masiva Completada',
                tone: 'info',
                description:
                    `> 📊 **Total registrados en backup:** \`${result.total}\`\n` +
                    `> ↩️ **Nombres restaurados:** \`${result.restored}\`\n` +
                    `> ⏭️ **Omitidos / Sin cambios:** \`${result.skipped}\`\n\n` +
                    '> ✅ Todos los miembros con respaldo volvieron a su nombre de vista original.',
                footer: 'Clan Font Manager',
                timestamp: true,
            });

            return interaction.editReply({ embeds: [embed] });
        }

        if (subcommand === 'auto') {
            const activado = interaction.options.getBoolean('activado');
            const estilo = interaction.options.getString('estilo') || getClanFontStyle();

            setAutoClanFontEnabled(activado);
            if (estilo) {
                setClanFontStyle(estilo);
            }

            const embed = makeEmbed({
                title: activado ? '✅ Auto-Fuente del Clan Activada' : '⏸️ Auto-Fuente del Clan Desactivada',
                tone: activado ? 'success' : 'warning',
                description: activado
                    ? `> ✨ Cuando un nuevo miembro ingrese al servidor, su nombre de vista se convertirá automáticamente al estilo **\`${estilo}\`**.\n` +
                      `> ℹ️ *Podés desactivarlo en cualquier momento usando \`/fuente auto activado:False\`.*`
                    : `> 🛑 La auto-aplicación de fuentes al ingresar fue **desactivada**.\n` +
                      `> Los nuevos miembros conservarán su nombre sin alteraciones al unirse.`,
                footer: 'Auto Clan Font',
                timestamp: true,
            });

            return interaction.reply({ embeds: [embed] });
        }
    }
};
