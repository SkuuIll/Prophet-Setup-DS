// ═══════════════════════════════════════════════════════════════
// COMANDO: /mod-notes - Sistema de notas de moderación
// Prophet Bot v2.9
// ═══════════════════════════════════════════════════════════════

const { SlashCommandBuilder, MessageFlags, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const { addModNote, getUserModNotes, deleteModNote, logSecurityEvent } = require('../../modules/advancedMod');
const { makeEmbed, notice } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mod-notes')
        .setDescription('Sistema de notas de moderación para usuarios')
        .addSubcommand(sub =>
            sub.setName('agregar')
                .setDescription('Agregar una nota a un usuario')
                .addUserOption(opt =>
                    opt.setName('usuario')
                        .setDescription('Usuario al que agregar la nota')
                        .setRequired(true))
                .addStringOption(opt =>
                    opt.setName('nota')
                        .setDescription('Contenido de la nota')
                        .setRequired(true)
                        .setMaxLength(1000))
                .addStringOption(opt =>
                    opt.setName('tipo')
                        .setDescription('Tipo de nota')
                        .setRequired(false)
                        .addChoices(
                            { name: 'ℹ️ Info', value: 'info' },
                            { name: '⚠️ Advertencia', value: 'warning' },
                            { name: '🔴 Grave', value: 'danger' },
                            { name: '✅ Positivo', value: 'positive' }
                        )))
        .addSubcommand(sub =>
            sub.setName('ver')
                .setDescription('Ver notas de un usuario')
                .addUserOption(opt =>
                    opt.setName('usuario')
                        .setDescription('Usuario a verificar')
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('eliminar')
                .setDescription('Eliminar una nota específica')
                .addIntegerOption(opt =>
                    opt.setName('id')
                        .setDescription('ID de la nota a eliminar')
                        .setRequired(true)))
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

    async execute(interaction) {
        // Verificar permisos
        if (!interaction.inGuild?.() || !interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)) {
            return interaction.reply(notice({
                title: 'Permisos insuficientes',
                description: 'No tenés permisos para usar este comando de moderación.',
                tone: 'error',
            }));
        }

        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;
        const modId = interaction.user.id;

        switch (subcommand) {
            case 'agregar':
                return await addNote(interaction, guildId, modId);
            case 'ver':
                return await viewNotes(interaction, guildId);
            case 'eliminar':
                return await deleteNote(interaction, modId);
        }
    }
};

async function addNote(interaction, guildId, modId) {
    const user = interaction.options.getUser('usuario');
    const note = interaction.options.getString('nota');
    const type = interaction.options.getString('tipo') || 'info';

    addModNote(user.id, guildId, note, type, modId);

    // Log de seguridad
    logSecurityEvent(guildId, 'mod_note_added', {
        target_user: user.id,
        note_type: type,
        note_preview: note.substring(0, 100)
    }, 'low', modId);

    const typeEmoji = {
        info: 'ℹ️',
        warning: '⚠️',
        danger: '🔴',
        positive: '✅'
    };

    const typeTone = {
        info: 'info',
        warning: 'warning',
        danger: 'error',
        positive: 'success'
    };

    const fields = [
        { name: 'Usuario', value: `<@${user.id}> (${user.tag})`, inline: true },
        { name: 'Tipo', value: type.toUpperCase(), inline: true },
        { name: 'Nota', value: note }
    ];

    // Notificar al usuario si es warning o danger
    if (['warning', 'danger'].includes(type)) {
        try {
            const dmEmbed = makeEmbed({
                title: `${typeEmoji[type]} Nota de Moderación`,
                tone: typeTone[type],
                description: `Se te ha agregado una nota de moderación en **${interaction.guild.name}**.`,
                fields: [{ name: 'Mensaje', value: note }],
                footer: 'Si creés que es un error, contactá al staff.',
                timestamp: true,
            });

            await user.send({ embeds: [dmEmbed] });
            fields.push({ name: 'DM', value: '✅ Enviado', inline: true });
        } catch {
            fields.push({ name: 'DM', value: '❌ No se pudo enviar', inline: true });
        }
    }

    const embed = makeEmbed({
        title: `${typeEmoji[type]} Nota Agregada`,
        description: `Se registró la nota de moderación para <@${user.id}>.`,
        tone: typeTone[type],
        fields,
        footer: `Moderación · Por ${interaction.user.tag}`,
        timestamp: true,
    });

    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

async function viewNotes(interaction, guildId) {
    const user = interaction.options.getUser('usuario');
    const notes = getUserModNotes(user.id, guildId);

    if (notes.length === 0) {
        return interaction.reply(notice({
            title: 'Sin notas',
            description: `<@${user.id}> no tiene notas de moderación registradas.`,
            tone: 'info',
        }));
    }

    const typeEmoji = {
        info: 'ℹ️',
        warning: '⚠️',
        danger: '🔴',
        positive: '✅'
    };

    const recentNotes = notes.slice(0, 10);
    const fields = recentNotes.map(note => {
        const date = new Date(note.created_at);
        const dateStr = date.toLocaleDateString('es-AR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
        return {
            name: `${typeEmoji[note.note_type] || '📄'} #${note.id} — ${dateStr}`,
            value: `${note.note.substring(0, 150)}${note.note.length > 150 ? '...' : ''}\n*Por: <@${note.created_by}>*`,
            inline: false
        };
    });

    const embed = makeEmbed({
        title: `📋 Notas de ${user.tag}`,
        description: `Total de notas registradas: **${notes.length}**`,
        tone: 'primary',
        thumbnail: user.displayAvatarURL({ size: 128 }),
        fields,
        footer: notes.length > 10 ? `Mostrando 10 de ${notes.length} notas` : 'Moderación · Notas',
        timestamp: true,
    });

    // Agregar botón para ver más
    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId(`notes_export_${user.id}`)
                .setLabel('📄 Exportar Todas')
                .setStyle(ButtonStyle.Secondary)
        );

    return interaction.reply({ embeds: [embed], components: [row], flags: MessageFlags.Ephemeral });
}

async function deleteNote(interaction, modId) {
    const noteId = interaction.options.getInteger('id');

    const result = deleteModNote(noteId);

    if (result.changes === 0) {
        return interaction.reply(notice({
            title: 'Nota no encontrada',
            description: `No se encontró ninguna nota con el ID **#${noteId}**.`,
            tone: 'warning',
        }));
    }

    logSecurityEvent(interaction.guild.id, 'mod_note_deleted', {
        note_id: noteId
    }, 'low', modId);

    return interaction.reply(notice({
        title: 'Nota eliminada',
        description: `🗑️ La nota **#${noteId}** fue eliminada correctamente.`,
        tone: 'success',
    }));
}
