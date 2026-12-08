const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const config = require('../../config');
const { makeEmbed, notice } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('anonimo')
        .setDescription('🕵️ Enviar un mensaje anónimo resaltante al chat principal')
        .addStringOption(opt =>
            opt.setName('mensaje')
                .setDescription('El mensaje anónimo que querés enviar al chat general')
                .setRequired(true)
                .setMaxLength(500)
        )
        .addUserOption(opt =>
            opt.setName('mencionar')
                .setDescription('Etiquetar a alguien para que le llegue notificación')
                .setRequired(false)
        ),

    async execute(interaction) {
        const texto = interaction.options.getString('mensaje');
        const usuario = interaction.options.getUser('mencionar');

        // Buscar el canal de chat principal usando la configuración resuelta
        const chatChannelId = config.CHANNELS.CHAT;
        const chatChannel = interaction.guild.channels.cache.get(chatChannelId) 
                            || interaction.guild.channels.cache.find(c => c.name.toLowerCase().includes('chat') && c.isTextBased());

        if (!chatChannel) {
            return interaction.reply(notice({
                title: 'Canal no encontrado',
                description: 'No pude encontrar el canal principal del servidor para enviar el mensaje.',
                tone: 'error',
            }));
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            // Crear el Embed resaltante para el mensaje anónimo
            const embed = makeEmbed({
                title: '🕵️ Alguien ha enviado un mensaje anónimo',
                color: 0x1F1B24,
                description: `\n# "${texto}"\n`,
                footer: 'Mensajes Anónimos',
                timestamp: true,
            });

            // Mensaje final (si hay usuario, lo mencionamos fuera del embed para que llegue la noti)
            const payload = { embeds: [embed] };
            if (usuario) {
                payload.content = `¡Hey ${usuario}! Te dejaron esto... 👀`;
            }

            // Enviar al canal principal
            await chatChannel.send(payload);

            // ====== SISTEMA DE LOGS ======
            const logsChannelId = config.CHANNELS.LOGS;
            const logsChannel = interaction.guild.channels.cache.get(logsChannelId)
                                || interaction.guild.channels.cache.find(c => c.name.toLowerCase().includes('log') && c.isTextBased());

            if (logsChannel) {
                const logEmbed = makeEmbed({
                    title: '📝 Log de Mensaje Anónimo',
                    iconURL: interaction.user.displayAvatarURL(),
                    tone: 'warning',
                    description: `**Autor:** ${interaction.user} (\`${interaction.user.tag}\`)\n**Destinatario:** ${usuario ? usuario : 'Nadie (Chat General)'}\n\n**Mensaje Enviado:**\n\`\`\`\n${texto}\n\`\`\``,
                    footer: `User ID: ${interaction.user.id}`,
                    timestamp: true,
                });
                await logsChannel.send({ embeds: [logEmbed] }).catch(() => {});
            }

            // Confirmar al usuario de forma privada
            const confirmEmbed = makeEmbed({
                title: 'Mensaje anónimo enviado',
                tone: 'success',
                description:
                    `Tu mensaje ya fue publicado en <#${chatChannel.id}>.\n` +
                    '*Tu identidad no aparece en el mensaje público, pero el Staff conserva un registro de seguridad.*',
                footer: 'Mensajes Anónimos',
            });

            return interaction.editReply({ embeds: [confirmEmbed] });
        } catch (err) {
            console.error('[Anonimo] Error ejecutando comando:', err);
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'No se pudo enviar',
                    description: 'Ocurrió un error al intentar enviar el mensaje. Los detalles se registraron para el Staff.',
                    tone: 'error',
                    footer: 'Mensajes Anónimos',
                })],
            });
        }
    }
};
