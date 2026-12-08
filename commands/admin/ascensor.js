// ═══════════════════════════════════════════════════
//  COMANDO: /ascensor (El Ascensor Fantasma de Salas de Voz)
// ═══════════════════════════════════════════════════

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { makeEmbed, notice } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ascensor')
        .setDescription('👻 Mueve a un usuario por múltiples salas de voz a toda velocidad y lo regresa a su canal')
        .setDefaultMemberPermissions(PermissionFlagsBits.MoveMembers)
        .addUserOption(opt =>
            opt.setName('usuario')
                .setDescription('Usuario objetivo a pasear en el ascensor')
                .setRequired(true)
        )
        .addIntegerOption(opt =>
            opt.setName('pisos')
                .setDescription('Cantidad de salas por las que pasará antes de volver (2 a 6, default: 3)')
                .setRequired(false)
                .setMinValue(2)
                .setMaxValue(6)
        ),

    async execute(interaction) {
        const targetUser = interaction.options.getUser('usuario');
        const floorCount = interaction.options.getInteger('pisos') || 3;

        const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
        if (!member) {
            return interaction.reply(notice({
                title: 'Miembro no encontrado',
                description: 'No se pudo encontrar al miembro en el servidor.',
                tone: 'error',
            }));
        }

        const initialChannel = member.voice?.channel;
        if (!initialChannel) {
            return interaction.reply(notice({
                title: 'Sin canal de voz',
                description: `**${member.user.tag}** no está conectado a ninguna sala de voz.`,
                tone: 'warning',
            }));
        }

        const botMember = interaction.guild.members.me;
        if (!botMember.permissions.has(PermissionFlagsBits.MoveMembers)) {
            return interaction.reply(notice({
                title: 'Permisos insuficientes',
                description: 'No tengo el permiso **Mover Miembros** en este servidor.',
                tone: 'error',
            }));
        }

        if (member.id === interaction.guild.ownerId || member.roles.highest.position >= botMember.roles.highest.position) {
            return interaction.reply(notice({
                title: 'Jerarquía insuficiente',
                description: `No puedo mover a **${member.user.tag}** porque tiene un rol igual o superior al mío o es el dueño del servidor.`,
                tone: 'error',
            }));
        }

        // Buscar salas de voz disponibles distintas a la actual
        const availableChannels = interaction.guild.channels.cache
            .filter(c => c.isVoiceBased() && c.id !== initialChannel.id);

        if (availableChannels.size === 0) {
            return interaction.reply(notice({
                title: 'Faltan salas de voz',
                description: 'Se necesitan al menos 2 canales de voz en el servidor para ejecutar el ascensor fantasma.',
                tone: 'warning',
            }));
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const channelList = Array.from(availableChannels.values());
        const visitedChannels = [];

        try {
            console.log(`[Ascensor] Iniciando ascensor fantasma para ${member.user.tag} (${floorCount} pisos)`);

            for (let i = 0; i < floorCount; i++) {
                const targetChannel = channelList[i % channelList.length];
                visitedChannels.push(targetChannel.name);

                // Comprobar que el usuario no se haya desconectado en medio del trayecto
                const currentVoice = interaction.guild.voiceStates.cache.get(member.id);
                if (!currentVoice?.channelId) {
                    break;
                }

                await currentVoice.setChannel(targetChannel, '👻 Ascensor fantasma en progreso').catch(() => {});
                // Pausa de 380ms para que se sienta el salto entre canales
                await new Promise(r => setTimeout(r, 380));
            }

            // Regresar al usuario exactamente a su sala original
            const finalVoice = interaction.guild.voiceStates.cache.get(member.id);
            if (finalVoice?.channelId) {
                await finalVoice.setChannel(initialChannel, '👻 Fin del ascensor fantasma (regreso a sala original)').catch(() => {});
            }

            const embed = makeEmbed({
                title: '👻 ¡Ascensor Fantasma Ejecutado!',
                tone: 'warning',
                description:
                    `> 👤 **Víctima:** ${member} (\`${member.user.tag}\`)\n` +
                    `> 🏢 **Pisos recorridos:** \`${visitedChannels.length}\`\n` +
                    `> 📍 **Ruta del fantasma:** ${visitedChannels.map(name => `\`${name}\``).join(' ➔ ')}\n` +
                    `> 🚪 **Sala final restaurada:** <#${initialChannel.id}>\n\n` +
                    `> 😈 *Quedó pensando que se le rompió Discord.*`,
                footer: 'Modo Fantasma de Voz',
                timestamp: true,
            });

            return interaction.editReply({ embeds: [embed] });
        } catch (err) {
            console.error('[Ascensor] Error durante ascensor fantasma:', err);
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'Error en ascensor',
                    description: 'Ocurrió un error al intentar mover al usuario. Los detalles se registraron para el Staff.',
                    tone: 'error',
                    footer: 'Administración',
                })]
            });
        }
    }
};
