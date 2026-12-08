// ═══ COMANDO: /monitor-servidor ═══

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { stmts } = require('../../database');
const { checkServerNow } = require('../../modules/gameServerMonitor');
const { makeEmbed } = require('../../utils/discordUI');

const GAME_ICONS = {
    minecraft: '⛏️', cs2: '🔫', csgo: '🔫', valorant: '💥',
    rust: '🌿', ark: '🦕', gmod: '🔧', tf2: '🎩'
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('monitor-servidor')
        .setDescription('🎮 Monitorea servidores de juego')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand(sub => sub
            .setName('agregar')
            .setDescription('Agregar un servidor para monitorear')
            .addStringOption(o => o.setName('ip').setDescription('IP o hostname del servidor').setRequired(true))
            .addIntegerOption(o => o.setName('puerto').setDescription('Puerto TCP del servidor').setRequired(true).setMinValue(1).setMaxValue(65535))
            .addStringOption(o => o.setName('juego').setDescription('Juego (minecraft, cs2, rust, ark, etc.)').setRequired(true))
            .addChannelOption(o => o.setName('canal').setDescription('Canal de Discord para alertas').setRequired(true))
            .addStringOption(o => o.setName('nombre').setDescription('Nombre amigable del servidor').setRequired(false))
            .addRoleOption(o => o.setName('rol-ping').setDescription('Rol a mencionar en alertas').setRequired(false))
        )
        .addSubcommand(sub => sub
            .setName('quitar')
            .setDescription('Quitar un servidor del monitoreo')
            .addStringOption(o => o.setName('ip').setDescription('IP del servidor').setRequired(true))
        )
        .addSubcommand(sub => sub
            .setName('lista')
            .setDescription('Ver todos los servidores monitoreados')
        )
        .addSubcommand(sub => sub
            .setName('estado')
            .setDescription('Hacer un chequeo inmediato de todos los servidores')
        ),

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const sub = interaction.options.getSubcommand();

        if (sub === 'agregar') {
            const ip = interaction.options.getString('ip').trim();
            const port = interaction.options.getInteger('puerto');
            const game = interaction.options.getString('juego').toLowerCase();
            const canal = interaction.options.getChannel('canal');
            const label = interaction.options.getString('nombre') || `${ip}:${port}`;
            const rol = interaction.options.getRole('rol-ping');

            stmts.addGameServer(interaction.guild.id, ip, port, game, canal.id, rol?.id || null, label);

            const icon = GAME_ICONS[game] || '🎮';
            const embed = makeEmbed({
                title: `${icon} Servidor agregado`,
                tone: 'success',
                description:
                    `> ✅ **${label}** ahora está siendo monitoreado\n` +
                    `> 🌐 **IP:** \`${ip}:${port}\`\n` +
                    `> 🎮 **Juego:** ${game}\n` +
                    `> 📢 **Canal de alertas:** ${canal}` +
                    (rol ? `\n> 🔔 **Ping:** ${rol}` : ''),
                footer: 'Game Monitor · Chequeo cada 3 minutos',
            });

            return interaction.editReply({ embeds: [embed] });
        }

        if (sub === 'quitar') {
            const ip = interaction.options.getString('ip').trim();
            const removed = stmts.removeGameServer(interaction.guild.id, ip);
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: removed ? 'Servidor eliminado' : 'No encontrado',
                    description: removed ? `✅ Servidor \`${ip}\` eliminado del monitoreo.` : 'No encontré ese servidor en la lista.',
                    tone: removed ? 'success' : 'warning',
                    footer: 'Game Monitor',
                })]
            });
        }

        if (sub === 'lista') {
            const servers = stmts.getGameServers(interaction.guild.id);
            if (!servers.length) {
                return interaction.editReply({
                    embeds: [makeEmbed({
                        title: 'Sin servidores',
                        description: 'No hay servidores configurados.',
                        tone: 'info',
                        footer: 'Game Monitor',
                    })]
                });
            }

            const embed = makeEmbed({
                title: '🎮 Servidores monitoreados',
                tone: 'info',
                description: servers.map((s, i) => {
                    const icon = GAME_ICONS[s.game?.toLowerCase()] || '🎮';
                    return `**${i + 1}.** ${icon} **${s.label}** — \`${s.ip}:${s.port}\`\n` +
                        `> Estado: ${s.last_status ? '✅ Online' : '🔴 Offline'}  ·  Canal: <#${s.discord_channel}>`;
                }).join('\n\n'),
                footer: `${servers.length} servidor${servers.length !== 1 ? 'es' : ''} · Chequeo cada 3 minutos`,
            });

            return interaction.editReply({ embeds: [embed] });
        }

        if (sub === 'estado') {
            const servers = stmts.getGameServers(interaction.guild.id);
            if (!servers.length) {
                return interaction.editReply({
                    embeds: [makeEmbed({
                        title: 'Sin servidores',
                        description: 'No hay servidores configurados.',
                        tone: 'info',
                        footer: 'Game Monitor',
                    })]
                });
            }

            await interaction.editReply({
                embeds: [makeEmbed({
                    title: '⏳ Chequeando servidores...',
                    description: 'Consultando estado y latencia en tiempo real...',
                    tone: 'info',
                    footer: 'Game Monitor',
                })]
            });

            const resultados = await Promise.all(servers.map(async s => {
                const { online, latency } = await checkServerNow(s.ip, s.port);
                return { ...s, online, latency };
            }));

            const embed = makeEmbed({
                title: '🎮 Estado actual de servidores',
                tone: 'info',
                description: resultados.map(s => {
                    const icon = GAME_ICONS[s.game?.toLowerCase()] || '🎮';
                    const status = s.online ? `✅ Online (\`${s.latency}ms\`)` : '🔴 Offline';
                    return `${icon} **${s.label}** — ${status}\n> \`${s.ip}:${s.port}\``;
                }).join('\n\n'),
                footer: 'Chequeo en tiempo real',
                timestamp: true,
            });

            return interaction.editReply({ embeds: [embed] });
        }
    }
};
