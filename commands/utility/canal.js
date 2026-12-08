// ═══════════════════════════════════════════════════
//  COMANDO: /canal
//  Gestión de canales de voz temporales premium
// ═══════════════════════════════════════════════════

const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { stmts } = require('../../database');
const { makeEmbed, notice } = require('../../utils/discordUI');

const MODES = {
    gaming: { name: '🎮 Gaming', limit: 0, bitrate: 64 },
    musica: { name: '🎵 Música', limit: 0, bitrate: 96 },
    stream: { name: '📺 Stream', limit: 0, bitrate: 64 },
    scrim: { name: '⚔️ Scrim', limit: 10, bitrate: 64 },
    chill: { name: '☕ Chill', limit: 5, bitrate: 48 },
    privado: { name: '🔒 Privado', limit: 2, bitrate: 64 },
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('canal')
        .setDescription('Gestiona tu canal de voz temporal')
        .addSubcommand(sub =>
            sub.setName('crear')
                .setDescription('Crear un canal de voz temporal con configuración personalizada')
                .addStringOption(opt =>
                    opt.setName('nombre')
                        .setDescription('Nombre del canal')
                        .setRequired(true)
                )
                .addStringOption(opt =>
                    opt.setName('modo')
                        .setDescription('Plantilla rápida de configuración')
                        .setRequired(false)
                        .addChoices(
                            { name: '🎮 Gaming', value: 'gaming' },
                            { name: '🎵 Música', value: 'musica' },
                            { name: '📺 Stream', value: 'stream' },
                            { name: '⚔️ Scrim', value: 'scrim' },
                            { name: '☕ Chill', value: 'chill' },
                            { name: '🔒 Privado', value: 'privado' },
                        )
                )
                .addIntegerOption(opt =>
                    opt.setName('limite')
                        .setDescription('Límite de usuarios (0 = sin límite)')
                        .setRequired(false)
                        .setMinValue(0)
                        .setMaxValue(99)
                )
        )
        .addSubcommand(sub =>
            sub.setName('configurar')
                .setDescription('Configurar tu canal de voz temporal actual')
                .addStringOption(opt =>
                    opt.setName('nombre')
                        .setDescription('Nuevo nombre del canal')
                        .setRequired(false)
                )
                .addIntegerOption(opt =>
                    opt.setName('limite')
                        .setDescription('Nuevo límite de usuarios')
                        .setRequired(false)
                        .setMinValue(0)
                        .setMaxValue(99)
                )
                .addBooleanOption(opt =>
                    opt.setName('bloquear')
                        .setDescription('Bloquear el canal (solo invitados)')
                        .setRequired(false)
                )
        )
        .addSubcommand(sub =>
            sub.setName('invitar')
                .setDescription('Permitir que un usuario acceda a tu canal privado')
                .addUserOption(opt =>
                    opt.setName('usuario')
                        .setDescription('Usuario a invitar')
                        .setRequired(true)
                )
        )
        .addSubcommand(sub =>
            sub.setName('expulsar')
                .setDescription('Expulsar a un usuario de tu canal')
                .addUserOption(opt =>
                    opt.setName('usuario')
                        .setDescription('Usuario a expulsar')
                        .setRequired(true)
                )
        )
        .addSubcommand(sub =>
            sub.setName('transferir')
                .setDescription('Transferir ownership del canal a otro usuario')
                .addUserOption(opt =>
                    opt.setName('usuario')
                        .setDescription('Nuevo dueño del canal')
                        .setRequired(true)
                )
        )
        .addSubcommand(sub =>
            sub.setName('info')
                .setDescription('Ver información de tu canal temporal')
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'crear') {
            return await handleCreate(interaction);
        }

        if (subcommand === 'configurar') {
            return await handleConfigure(interaction);
        }

        if (subcommand === 'invitar') {
            return await handleInvite(interaction);
        }

        if (subcommand === 'expulsar') {
            return await handleKick(interaction);
        }

        if (subcommand === 'transferir') {
            return await handleTransfer(interaction);
        }

        if (subcommand === 'info') {
            return await handleInfo(interaction);
        }
    }
};

