// ════════════════════════════════════════════════════════════════
// 😀 EMOJI - Comando Fun
// Crear emoji desde imagen/URL
// ════════════════════════════════════════════════════════════════

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const axios = require('axios');
const { makeEmbed, notice } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('emoji')
        .setDescription('😀 Crear y gestionar emojis del servidor')
        .addSubcommand(sub =>
            sub.setName('crear')
                .setDescription('➕ Crear un nuevo emoji')
                .addStringOption(opt =>
                    opt.setName('nombre')
                        .setDescription('Nombre del emoji (sin :)')
                        .setRequired(true))
                .addStringOption(opt =>
                    opt.setName('imagen')
                        .setDescription('URL de la imagen (PNG/JPG/GIF)')
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('info')
                .setDescription('ℹ️ Ver info de un emoji')
                .addStringOption(opt =>
                    opt.setName('emoji')
                        .setDescription('El emoji a inspeccionar')
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('lista')
                .setDescription('📋 Ver todos los emojis del servidor'))
        .addSubcommand(sub =>
            sub.setName('borrar')
                .setDescription('🗑️ Eliminar un emoji')
                .addStringOption(opt =>
                    opt.setName('emoji')
                        .setDescription('El emoji a eliminar')
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('editar')
                .setDescription('✏️ Editar emoji del servidor')
                .addStringOption(opt =>
                    opt.setName('emoji')
                        .setDescription('El emoji a editar')
                        .setRequired(true))
                .addStringOption(opt =>
                    opt.setName('nombre')
                        .setDescription('Nuevo nombre')
                        .setRequired(true))),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        switch (subcommand) {
            case 'crear':
                return this.crearEmoji(interaction);
            case 'info':
                return this.infoEmoji(interaction);
            case 'lista':
                return this.listaEmojis(interaction);
            case 'borrar':
                return this.borrarEmoji(interaction);
            case 'editar':
                return this.editarEmoji(interaction);
        }
    },

    async crearEmoji(interaction) {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageEmojisAndStickers)) {
            return interaction.reply(notice({
                title: 'Permisos insuficientes',
                description: 'No tenés permisos para gestionar emojis en este servidor.',
                tone: 'error',
            }));
        }

        await interaction.deferReply();

        const nombre = interaction.options.getString('nombre').toLowerCase().replace(/[^a-z0-9_]/g, '');
        const imagenUrl = interaction.options.getString('imagen');

        if (nombre.length < 2 || nombre.length > 32) {
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'Nombre inválido',
                    description: 'El nombre debe tener entre 2 y 32 caracteres alfanuméricos.',
                    tone: 'warning',
                    footer: 'Diversión · Emojis',
                })],
            });
        }

        try {
            // Descargar imagen
            const response = await axios.get(imagenUrl, { 
                responseType: 'arraybuffer',
                maxContentLength: 256 * 1024 // 256KB max
            });

            // Verificar tipo
            const contentType = response.headers['content-type'];
            if (!contentType?.match(/image\/(png|jpeg|gif|webp)/)) {
                throw new Error('Formato de imagen no soportado. Usa PNG, JPG, GIF o WebP.');
            }

            // Redimensionar si es necesario
            let imageBuffer = Buffer.from(response.data);
            
            // Verificar tamaño del servidor
            const emojiCount = interaction.guild.emojis.cache.size;
            const maxEmojis = interaction.guild.premiumTier >= 3 ? 500 : 
                              interaction.guild.premiumTier >= 2 ? 150 : 
                              interaction.guild.premiumTier >= 1 ? 100 : 50;

            if (emojiCount >= maxEmojis) {
                return interaction.editReply({
                    embeds: [makeEmbed({
                        title: 'Límite alcanzado',
                        description: `El servidor alcanzó el límite máximo de **${maxEmojis}** emojis.`,
                        tone: 'warning',
                        footer: 'Diversión · Emojis',
                    })],
                });
            }

            // Crear emoji
            const emoji = await interaction.guild.emojis.create({
                attachment: imageBuffer,
                name: nombre
            });

            const embed = makeEmbed({
                title: '✅ Emoji creado',
                description: `${emoji} \`:${nombre}:\``,
                thumbnail: emoji.url,
                tone: 'success',
                fields: [
                    { name: '📝 Nombre', value: nombre, inline: true },
                    { name: '🆔 ID', value: emoji.id, inline: true },
                    { name: '📊 Total emojis', value: `${emojiCount + 1}/${maxEmojis}`, inline: true }
                ],
                footer: 'Diversión · Emojis',
                timestamp: true,
            });

            return interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error('Error creando emoji:', error);
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'No se pudo crear el emoji',
                    description: 'Error al crear el emoji. Verificá que la URL sea una imagen válida (<256 KB); los detalles se registraron para el Staff.',
                    tone: 'error',
                    footer: 'Diversión · Emojis',
                })],
            });
        }
    },

    async infoEmoji(interaction) {
        const emojiInput = interaction.options.getString('emoji');

        // Parsear emoji custom
        const emojiMatch = emojiInput.match(/<?(a)?:?(\w{2,32}):(\d{17,19})>?/);

        if (!emojiMatch) {
            return interaction.reply(notice({
                title: 'Emoji inválido',
                description: 'Eso no parece ser un emoji personalizado del servidor.',
                tone: 'warning',
            }));
        }

        const [, , , id] = emojiMatch;
        const emoji = interaction.guild.emojis.cache.get(id);

        if (!emoji) {
            return interaction.reply(notice({
                title: 'Emoji no encontrado',
                description: 'Ese emoji no pertenece a este servidor.',
                tone: 'warning',
            }));
        }

        const embed = makeEmbed({
            title: `${emoji} Info del Emoji`,
            thumbnail: emoji.url,
            tone: 'primary',
            description: `Información de **:${emoji.name}:**`,
            fields: [
                { name: '📝 Nombre', value: `\`:${emoji.name}:\``, inline: true },
                { name: '🆔 ID', value: emoji.id, inline: true },
                { name: '🎭 Tipo', value: emoji.animated ? 'Animado (GIF)' : 'Estático', inline: true },
                { name: '📅 Creado', value: `<t:${Math.floor(emoji.createdTimestamp / 1000)}:R>`, inline: true },
                { name: '👤 Creador', value: emoji.author ? `<@${emoji.author.id}>` : 'Desconocido', inline: true },
                { name: '🔗 URL', value: `[Ver original](${emoji.url})`, inline: true }
            ],
            footer: 'Diversión · Emojis',
            timestamp: true,
        });

        return interaction.reply({ embeds: [embed] });
    },

    async listaEmojis(interaction) {
        const emojis = [...interaction.guild.emojis.cache.values()];

        if (emojis.length === 0) {
            return interaction.reply(notice({
                title: 'Sin emojis',
                description: 'Este servidor todavía no tiene emojis personalizados.',
                tone: 'info',
            }));
        }

        const animated = emojis.filter(e => e.animated);
        const statics = emojis.filter(e => !e.animated);
        const emojiList = emojis.slice(0, 20).map(e => `${e} \`:${e.name}:\``).join('\n');

        const embed = makeEmbed({
            title: '😀 Emojis del Servidor',
            description: `Resumen de emojis personalizados de **${interaction.guild.name}**.`,
            tone: 'info',
            fields: [
                { name: '📊 Total', value: `${emojis.length}`, inline: true },
                { name: '🖼️ Estáticos', value: `${statics.length}`, inline: true },
                { name: '🎬 Animados', value: `${animated.length}`, inline: true },
                {
                    name: emojis.length > 20 ? `📝 Lista (${emojis.length} total)` : '📝 Lista',
                    value: emojiList + (emojis.length > 20 ? `\n*...y ${emojis.length - 20} más*` : ''),
                    inline: false,
                }
            ],
            footer: 'Diversión · Emojis',
            timestamp: true,
        });

        return interaction.reply({ embeds: [embed] });
    },

    async borrarEmoji(interaction) {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageEmojisAndStickers)) {
            return interaction.reply(notice({
                title: 'Permisos insuficientes',
                description: 'No tenés permisos para eliminar emojis.',
                tone: 'error',
            }));
        }

        const emojiInput = interaction.options.getString('emoji');
        const emojiMatch = emojiInput.match(/<?(a)?:?(\w{2,32}):(\d{17,19})>?/);

        if (!emojiMatch) {
            return interaction.reply(notice({
                title: 'Emoji inválido',
                description: 'Indicá un emoji personalizado válido del servidor.',
                tone: 'warning',
            }));
        }

        const emoji = interaction.guild.emojis.cache.get(emojiMatch[3]);

        if (!emoji) {
            return interaction.reply(notice({
                title: 'Emoji no encontrado',
                description: 'Ese emoji no está en este servidor.',
                tone: 'warning',
            }));
        }

        const name = emoji.name;
        await emoji.delete();

        return interaction.reply(notice({
            title: 'Emoji eliminado',
            description: `🗑️ Emoji **\`:${name}:\`** eliminado correctamente.`,
            tone: 'success',
        }));
    },

    async editarEmoji(interaction) {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageEmojisAndStickers)) {
            return interaction.reply(notice({
                title: 'Permisos insuficientes',
                description: 'No tenés permisos para editar emojis.',
                tone: 'error',
            }));
        }

        const emojiInput = interaction.options.getString('emoji');
        const nuevoNombre = interaction.options.getString('nombre').toLowerCase().replace(/[^a-z0-9_]/g, '');

        const emojiMatch = emojiInput.match(/<?(a)?:?(\w{2,32}):(\d{17,19})>?/);

        if (!emojiMatch) {
            return interaction.reply(notice({
                title: 'Emoji inválido',
                description: 'Indicá un emoji personalizado válido del servidor.',
                tone: 'warning',
            }));
        }

        const emoji = interaction.guild.emojis.cache.get(emojiMatch[3]);

        if (!emoji) {
            return interaction.reply(notice({
                title: 'Emoji no encontrado',
                description: 'Ese emoji no está en este servidor.',
                tone: 'warning',
            }));
        }

        await emoji.setName(nuevoNombre);

        return interaction.reply(notice({
            title: 'Emoji actualizado',
            description: `✅ Emoji renombrado a **\`:${nuevoNombre}:\`** ${emoji}`,
            tone: 'success',
        }));
    }
};
