// ═══ COMANDO: /reactionroles ═══
const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, MessageFlags } = require('discord.js');
const config = require('../../config');
const { getSelfAssignableRoleError } = require('../../utils/selfAssignableRoles');
const { makeEmbed, notice } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('reactionroles')
        .setDescription('Crear un panel de reaction roles con botones')
        .addStringOption(o => o.setName('titulo').setDescription('Título del panel').setRequired(true))
        .addRoleOption(o => o.setName('rol1').setDescription('Primer rol').setRequired(true))
        .addStringOption(o => o.setName('emoji1').setDescription('Emoji para rol1').setRequired(true))
        // Opcionales van después de TODOS los requeridos
        .addStringOption(o => o.setName('descripcion').setDescription('Descripción del panel'))
        .addRoleOption(o => o.setName('rol2').setDescription('Segundo rol'))
        .addStringOption(o => o.setName('emoji2').setDescription('Emoji para rol2'))
        .addRoleOption(o => o.setName('rol3').setDescription('Tercer rol'))
        .addStringOption(o => o.setName('emoji3').setDescription('Emoji para rol3'))
        .addRoleOption(o => o.setName('rol4').setDescription('Cuarto rol'))
        .addStringOption(o => o.setName('emoji4').setDescription('Emoji para rol4'))
        .addRoleOption(o => o.setName('rol5').setDescription('Quinto rol'))
        .addStringOption(o => o.setName('emoji5').setDescription('Emoji para rol5'))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        if (!interaction.inGuild?.() || !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply(notice({
                title: 'Permisos insuficientes',
                description: 'Necesitás permisos de administrador para crear paneles de roles.',
                tone: 'error',
            }));
        }
        const titulo = interaction.options.getString('titulo');
        const descripcion = interaction.options.getString('descripcion') || 'Hacé click en un botón para obtener o quitar el rol.';

        const roles = [];
        const rolesProtegidos = [
            config.ROLES.PROPHET,
            config.ROLES.STAFF,
            config.ROLES.MODERADOR,
            config.ROLES.VIP,
            config.ROLES.BOTS
        ].filter(Boolean);

        for (let i = 1; i <= 5; i++) {
            const contribution = interaction.options.getRole(`rol${i}`);
            const emoji = interaction.options.getString(`emoji${i}`);
            
            if (contribution && emoji) {
                // Verificar si el rol es restringido
                if (getSelfAssignableRoleError(contribution, interaction.guild, rolesProtegidos)) {
                    console.log(`⚠️ Intento de crear reaction role restringido: ${contribution.name}`);
                    continue; // Saltar roles protegidos
                }
                roles.push({ rol: contribution, emoji });
            }
        }

        if (roles.length === 0) {
            return interaction.reply(notice({
                title: 'Roles inválidos',
                description: 'Necesitás al menos un rol válido con su emoji.',
                tone: 'warning',
            }));
        }

        const embed = makeEmbed({
            title: titulo,
            tone: 'primary',
            description: descripcion + '\n\n' + roles.map(r => `${r.emoji} — ${r.rol}`).join('\n'),
            footer: 'Roles',
            timestamp: true,
        });

        const row = new ActionRowBuilder();
        for (const r of roles) {
            row.addComponents(
                new ButtonBuilder()
                    .setCustomId(`rr_${r.rol.id}`)
                    .setLabel(r.rol.name)
                    .setEmoji(r.emoji)
                    .setStyle(ButtonStyle.Secondary)
            );
        }

        await interaction.channel.send({ embeds: [embed], components: [row] });
        await interaction.reply({
            ...notice({
                title: 'Panel creado',
                description: 'Panel de reaction roles publicado correctamente en este canal.',
                tone: 'success',
            }),
            flags: MessageFlags.Ephemeral,
        });
    }
};