async function handleCreate(interaction) {
    const name = interaction.options.getString('nombre');
    const mode = interaction.options.getString('modo');
    const limit = interaction.options.getInteger('limite');

    // Verificar que el usuario esté en un canal de voz
    const member = interaction.member;
    if (!member.voice.channel) {
        return interaction.reply(notice({
            title: 'Canal de voz requerido',
            description: 'Tenés que estar en un canal de voz para crear un canal temporal.',
            tone: 'warning',
        }));
    }

    const guild = interaction.guild;
    const parentCategory = member.voice.channel.parentId;

    // Aplicar configuración del modo
    const modeConfig = mode ? MODES[mode] : null;
    const userLimit = limit ?? modeConfig?.limit ?? 0;
    const bitrate = modeConfig?.bitrate ?? 64;

    try {
        const newChannel = await guild.channels.create({
            name: name.slice(0, 100),
            type: 2, // GUILD_VOICE
            parent: parentCategory,
            bitrate: bitrate * 1000,
            userLimit: userLimit,
            permissionOverwrites: [
                {
                    id: guild.id,
                    allow: ['ViewChannel', 'Connect'],
                },
                {
                    id: member.id,
                    allow: ['ViewChannel', 'Connect', 'Speak', 'Stream', 'ManageChannels', 'ManageRoles', 'MoveMembers'],
                },
            ]
        });

        // Registrar en la DB con configuración extendida
        stmts.addTempChannel(newChannel.id, guild.id, member.id);
        stmts.incrementAnalyticsMetric('temp_channels_created', 'premium', 1);

        // Mover al usuario
        await member.voice.setChannel(newChannel);

        const embed = makeEmbed({
            title: '🔊 Canal creado',
            tone: 'success',
            description: `Tu canal **${name}** fue creado correctamente.`,
            fields: [
                { name: '📝 Nombre', value: name, inline: true },
                { name: '👥 Límite', value: userLimit === 0 ? 'Sin límite' : `${userLimit} usuarios`, inline: true },
                { name: '🎵 Bitrate', value: `${bitrate} kbps`, inline: true },
            ],
            footer: 'Usá /canal configurar para ajustar permisos · Sos el dueño del canal',
        });

        await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    } catch (error) {
        console.error('Error creando canal:', error);
        await interaction.reply(notice({
            title: 'Error creando canal',
            description: 'No se pudo crear el canal temporal. Los detalles se registraron para el Staff.',
            tone: 'error',
        }));
    }
}

async function handleConfigure(interaction) {
    const member = interaction.member;

    // Verificar que esté en un canal temporal propio
    if (!member.voice.channel) {
        return interaction.reply(notice({
            title: 'Canal de voz requerido',
            description: 'Tenés que estar en un canal de voz para configurarlo.',
            tone: 'warning',
        }));
    }

    const channel = member.voice.channel;
    const tempChannel = stmts.isTempChannel(channel.id);

    if (!tempChannel) {
        return interaction.reply(notice({
            title: 'Canal inválido',
            description: 'Este no es un canal temporal. Solo podés configurar canales creados con `/canal`.',
            tone: 'warning',
        }));
    }

    // Verificar ownership
    const tempInfo = stmts.getTempChannels(channel.guildId).find(t => t.channel_id === channel.id);
    if (tempInfo?.owner_id !== member.id) {
        return interaction.reply(notice({
            title: 'Permisos insuficientes',
            description: 'Solo el dueño del canal puede configurarlo.',
            tone: 'error',
        }));
    }

    const name = interaction.options.getString('nombre');
    const limit = interaction.options.getInteger('limite');
    const block = interaction.options.getBoolean('bloquear');

    try {
        const updates = [];

        if (name) {
            await channel.setName(name.slice(0, 100));
            updates.push(`Nombre: **${name}**`);
        }

        if (limit !== null) {
            await channel.setUserLimit(limit);
            updates.push(`Límite: **${limit === 0 ? 'Sin límite' : `${limit} usuarios`}**`);
        }

        if (block !== null) {
            if (block) {
                await channel.permissionOverwrites.edit(interaction.guild.id, {
                    Connect: false
                });
                updates.push('Estado: **🔒 Bloqueado** (solo invitados)');
            } else {
                await channel.permissionOverwrites.edit(interaction.guild.id, {
                    Connect: true
                });
                updates.push('Estado: **🔓 Abierto**');
            }
        }

        if (updates.length === 0) {
            return interaction.reply(notice({
                title: 'Sin cambios',
                description: 'No especificaste cambios. Usá las opciones para modificar tu canal.',
                tone: 'info',
            }));
        }

        const embed = makeEmbed({
            title: '⚙️ Canal actualizado',
            tone: 'info',
            description: updates.join('\n'),
            footer: 'Canal temporal',
        });

        await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    } catch (error) {
        console.error('Error configurando canal:', error);
        await interaction.reply(notice({
            title: 'Error configurando canal',
            description: 'No se pudo actualizar el canal. Los detalles se registraron para el Staff.',
            tone: 'error',
        }));
    }
}

