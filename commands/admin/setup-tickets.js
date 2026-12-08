// ═══ COMANDO: /setup-tickets ═══
const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { crearPanelTickets } = require('../../modules/tickets');
const { makeEmbed } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setuptickets')
        .setDescription('Configurar el panel de tickets en este canal')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        await crearPanelTickets(interaction.channel);
        await interaction.editReply({
            embeds: [makeEmbed({
                title: 'Panel de tickets listo',
                description: '✅ Panel de tickets configurado en este canal.',
                tone: 'success',
                footer: 'Tickets',
            })]
        });
    }
};
