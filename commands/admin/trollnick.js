// ═══════════════════════════════════════════════════
//  COMANDO: /trollnick (Gestión de Apodos Trol Argentinos)
// ═══════════════════════════════════════════════════

const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    MessageFlags
} = require('discord.js');
const { makeEmbed, notice } = require('../../utils/discordUI');
const {
    isTrollEnabled,
    setTrollEnabled,
    getMinLevel,
    setMinLevel,
    applyTrollNickname,
    applyAllTrollNicknames,
    restoreNickname,
    restoreAllTrollNicknames,
    getTrollNicknamesList,
    canManageMember
} = require('../../modules/trollNicknames');
const { stmts } = require('../../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('trollnick')
        .setDescription('🎭 Gestiona y prueba el sistema de apodos trol y tóxicos estilo argentino (Nivel 10+)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames)
        .addSubcommand(sub =>
            sub.setName('test')
                .setDescription('🧪 Aplica un apodo trol argentino inmediatamente a un usuario (forzado)')
                .addUserOption(opt =>
                    opt.setName('usuario')
                        .setDescription('Usuario al que se le aplicará el apodo trol')
                        .setRequired(false)
                )
        )
        .addSubcommand(sub =>
            sub.setName('restore')
                .setDescription('↩️ Restaura el apodo original de un usuario')
                .addUserOption(opt =>
                    opt.setName('usuario')
                        .setDescription('Usuario a quien restaurar el apodo')
                        .setRequired(true)
                )
        )
        .addSubcommand(sub =>
            sub.setName('restore-all')
                .setDescription('↩️ Restaura los apodos originales de TODOS los miembros con apodo trol')
        )
        .addSubcommand(sub =>
            sub.setName('toggle')
                .setDescription('⚡ Activa o desactiva el sistema automático de apodos trol')
                .addBooleanOption(opt =>
                    opt.setName('activado')
                        .setDescription('True para activar, False para desactivar')
                        .setRequired(false)
                )
        )
        .addSubcommand(sub =>
            sub.setName('nivel')
                .setDescription('📈 Configura el nivel mínimo requerido para los apodos trol')
                .addIntegerOption(opt =>
                    opt.setName('minimo')
                        .setDescription('Nivel mínimo (por defecto 10)')
                        .setRequired(true)
                        .setMinValue(1)
                        .setMaxValue(100)
                )
        )
        .addSubcommand(sub =>
            sub.setName('list')
                .setDescription('📜 Muestra la lista de apodos trols tóxicos argentinos disponibles')
        )
        .addSubcommand(sub =>
            sub.setName('all')
                .setDescription('⚡ Aplica apodos trols a TODOS los miembros elegibles del servidor')
                .addBooleanOption(opt =>
                    opt.setName('forzar')
                        .setDescription('True para aplicar a todos sin importar el nivel (False = solo nivel 10+)')
                        .setRequired(false)
                )
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'test') {
            const targetUser = interaction.options.getUser('usuario') || interaction.user;
            const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

            if (!member) {
                return interaction.reply(notice({
                    title: 'Miembro no encontrado',
                    description: 'No se pudo encontrar al miembro en el servidor.',
                    tone: 'error',
                }));
            }

            if (!canManageMember(member)) {
                return interaction.reply(notice({
                    title: 'Jerarquía insuficiente',
                    description: `No tengo permisos suficientes para cambiar el apodo de **${member.user.tag}** (es el dueño del servidor o tiene un rol igual/superior al mío).`,
                    tone: 'error',
                }));
            }

            await interaction.deferReply();
            const result = await applyTrollNickname(member, `Comando manual por ${interaction.user.tag}`, true);

            if (result.success) {
                const userData = stmts.getUser(member.id);
                const userLevel = userData?.level || 0;

                const embed = makeEmbed({
                    title: '🎭 ¡Apodo Trol Argentino Aplicado!',
                    tone: 'warning',
                    description:
                        `> **Víctima:** ${member} (\`${member.user.tag}\`)\n` +
                        `> **Nivel:** **${userLevel}**\n` +
                        `> **Nombre Anterior:** \`${result.originalNickname}\`\n` +
                        `> **Nuevo Apodo Trol:** \`${result.nickname}\` 🔥`,
                    footer: 'Modo Tóxico Argentino',
                    timestamp: true,
                });

                return interaction.editReply({ embeds: [embed] });
            }
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'Error aplicando apodo',
                    description: result.reason || 'Error desconocido.',
                    tone: 'error',
                    footer: 'Trollnick',
                })]
            });
        }

        if (subcommand === 'restore') {
            const targetUser = interaction.options.getUser('usuario');
            const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

            if (!member) {
                return interaction.reply(notice({
                    title: 'Miembro no encontrado',
                    description: 'No se pudo encontrar al miembro en el servidor.',
                    tone: 'error',
                }));
            }

            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const result = await restoreNickname(member);

            if (result.success) {
                const embed = makeEmbed({
                    title: '↩️ Apodo Restaurado',
                    tone: 'success',
                    description: `> Se restauró el apodo de ${member} a: **\`${result.restoredNickname}\`**`,
                    footer: 'Trollnick',
                    timestamp: true,
                });

                return interaction.editReply({ embeds: [embed] });
            }
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'No se pudo restaurar',
                    description: result.reason || 'Error desconocido.',
                    tone: 'warning',
                    footer: 'Trollnick',
                })]
            });
        }

        if (subcommand === 'restore-all') {
            await interaction.deferReply();
            const result = await restoreAllTrollNicknames(interaction.guild);

            const embed = makeEmbed({
                title: '↩️ Restauración Masiva de Apodos',
                tone: 'success',
                description:
                    `> 📊 **Registros de apodos trol encontrados:** \`${result.total}\`\n` +
                    `> ✅ **Apodos restaurados con éxito:** \`${result.restored}\`\n` +
                    (result.errors.length > 0 ? `> ⚠️ **Omitidos/Errores:** \`${result.errors.length}\` (rol superior o permisos)` : ''),
                footer: 'Trollnick',
                timestamp: true,
            });

            return interaction.editReply({ embeds: [embed] });
        }

        if (subcommand === 'toggle') {
            const explicit = interaction.options.getBoolean('activado');
            const current = isTrollEnabled();
            const newState = explicit !== null ? explicit : !current;

            setTrollEnabled(newState);

            let extraInfo = '';
            if (!newState) {
                await interaction.deferReply();
                const res = await restoreAllTrollNicknames(interaction.guild);
                if (res.restored > 0) {
                    extraInfo = `\n\n> ↩️ **${res.restored} apodo(s) restaurado(s)** automáticamente a su nombre original.`;
                }
            }

            const embed = makeEmbed({
                title: `🎭 Sistema de Apodos Trol: ${newState ? 'ACTIVADO ✅' : 'DESACTIVADO ❌'}`,
                tone: newState ? 'success' : 'error',
                description:
                    `> El cambio automático de apodos al conectarse a voz para usuarios de **Nivel ${getMinLevel()}+** ` +
                    `está ahora **${newState ? 'HABILITADO' : 'DESHABILITADO'}**.\n` +
                    `> Estado persistido: \`${newState ? 'true' : 'false'}\`${extraInfo}`,
                footer: 'Trollnick',
                timestamp: true,
            });

            if (!newState) {
                return interaction.editReply({ embeds: [embed] });
            }
            return interaction.reply({ embeds: [embed] });
        }

        if (subcommand === 'nivel') {
            const nuevoMin = interaction.options.getInteger('minimo');
            const actual = setMinLevel(nuevoMin);

            const embed = makeEmbed({
                title: '📈 Nivel Mínimo Actualizado',
                tone: 'primary',
                description: `> Ahora se requiere **Nivel ${actual} o superior** para recibir apodos trols automáticos al conectarse a voz.`,
                footer: 'Trollnick',
                timestamp: true,
            });

            return interaction.reply({ embeds: [embed] });
        }

        if (subcommand === 'list') {
            const pool = getTrollNicknamesList();
            const sample = pool.slice(0, 30);

            const embed = makeEmbed({
                title: '📜 Pool de Apodos Tóxicos Argentinos',
                tone: 'warning',
                description:
                    `> **Total de apodos en la base:** ${pool.length}\n` +
                    `> **Nivel mínimo actual:** ${getMinLevel()}\n` +
                    `> **Estado:** ${isTrollEnabled() ? '✅ Activo' : '❌ Inactivo'}\n\n` +
                    '**Ejemplos de apodos:**\n' +
                    sample.map(n => `• \`${n}\``).join('\n') +
                    (pool.length > 30 ? `\n*...y ${pool.length - 30} más + plantillas dinámicas*` : ''),
                footer: 'Cultura Gamer Argentina',
                timestamp: true,
            });

            return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }

        if (subcommand === 'all') {
            if (!isTrollEnabled()) {
                return interaction.reply(notice({
                    title: 'Sistema desactivado',
                    description: 'El sistema de apodos trol está **desactivado**. Primero activalo con `/trollnick toggle activado:True`.',
                    tone: 'warning',
                }));
            }

            const forzar = interaction.options.getBoolean('forzar') || false;
            await interaction.deferReply();

            const result = await applyAllTrollNicknames(interaction.guild, forzar);

            const embed = makeEmbed({
                title: '🎭 Aplicación Masiva de Apodos',
                tone: 'warning',
                description:
                    `> 📊 **Total miembros escaneados:** \`${result.total}\`\n` +
                    `> ✅ **Apodos cambiados con éxito:** \`${result.applied}\`\n` +
                    `> ⏭️ **Omitidos (por rol superior/dueño/nivel):** \`${result.skipped}\`\n\n` +
                    (result.applied > 0
                        ? '> 🔥 ¡Todos los miembros elegibles ahora tienen apodos trols tóxicos argentinos!'
                        : '> ⚠️ Ningún miembro pudo ser modificado. Asegurate de que el rol del bot esté arriba en la jerarquía de roles.'),
                footer: 'Modo Tóxico Server-Wide',
                timestamp: true,
            });

            return interaction.editReply({ embeds: [embed] });
        }
    }
};