async function handleInvite(interaction) {
    const member = interaction.member;
    const targetUser = interaction.options.getUser('usuario');

    if (!member.voice.channel) {
        return interaction.reply(notice({
            title: 'Canal de voz requerido',
            description: 'Tenés que estar en un canal de voz para invitar usuarios.',
            tone: 'warning',
        }));
    }

    const channel = member.voice.channel;
    const tempInfo = stmts.getTempChannels(channel.guildId).find(t => t.channel_id === channel.id);

    if (!tempInfo || tempInfo.owner_id !== member.id) {
        return interaction.reply(notice({
            title: 'Permisos insuficientes',
            description: 'Solo podés invitar usuarios a tu propio canal temporal.',
            tone: 'error',
        }));
    }

    try {
        await channel.permissionOverwrites.edit(targetUser.id, {
            ViewChannel: true,
            Connect: true,
            Speak: true,
            Stream: true
        });

        // Intentar mover al usuario si está en otro canal
        const targetMember = await interaction.guild.members.fetch(targetUser.id);
        if (targetMember.voice.channel) {
            await targetMember.voice.setChannel(channel);
        }

        const embed = makeEmbed({
            title: 'Invitación enviada',
            tone: 'success',
            description: `✅ **${targetUser}** fue invitado a tu canal.`,
            footer: 'Canal temporal',
        });

        await interaction.reply({ embeds: [embed] });
    } catch {
        await interaction.reply(notice({
            title: 'Error invitando usuario',
            description: 'No se pudo invitar al usuario. Los detalles se registraron para el Staff.',
            tone: 'error',
        }));
    }
}

async function handleKick(interaction) {
    const member = interaction.member;
    const targetUser = interaction.options.getUser('usuario');

    if (!member.voice.channel) {
        return interaction.reply(notice({
            title: 'Canal de voz requerido',
            description: 'Tenés que estar en un canal de voz para expulsar usuarios.',
            tone: 'warning',
        }));
    }

    const channel = member.voice.channel;
    const tempInfo = stmts.getTempChannels(channel.guildId).find(t => t.channel_id === channel.id);

    if (!tempInfo || tempInfo.owner_id !== member.id) {
        return interaction.reply(notice({
            title: 'Permisos insuficientes',
            description: 'Solo podés expulsar usuarios de tu propio canal temporal.',
            tone: 'error',
        }));
    }

    if (targetUser.id === member.id) {
        return interaction.reply(notice({
            title: 'Acción inválida',
            description: 'No podés expulsarte a vos mismo.',
            tone: 'warning',
        }));
    }

    try {
        const targetMember = await interaction.guild.members.fetch(targetUser.id);

        // Quitar permisos
        await channel.permissionOverwrites.delete(targetUser.id);

        // Expulsar del canal si está ahí
        if (targetMember.voice.channelId === channel.id) {
            await targetMember.voice.disconnect('Expulsado del canal temporal');
        }

        const embed = makeEmbed({
            title: 'Usuario expulsado',
            tone: 'warning',
            description: `👢 **${targetUser}** fue expulsado de tu canal.`,
            footer: 'Canal temporal',
        });

        await interaction.reply({ embeds: [embed] });
    } catch {
        await interaction.reply(notice({
            title: 'Error expulsando usuario',
            description: 'No se pudo expulsar al usuario. Los detalles se registraron para el Staff.',
            tone: 'error',
        }));
    }
}

