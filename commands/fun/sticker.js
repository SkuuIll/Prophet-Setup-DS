// ════════════════════════════════════════════════════════════════
// 🎭 STICKER - Comando Fun
// Crear sticker desde imagen
// ════════════════════════════════════════════════════════════════

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const axios = require('axios');
const { makeEmbed, notice } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sticker')
        .setDescription('🎭 Crear y gestionar stickers del servidor')
        .addSubcommand(sub =>
            sub.setName('crear')
                .setDescription('➕ Crear un nuevo sticker')
                .addStringOption(opt =>
                    opt.setName('nombre')
                        .setDescription('Nombre del sticker')
                        .setRequired(true))
                .addStringOption(opt =>
                    opt.setName('imagen')
                        .setDescription('URL de la imagen (PNG/JPG/GIF/APNG)')
                        .setRequired(true))
                .addStringOption(opt =>
                    opt.setName('tags')
                        .setDescription('Tags de búsqueda separados por coma')
                        .setRequired(false))
                .addStringOption(opt =>
                    opt.setName('descripcion')
                        .setDescription('Descripción del sticker')
                        .setRequired(false)))
        .addSubcommand(sub =>
            sub.setName('info')
                .setDescription('ℹ️ Ver info de un sticker')
                .addStringOption(opt =>
                    opt.setName('id')
                        .setDescription('ID del sticker')
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('lista')
                .setDescription('📋 Ver todos los stickers del servidor'))
        .addSubcommand(sub =>
            sub.setName('borrar')
                .setDescription('🗑️ Eliminar un sticker')
                .addStringOption(opt =>
                    opt.setName('id')
                        .setDescription('ID del sticker')
                        .setRequired(true))),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        switch (subcommand) {
            case 'crear':
                return this.crearSticker(interaction);
            case 'info':
                return this.infoSticker(interaction);
            case 'lista':
                return this.listaStickers(interaction);
            case 'borrar':
                return this.borrarSticker(interaction);
        }
    },

    async crearSticker(interaction) {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageEmojisAndStickers)) {
            return interaction.reply(notice({
                title: 'Permisos insuficientes',
                description: 'No tenés permisos para gestionar stickers en este servidor.',
                tone: 'error',
            }));
        }

        await interaction.deferReply();

        const nombre = interaction.options.getString('nombre');
        const imagenUrl = interaction.options.getString('imagen');
        const tags = interaction.options.getString('tags') || nombre;
        const descripcion = interaction.options.getString('descripcion') || '';

        if (nombre.length < 2 || nombre.length > 30) {
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'Nombre inválido',
                    description: 'El nombre debe tener entre 2 y 30 caracteres.',
                    tone: 'warning',
                    footer: 'Diversión · Stickers',
                })],
            });
        }

        try {
            // Descargar imagen
            const response = await axios.get(imagenUrl, { 
                responseType: 'arraybuffer',
                maxContentLength: 500 * 1024 // 500KB max para stickers
            });

            const contentType = response.headers['content-type'];
            if (!contentType?.match(/image\/(png|jpeg|gif|webp)/)) {
                throw new Error('Formato no soportado. Usa PNG, JPG, GIF o WebP.');
            }

            const imageBuffer = Buffer.from(response.data);

            // Verificar límite de stickers
            const stickerCount = interaction.guild.stickers.cache.size;
            const maxStickers = interaction.guild.premiumTier >= 3 ? 60 : 
                                interaction.guild.premiumTier >= 2 ? 30 : 
                                interaction.guild.premiumTier >= 1 ? 15 : 5;

            if (stickerCount >= maxStickers) {
                return interaction.editReply({
                    embeds: [makeEmbed({
                        title: 'Límite alcanzado',
                        description: `El servidor alcanzó el límite máximo de **${maxStickers}** stickers.`,
                        tone: 'warning',
                        footer: 'Diversión · Stickers',
                    })],
                });
            }

            // Crear sticker
            const sticker = await interaction.guild.stickers.create({
                file: imageBuffer,
                name: nombre,
                tags: tags.split(',').map(t => t.trim()).slice(0, 5).join(', '),
                description: descripcion.substring(0, 100),
                reason: `Creado por ${interaction.user.tag}`
            });

            const embed = makeEmbed({
                title: '✅ Sticker creado',
                description: `**${nombre}**`,
                thumbnail: sticker.url,
                tone: 'success',
                fields: [
                    { name: '📝 Nombre', value: nombre, inline: true },
                    { name: '🏷️ Tags', value: sticker.tags, inline: true },
                    { name: '🆔 ID', value: sticker.id, inline: true },
                    { name: '📊 Total stickers', value: `${stickerCount + 1}/${maxStickers}`, inline: true }
                ],
                footer: 'Diversión · Stickers',
                timestamp: true,
            });

            return interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error('Error creando sticker:', error);
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'No se pudo crear el sticker',
                    description: 'Error al crear el sticker. Verificá que la imagen sea PNG/JPG/GIF/WebP (<500 KB); los detalles se registraron para el Staff.',
                    tone: 'error',
                    footer: 'Diversión · Stickers',
                })],
            });
        }
    },

    async infoSticker(interaction) {
        const stickerId = interaction.options.getString('id');
        const sticker = interaction.guild.stickers.cache.get(stickerId);

        if (!sticker) {
            return interaction.reply(notice({
                title: 'Sticker no encontrado',
                description: 'No encontré ese sticker en este servidor.',
                tone: 'warning',
            }));
        }

        const fields = [
            { name: '📝 Nombre', value: sticker.name, inline: true },
            { name: '🏷️ Tags', value: sticker.tags, inline: true },
            { name: '🆔 ID', value: sticker.id, inline: true },
            { name: '🎭 Tipo', value: String(sticker.format), inline: true },
            { name: '📅 Creado', value: `<t:${Math.floor(sticker.createdTimestamp / 1000)}:R>`, inline: true },
            { name: '🔗 URL', value: `[Ver original](${sticker.url})`, inline: true }
        ];
        if (sticker.description) {
            fields.push({ name: '📄 Descripción', value: sticker.description, inline: false });
        }

        const embed = makeEmbed({
            title: `🎭 ${sticker.name}`,
            description: `Detalles del sticker **${sticker.name}**.`,
            thumbnail: sticker.url,
            tone: 'primary',
            fields,
            footer: 'Diversión · Stickers',
            timestamp: true,
        });

        return interaction.reply({ embeds: [embed] });
    },

    async listaStickers(interaction) {
        const stickers = [...interaction.guild.stickers.cache.values()];

        if (stickers.length === 0) {
            return interaction.reply(notice({
                title: 'Sin stickers',
                description: 'Este servidor todavía no tiene stickers personalizados.',
                tone: 'info',
            }));
        }

        const stickerList = stickers.slice(0, 15).map(s =>
            `• **${s.name}** (\`${s.id}\`) - ${s.tags}`
        ).join('\n');

        const embed = makeEmbed({
            title: '🎭 Stickers del Servidor',
            description: `Total: **${stickers.length}** stickers`,
            tone: 'info',
            fields: [
                {
                    name: '📝 Lista',
                    value: stickerList + (stickers.length > 15 ? `\n*...y ${stickers.length - 15} más*` : ''),
                    inline: false,
                }
            ],
            footer: 'Diversión · Stickers',
            timestamp: true,
        });

        return interaction.reply({ embeds: [embed] });
    },

    async borrarSticker(interaction) {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageEmojisAndStickers)) {
            return interaction.reply(notice({
                title: 'Permisos insuficientes',
                description: 'No tenés permisos para eliminar stickers.',
                tone: 'error',
            }));
        }

        const stickerId = interaction.options.getString('id');
        const sticker = interaction.guild.stickers.cache.get(stickerId);

        if (!sticker) {
            return interaction.reply(notice({
                title: 'Sticker no encontrado',
                description: 'No encontré ese sticker en este servidor.',
                tone: 'warning',
            }));
        }

        const name = sticker.name;
        await sticker.delete();

        return interaction.reply(notice({
            title: 'Sticker eliminado',
            description: `🗑️ Sticker **"${name}"** eliminado correctamente.`,
            tone: 'success',
        }));
    }
};
