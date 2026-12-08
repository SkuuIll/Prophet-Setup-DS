// ═══════════════════════════════════════════════════════════════
// COMANDO CONTEXTUAL: Dar Coins
// Prophet Bot v2.9
// ═══════════════════════════════════════════════════════════════

const { ContextMenuCommandBuilder, ApplicationCommandType, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, MessageFlags } = require('discord.js');
const { stmts } = require('../../database');
const config = require('../../config');
const { makeEmbed, notice } = require('../../utils/discordUI');

module.exports = {
    data: new ContextMenuCommandBuilder()
        .setName('Dar Coins')
        .setType(ApplicationCommandType.User),

    async execute(interaction) {
        const targetUser = interaction.targetUser;
        const senderUser = interaction.user;

        if (targetUser.id === senderUser.id) {
            return interaction.reply(notice({
                title: 'Transferencia inválida',
                description: 'No podés darte coins a vos mismo.',
                tone: 'error',
            }));
        }

        if (targetUser.bot) {
            return interaction.reply(notice({
                title: 'Transferencia inválida',
                description: 'No podés enviar coins a un bot.',
                tone: 'error',
            }));
        }

        const sender = stmts.getEconomy(senderUser.id);
        if (!sender || sender.balance <= 0) {
            return interaction.reply(notice({
                title: 'Sin fondos',
                description: 'No tenés coins en efectivo para transferir.',
                tone: 'warning',
            }));
        }

        const modal = new ModalBuilder()
            .setCustomId(`pay_modal_${targetUser.id}`)
            .setTitle(`Dar Coins a ${targetUser.username}`)
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('amount')
                        .setLabel('Cantidad de coins')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder(`Tu balance: ${sender.balance.toLocaleString()}`)
                        .setRequired(true)
                        .setMaxLength(10)
                )
            );

        return interaction.showModal(modal);
    },

    async handleModal(interaction) {
        const targetUserId = interaction.customId.replace('pay_modal_', '');
        const rawAmount = interaction.fields.getTextInputValue('amount').trim();
        const amount = /^\d{1,15}$/.test(rawAmount) ? Number(rawAmount) : NaN;
        const currency = config.ECONOMIA?.CURRENCY || '💰';

        if (!Number.isSafeInteger(amount) || amount <= 0) {
            return interaction.reply(notice({
                title: 'Cantidad inválida',
                description: 'Ingresá una cantidad entera válida mayor a 0.',
                tone: 'warning',
            }));
        }

        if (targetUserId === interaction.user.id) {
            return interaction.reply(notice({
                title: 'Transferencia inválida',
                description: 'No podés darte coins a vos mismo.',
                tone: 'error',
            }));
        }

        const targetUser = await interaction.client.users.fetch(targetUserId).catch(() => null);
        if (!targetUser || targetUser.bot) {
            return interaction.reply(notice({
                title: 'Usuario no disponible',
                description: 'No pude encontrar al usuario destino.',
                tone: 'error',
            }));
        }

        const sender = stmts.getEconomy(interaction.user.id);
        if (!sender || sender.balance < amount) {
            return interaction.reply(notice({
                title: 'Fondos insuficientes',
                description: `Tenés **${currency} ${(sender?.balance ?? 0).toLocaleString('es-AR')}** en efectivo.`,
                tone: 'error',
            }));
        }

        const transfer = stmts.transferMoney(interaction.user.id, targetUser.id, amount);
        if (!transfer.success) {
            return interaction.reply(notice({
                title: 'Transferencia fallida',
                description: 'No se pudo procesar la transferencia: ' + (transfer.error || 'comprobá tu saldo') + '.',
                tone: 'error',
            }));
        }
        const updatedSender = { balance: transfer.balance };

        try {
            await targetUser.send({
                embeds: [makeEmbed({
                    title: '💸 Recibiste una transferencia',
                    iconURL: interaction.user.displayAvatarURL(),
                    tone: 'success',
                    description:
                        `> ${interaction.user} te envió **${currency} ${amount.toLocaleString('es-AR')}**.\n` +
                        '> El dinero ya está disponible en tu efectivo.',
                    footer: 'Economía',
                    timestamp: true,
                })]
            });
        } catch { }

        return interaction.reply({
            embeds: [makeEmbed({
                title: '💸 Transferencia completada',
                iconURL: interaction.user.displayAvatarURL(),
                tone: 'success',
                description:
                    `> ✅ Enviaste **${currency} ${amount.toLocaleString('es-AR')}** a ${targetUser}.\n\n` +
                    `> 💵 Tu efectivo restante: **${currency} ${updatedSender.balance.toLocaleString('es-AR')}**`,
                footer: 'Economía',
                timestamp: true,
            })],
            flags: MessageFlags.Ephemeral,
        });
    }
};
