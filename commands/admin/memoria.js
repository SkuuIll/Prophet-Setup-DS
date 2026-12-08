const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { stmts } = require('../../database');
const { makeEmbed, notice } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('memoria')
        .setDescription('Muestra las últimas acciones registradas por el bot (Memoria del sistema)')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const logs = stmts.getLogs(15);

        if (logs.length === 0) {
            return interaction.reply(notice({
                title: 'Memoria vacía',
                description: 'No hay acciones registradas en la memoria todavía.',
                tone: 'info',
            }));
        }

        const fields = logs.map(log => {
            const time = new Date(log.timestamp).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            let details = '';

            switch (log.type) {
                case 'COMMAND':
                    details = `👤 **${log.details.user}** ejecutó \`/${log.details.command}\` en <#${interaction.guild.channels.cache.find(c => c.name === log.details.channel)?.id || '??'}>`;
                    break;
                case 'BAN':
                case 'TEMPBAN':
                    details = `🔨 **${log.details.userTag || log.details.userId}** baneado por **${log.details.mod || 'Staff'}**\n> Motivo: ${log.details.reason}`;
                    break;
                case 'MUTE':
                    details = `🔇 **${log.details.userTag || log.details.userId}** silenciado por **${log.details.mod}**\n> Duración: ${log.details.duration} - Motivo: ${log.details.reason}`;
                    break;
                case 'KICK':
                    details = `👢 **${log.details.userTag || log.details.userId}** expulsado por **${log.details.mod}**\n> Motivo: ${log.details.reason}`;
                    break;
                case 'CLEAR':
                case 'PURGE':
                    details = `🧹 **${log.details.count}** mensajes borrados en #${log.details.channel} por **${log.details.mod}**`;
                    break;
                case 'SLOWMODE':
                    details = `🐢 Slowmode de **${log.details.seconds}s** activado en #${log.details.channel} por **${log.details.mod}**`;
                    break;
                case 'MUSIC_START':
                    details = `🎵 Sonando: **${log.details.song}**\n👤 Pedida por: \`${log.details.requestedBy}\``;
                    break;
                case 'MUSIC_END':
                    details = '📭 La cola de música terminó.';
                    break;
                case 'MUSIC_DISCONNECT':
                    details = '🔌 El bot se desconectó del canal de voz.';
                    break;
                case 'SYSTEM_UNBAN':
                    details = `🔓 Usuario <@${log.details.userId}> desbaneado automáticamente.`;
                    break;
                default:
                    details = JSON.stringify(log.details);
            }

            return {
                name: `[${time}] ${log.type}`,
                value: details || 'Sin detalles',
                inline: false,
            };
        });

        const embed = makeEmbed({
            title: '🧠 Memoria del Sistema — Últimas Acciones',
            description: 'Últimos eventos registrados por el bot:',
            tone: 'primary',
            fields,
            footer: 'Memoria persistente',
            timestamp: true,
        });

        await interaction.reply({ embeds: [embed] });
    }
};
