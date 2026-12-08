// ═══ COMANDO: /setup-voz ═══
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags } = require('discord.js');
const { stmts } = require('../../database');
const { makeEmbed } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup-voz')
        .setDescription('🎙️ Crea el sistema de canales de voz temporales (Join-To-Create)')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const guild = interaction.guild;

        try {
            const category = await guild.channels.create({
                name: '⟬🔊⟭ ═══ 𝗦𝗔𝗟𝗔𝗦 𝗧𝗘𝗠𝗣𝗢𝗥𝗔𝗟𝗘𝗦 ═══',
                type: ChannelType.GuildCategory
            });

            const voiceChannel = await guild.channels.create({
                name: '➕ Crear Sala',
                type: ChannelType.GuildVoice,
                parent: category.id
            });

            stmts.setConfig('voice_generator_id', voiceChannel.id);
            stmts.setConfig('voice_category_id', category.id);

            const embed = makeEmbed({
                title: '✅ Sistema "Join-To-Create" configurado',
                description: `Creé la categoría <#${category.id}> y el canal de voz <#${voiceChannel.id}>.\n\nCuando alguien se una a ese canal, le generaré automáticamente su propia sala temporal.`,
                tone: 'success',
                footer: 'Canales de voz temporales',
                timestamp: true,
            });

            await interaction.editReply({ embeds: [embed] });
        } catch (e) {
            console.error('Error setup-voz:', e);
            await interaction.editReply({
                embeds: [makeEmbed({
                    title: 'Error configurando voz',
                    description: 'Ocurrió un error al intentar crear los canales. Verificá que tenga permisos de Administrador.',
                    tone: 'error',
                    footer: 'Canales de voz temporales',
                })]
            });
        }
    }
};
