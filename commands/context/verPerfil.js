// ═══════════════════════════════════════════════════════════════
// COMANDO CONTEXTUAL: Ver Perfil
// Prophet Bot v2.9
// ═══════════════════════════════════════════════════════════════

const { ContextMenuCommandBuilder, ApplicationCommandType, MessageFlags } = require('discord.js');
const { getProfileCardData, formatProfileEmbed } = require('../../modules/profileSystem');
const { notice } = require('../../utils/discordUI');

module.exports = {
    data: new ContextMenuCommandBuilder()
        .setName('Ver Perfil')
        .setType(ApplicationCommandType.User),

    async execute(interaction) {
        const targetUser = interaction.targetUser;
        const profile = getProfileCardData(targetUser.id);

        if (!profile) {
            return interaction.reply(notice({
                title: 'Perfil no encontrado',
                description: 'Este usuario todavía no tiene un perfil registrado en el servidor.',
                tone: 'info',
            }));
        }

        const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
        if (!member) {
            return interaction.reply(notice({
                title: 'Miembro no encontrado',
                description: 'No pude obtener la información del miembro dentro del servidor.',
                tone: 'warning',
            }));
        }

        const embed = formatProfileEmbed(profile, member);
        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
};
