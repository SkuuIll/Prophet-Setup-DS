// ═══ COMANDO: /suggest ═══
const { SlashCommandBuilder } = require('discord.js');
const config = require('../../config');
const { stmts } = require('../../database');
const { makeEmbed, notice } = require('../../utils/discordUI');

module.exports = {
    cooldown: 30, // 30 segundos entre sugerencias
    data: new SlashCommandBuilder()
        .setName('suggest')
        .setDescription('💡 Enviar una sugerencia al servidor')
        .addStringOption(o => o.setName('propuesta').setDescription('Tu sugerencia para el servidor').setRequired(true)),

    async execute(interaction) {
        const suggestion = interaction.options.getString('propuesta');
        const channelId = stmts.getConfig('SUGERENCIAS_CHANNEL')?.value ?? config.SUGERENCIAS.CHANNEL_ID;
        const channel = interaction.guild.channels.cache.get(channelId);

        if (!channel) {
            return interaction.reply(notice({
                title: 'Canal no configurado',
                description: 'El canal de sugerencias no está configurado o no existe.',
                tone: 'error',
            }));
        }

        const embed = makeEmbed({
            title: '💡 Nueva sugerencia',
            iconURL: interaction.user.displayAvatarURL(),
            tone: 'info',
            description:
                `> ${suggestion}\n\n` +
                `**Propuesta por:** ${interaction.user}\n` +
                `**Estado:** 🟡 En revisión`,
            footer: 'Sugerencias · Reaccioná para votar',
            timestamp: true,
        });

        const msg = await channel.send({ embeds: [embed] });
        await msg.react('✅');
        await msg.react('❌');

        await interaction.reply(notice({
            title: '¡Sugerencia enviada!',
            description: 'Tu propuesta ya está publicada y la comunidad puede votar con ✅/❌.',
            tone: 'success',
            footer: 'Sugerencias',
        }));
    }
};
