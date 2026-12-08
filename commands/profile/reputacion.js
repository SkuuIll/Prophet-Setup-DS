// ═══════════════════════════════════════════════════
//  COMANDO: /reputacion
//  Sistema de reputación entre usuarios
// ═══════════════════════════════════════════════════

const { SlashCommandBuilder } = require('discord.js');
const { stmts } = require('../../database');
const { trackReputation } = require('../../modules/profileSystem');
const { makeEmbed, notice } = require('../../utils/discordUI');

const REP_COOLDOWN = 24 * 60 * 60 * 1000; // 24 horas

module.exports = {
    data: new SlashCommandBuilder()
        .setName('reputacion')
        .setDescription('Sistema de reputación')
        .addSubcommand(sub =>
            sub.setName('dar')
                .setDescription('Dar un punto de reputación a un usuario')
                .addUserOption(opt =>
                    opt.setName('usuario')
                        .setDescription('Usuario que recibirá la reputación')
                        .setRequired(true)
                )
                .addStringOption(opt =>
                    opt.setName('razon')
                        .setDescription('Razón de la reputación (opcional)')
                        .setRequired(false)
                )
        )
        .addSubcommand(sub =>
            sub.setName('ver')
                .setDescription('Ver la reputación de un usuario')
                .addUserOption(opt =>
                    opt.setName('usuario')
                        .setDescription('Usuario cuya reputación quieres ver')
                        .setRequired(false)
                )
        )
        .addSubcommand(sub =>
            sub.setName('top')
                .setDescription('Ver los usuarios con más reputación')
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'dar') {
            return await handleGiveRep(interaction);
        }

        if (subcommand === 'ver') {
            return await handleViewRep(interaction);
        }

        if (subcommand === 'top') {
            return await handleTopRep(interaction);
        }
    }
};

async function handleGiveRep(interaction) {
    const giver = interaction.user;
    const receiver = interaction.options.getUser('usuario');
    const reason = interaction.options.getString('razon');

    // Validaciones
    if (receiver.bot) {
        return interaction.reply(notice({
            title: 'Acción inválida',
            description: 'No podés dar reputación a bots.',
            tone: 'error',
        }));
    }

    if (receiver.id === giver.id) {
        return interaction.reply(notice({
            title: 'Acción inválida',
            description: 'No podés darte reputación a vos mismo.',
            tone: 'error',
        }));
    }

    // Verificar cooldown
    const prefs = stmts.getUserPreferences(giver.id);
    const lastRep = prefs?.last_rep_given || 0;
    const now = Date.now();

    if (now - lastRep < REP_COOLDOWN) {
        const remaining = REP_COOLDOWN - (now - lastRep);
        const hours = Math.floor(remaining / (60 * 60 * 1000));
        const minutes = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));
        return interaction.reply(notice({
            title: 'Cooldown activo',
            description: `Tenés que esperar **${hours}h ${minutes}m** antes de volver a dar reputación.`,
            tone: 'warning',
        }));
    }

    // Dar reputación
    const newRep = stmts.addReputation(receiver.id, 1);

    // Guardar cooldown
    if (!prefs) {
        stmts.setUserPreference(giver.id, 'last_rep_given', now);
    } else {
        const db = require('../../database')._db;
        db.prepare('UPDATE user_preferences SET last_rep_given = ? WHERE user_id = ?').run(now, giver.id);
    }

    // Track para badges/achievements
    trackReputation(receiver.id, newRep);

    // Log
    stmts.addLog('reputation_given', {
        giver: giver.id,
        receiver: receiver.id,
        reason: reason || null
    });

    const embed = makeEmbed({
        title: `${giver.username} dio reputación a ${receiver.username}`,
        iconURL: receiver.displayAvatarURL({ size: 128 }),
        color: 0xFFD700,
        description:
            `⭐ **${receiver}** ahora tiene **${newRep}** punto(s) de reputación.\n` +
            (reason ? `\n> *"${reason}"*` : ''),
        footer: 'Volvé en 24 horas para dar más reputación',
    });

    await interaction.reply({ embeds: [embed] });
}

async function handleViewRep(interaction) {
    const target = interaction.options.getUser('usuario') || interaction.user;
    const rep = stmts.getReputation(target.id);

    const embed = makeEmbed({
        title: `Reputación de ${target.username}`,
        iconURL: target.displayAvatarURL({ size: 128 }),
        color: 0xFFD700,
        description: `⭐ **${rep}** punto(s) de reputación.`,
        footer: 'Perfil · Reputación',
    });

    await interaction.reply({ embeds: [embed] });
}

async function handleTopRep(interaction) {
    await interaction.deferReply();

    const top = stmts.getTopReputation(10);

    if (top.length === 0) {
        return interaction.editReply({
            embeds: [makeEmbed({
                title: 'Top Reputación',
                description: 'Todavía no hay usuarios con puntos de reputación.',
                tone: 'info',
                footer: 'Perfil · Reputación',
            })],
        });
    }

    const embed = makeEmbed({
        title: '⭐ Top Reputación',
        color: 0xFFD700,
        description: top.map((u, i) => {
            const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`;
            return `${medal} <@${u.id}> — **${u.reputation}** pts`;
        }).join('\n'),
        footer: 'Perfil · Reputación',
    });

    await interaction.editReply({ embeds: [embed] });
}
