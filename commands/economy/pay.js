// ═══ COMANDO: /pay mejorado ═══
const {
    SlashCommandBuilder, MessageFlags,
    ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType
} = require('discord.js');
const { stmts } = require('../../database');
const config = require('../../config');
const { makeEmbed, notice } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('pay')
        .setDescription('💸 Transferir dinero a otro usuario')
        .addUserOption(o =>
            o.setName('usuario')
                .setDescription('Usuario a pagar')
                .setRequired(true))
        .addIntegerOption(o =>
            o.setName('cantidad')
                .setDescription('Cantidad a transferir')
                .setMinValue(1)
                .setRequired(true)),

    async execute(interaction) {
        const target = interaction.options.getUser('usuario');
        const amount = interaction.options.getInteger('cantidad');
        const userId = interaction.user.id;
        const cur = config.ECONOMIA?.CURRENCY || '💰';

        // Validaciones rápidas
        if (target.id === userId) {
            return interaction.reply(notice({
                title: 'Transferencia inválida',
                description: 'No podés transferirte monedas a vos mismo.',
                tone: 'error',
            }));
        }
        if (target.bot) {
            return interaction.reply(notice({
                title: 'Transferencia inválida',
                description: 'No podés enviar dinero a un bot.',
                tone: 'error',
            }));
        }

        const eco = stmts.getEconomy(userId);
        if (eco.balance < amount) {
            return interaction.reply(notice({
                title: 'Fondos insuficientes',
                description:
                    `Querés enviar **${cur} ${amount.toLocaleString('es-AR')}**, pero solo tenés **${cur} ${eco.balance.toLocaleString('es-AR')}** en efectivo.\n` +
                    `Te faltan **${cur} ${(amount - eco.balance).toLocaleString('es-AR')}**.`,
                tone: 'error',
            }));
        }

        // ── Confirmación con botones ──
        const confirmEmbed = makeEmbed({
            title: '💸 Confirmar Transferencia',
            iconURL: interaction.user.displayAvatarURL(),
            tone: 'warning',
            description:
                `> Estás por enviar **${cur} ${amount.toLocaleString('es-AR')}** a ${target}.\n\n` +
                `> 💵 Tu efectivo restante: **${cur} ${(eco.balance - amount).toLocaleString('es-AR')}**\n\n` +
                `> ⚠️ Las transferencias son **irreversibles**. ¿Confirmás?`,
            footer: 'Tenés 30 segundos para confirmar · Economía',
        });

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('pay_confirm').setLabel('✅ Confirmar').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('pay_cancel').setLabel('❌ Cancelar').setStyle(ButtonStyle.Danger),
        );

        const msg = await interaction.reply({ embeds: [confirmEmbed], components: [row], fetchReply: true, flags: MessageFlags.Ephemeral });

        const collector = msg.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 30000,
            filter: i => i.user.id === userId,
        });

        collector.on('collect', async i => {
            if (i.customId === 'pay_cancel') {
                collector.stop('cancelled');
                return i.update({
                    embeds: [makeEmbed({
                        title: 'Transferencia cancelada',
                        description: 'No se realizó ningún movimiento de saldo.',
                        tone: 'info',
                        footer: 'Economía',
                    })],
                    components: []
                });
            }

            // Evitar dobles confirmaciones mientras se procesa la operación.
            collector.stop('processing');
            const transfer = stmts.transferMoney(userId, target.id, amount);
            if (!transfer.success) {
                return i.update({
                    embeds: [makeEmbed({
                        title: 'No se completó la transferencia',
                        description: transfer.error || 'Revisá tu saldo e intentá nuevamente.',
                        tone: 'error',
                        footer: 'Economía',
                    })],
                    components: []
                });
            }
            const miSaldo = { balance: transfer.balance };

            await i.update({
                embeds: [makeEmbed({
                    title: '💸 Transferencia completada',
                    iconURL: interaction.user.displayAvatarURL(),
                    tone: 'success',
                    description:
                        `> ✅ **${cur} ${amount.toLocaleString('es-AR')}** enviados a ${target}.\n\n` +
                        `> 💵 Tu efectivo restante: **${cur} ${miSaldo.balance.toLocaleString('es-AR')}**`,
                    footer: 'Economía · Se intentará notificar al receptor',
                    timestamp: true,
                })],
                components: []
            });
            // DM al receptor
            try {
                await target.send({
                    embeds: [makeEmbed({
                        title: '💸 ¡Recibiste una transferencia!',
                        iconURL: interaction.user.displayAvatarURL(),
                        tone: 'success',
                        description:
                            `> ${interaction.user} te envió **${cur} ${amount.toLocaleString('es-AR')}**.\n` +
                            `> El dinero ya está en tu efectivo.`,
                        footer: 'Economía',
                        timestamp: true,
                    })]
                });
            } catch (_) { /* DMs cerrados */ }
        });

        collector.on('end', (_, reason) => {
            if (reason === 'time') {
                interaction.editReply({
                    embeds: [makeEmbed({
                        title: 'Confirmación expirada',
                        description: 'Pasaron 30 segundos sin confirmación. La transferencia fue cancelada.',
                        tone: 'warning',
                        footer: 'Economía',
                    })],
                    components: []
                }).catch(() => { });
            }
        });
    }
};