async function handleTransfer(interaction) {
    const member = interaction.member;
    const targetUser = interaction.options.getUser('usuario');

    if (!member.voice.channel) {
        return interaction.reply(notice({
            title: 'Canal de voz requerido',
            description: 'Tenés que estar en un canal de voz para transferirlo.',
            tone: 'warning',
        }));
    }

    const channel = member.voice.channel;
    const tempInfo = stmts.getTempChannels(channel.guildId).find(t => t.channel_id === channel.id);

    if (!tempInfo || tempInfo.owner_id !== member.id) {
        return interaction.reply(notice({
            title: 'Permisos insuficientes',
            description: 'Solo podés transferir tu propio canal temporal.',
            tone: 'error',
        }));
    }

    if (targetUser.id === member.id) {
        return interaction.reply(notice({
            title: 'Acción inválida',
            description: 'No podés transferirte el canal a vos mismo.',
            tone: 'warning',
        }));
    }

    try {
        await interaction.guild.members.fetch(targetUser.id);

        // Actualizar owner en la DB
        const db = require('../../database')._db;
        db.prepare('UPDATE temp_channels SET owner_id = ? WHERE channel_id = ?').run(targetUser.id, channel.id);

        // Dar permisos de management al nuevo owner
        await channel.permissionOverwrites.edit(targetUser.id, {
            ViewChannel: true,
            Connect: true,
            Speak: true,
            Stream: true,
            ManageChannels: true,
            ManageRoles: true,
            MoveMembers: true
        });

        const embed = makeEmbed({
            title: 'Propiedad transferida',
            tone: 'primary',
            description: `👑 Transferiste el ownership del canal a **${targetUser}**.`,
            footer: 'Canal temporal',
        });

        await interaction.reply({ embeds: [embed] });
    } catch {
        await interaction.reply(notice({
            title: 'Error transfiriendo canal',
            description: 'No se pudo transferir el canal. Los detalles se registraron para el Staff.',
            tone: 'error',
        }));
    }
}

async function handleInfo(interaction) {
    const member = interaction.member;

    if (!member.voice.channel) {
        return interaction.reply(notice({
            title: 'Canal de voz requerido',
            description: 'Tenés que estar en un canal de voz para ver su información.',
            tone: 'warning',
        }));
    }

    const channel = member.voice.channel;
    const tempInfo = stmts.getTempChannels(channel.guildId).find(t => t.channel_id === channel.id);

    if (!tempInfo) {
        return interaction.reply(notice({
            title: 'Canal no temporal',
            description: 'Este no es un canal de voz temporal.',
            tone: 'info',
        }));
    }

    const owner = await interaction.guild.members.fetch(tempInfo.owner_id).catch(() => null);

    const embed = makeEmbed({
        title: `📋 Info del Canal: ${channel.name}`,
        description: `Estado actual del canal temporal **${channel.name}**.`,
        tone: 'info',
        fields: [
            { name: '👤 Dueño', value: owner ? `${owner}` : 'Desconocido', inline: true },
            { name: '👥 Usuarios', value: `${channel.members.size}/${channel.userLimit || '∞'}`, inline: true },
            { name: '🎵 Bitrate', value: `${channel.bitrate / 1000} kbps`, inline: true },
            { name: '📅 Creado', value: `<t:${Math.floor(tempInfo.created_at / 1000)}:R>`, inline: true },
            { name: '🆔 ID', value: `\`${channel.id}\``, inline: true },
        ],
        footer: 'Canal temporal',
    });

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}
