// ═══ COMANDO: /warns — Historial con paginación y opción de borrar ═══
const { SlashCommandBuilder, MessageFlags, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, PermissionFlagsBits } = require('discord.js');
const { stmts } = require('../../database');
const { makeEmbed, notice } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('warns')
        .setDescription('📋 Ver y gestionar advertencias de un usuario')
        .addUserOption(o => o.setName('usuario').setDescription('Usuario a consultar').setRequired(true))
        .addStringOption(o =>
            o.setName('accion')
                .setDescription('Acción a realizar')
                .addChoices(
                    { name: '📋 Ver warns (default)', value: 'ver' },
                    { name: '🗑️ Borrar un warn específico', value: 'borrar' },
                    { name: '🧹 Limpiar todos los warns', value: 'limpiar' },
                ))
        .addIntegerOption(o =>
            o.setName('id')
                .setDescription('ID del warn a borrar (solo con acción "borrar")'))
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

    async execute(interaction) {
        // Defender también en runtime: no confiar únicamente en el permiso del slash registrado.
        if (!interaction.inGuild?.() || !interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)) {
            return interaction.reply(notice({
                title: 'Permisos insuficientes',
                description: 'No tenés permisos para ejecutar esta acción de moderación.',
                tone: 'error',
            }));
        }

        const target = interaction.options.getUser('usuario');
        const accion = interaction.options.getString('accion') || 'ver';
        const warnId = interaction.options.getInteger('id');

        if (accion === 'borrar' && warnId) {
            try {
                const warnExists = stmts.getWarns(target.id).some(warn => warn.id === warnId);
                if (!warnExists) {
                    return interaction.reply(notice({
                        title: 'Advertencia no encontrada',
                        description: 'No se encontró ese warn para ese usuario. Verificá el ID.',
                        tone: 'warning',
                    }));
                }

                stmts.deleteWarn(warnId);
                const remaining = stmts.countWarns(target.id);
                return interaction.reply(notice({
                    title: 'Warn eliminado',
                    description:
                        `Warn **#${warnId}** eliminado de **${target.tag}**.\n` +
                        `Warns restantes: \`${remaining?.total || 0}\``,
                    tone: 'success',
                    footer: 'Moderación',
                }));
            } catch {
                return interaction.reply(notice({
                    title: 'Error al borrar warn',
                    description: 'No se pudo borrar ese warn. Verificá el ID.',
                    tone: 'error',
                }));
            }
        }

        if (accion === 'limpiar') {
            try {
                stmts.clearWarns?.(target.id);
                return interaction.reply({
                    embeds: [makeEmbed({
                        title: 'Historial limpiado',
                        description:
                            `🧹 Todos los warns de **${target.tag}** fueron eliminados.\n` +
                            `Moderador: ${interaction.user}`,
                        tone: 'success',
                        footer: 'Moderación',
                    })]
                });
            } catch {
                return interaction.reply(notice({
                    title: 'Error',
                    description: 'No se pudieron limpiar los warns.',
                    tone: 'error',
                }));
            }
        }

        // ── Ver warns ──
        const warns = stmts.getWarns(target.id);

        if (warns.length === 0) {
            return interaction.reply(notice({
                title: 'Sin advertencias',
                description: `**${target.tag}** no tiene advertencias. ¡Registro limpio!`,
                tone: 'success',
                footer: 'Moderación',
            }));
        }

        const warnsPerPage = 5;
        const pages = [];
        for (let i = 0; i < warns.length; i += warnsPerPage) {
            const slice = warns.slice(i, i + warnsPerPage);
            const lines = slice.map(w => {
                const date = w.created_at ? new Date(w.created_at) : new Date();
                const ts = Math.floor(date.getTime() / 1000);
                return (
                    `**#${w.id || i + 1}** — ${w.reason}\n` +
                    `> 👮 <@${w.mod_id}> · <t:${ts}:R>`
                );
            });

            pages.push(lines.join('\n\n'));
        }

        let currentPage = 0;

        function buildEmbed() {
            return makeEmbed({
                title: `⚠️ Advertencias de ${target.tag}`,
                iconURL: target.displayAvatarURL(),
                thumbnail: target.displayAvatarURL({ size: 64 }),
                tone: 'warning',
                description: pages[currentPage],
                footer: `Pág ${currentPage + 1}/${pages.length} · Total: ${warns.length} warns · Moderación`,
                timestamp: true,
            });
        }

        function buildButtons() {
            return new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('w_prev').setEmoji('◀️').setStyle(ButtonStyle.Secondary).setDisabled(currentPage === 0),
                new ButtonBuilder().setCustomId('w_next').setEmoji('▶️').setStyle(ButtonStyle.Secondary).setDisabled(currentPage >= pages.length - 1),
            );
        }

        const msg = await interaction.reply({
            embeds: [buildEmbed()],
            components: pages.length > 1 ? [buildButtons()] : [],
            fetchReply: true
        });

        if (pages.length <= 1) return;

        const collector = msg.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 120000,
            filter: i => i.user.id === interaction.user.id
        });

        collector.on('collect', async i => {
            if (i.customId === 'w_prev') currentPage = Math.max(0, currentPage - 1);
            if (i.customId === 'w_next') currentPage = Math.min(pages.length - 1, currentPage + 1);
            await i.update({ embeds: [buildEmbed()], components: [buildButtons()] });
        });

        collector.on('end', () => {
            interaction.editReply({ components: [] }).catch(() => {});
        });
    }
};
