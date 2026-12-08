// ════════════════════════════════════════════════════════════════
// 🎵 TIKTOK - Comando Utility
// Descargar video de TikTok sin marca de agua
// ════════════════════════════════════════════════════════════════

const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const axios = require('axios');
const { makeEmbed } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('tiktok')
        .setDescription('🎵 Descargar videos de TikTok sin marca de agua')
        .addSubcommand(sub =>
            sub.setName('video')
                .setDescription('📥 Descargar video')
                .addStringOption(opt =>
                    opt.setName('url')
                        .setDescription('URL del video de TikTok')
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('audio')
                .setDescription('🎵 Descargar solo el audio')
                .addStringOption(opt =>
                    opt.setName('url')
                        .setDescription('URL del video de TikTok')
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('info')
                .setDescription('ℹ️ Ver información del video')
                .addStringOption(opt =>
                    opt.setName('url')
                        .setDescription('URL del video de TikTok')
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('perfil')
                .setDescription('👤 Ver perfil de usuario')
                .addStringOption(opt =>
                    opt.setName('username')
                        .setDescription('Nombre de usuario (sin @)')
                        .setRequired(true))),

    async execute(interaction) {
        await interaction.deferReply();

        const subcommand = interaction.options.getSubcommand();

        switch (subcommand) {
            case 'video':
                return this.descargarVideo(interaction);
            case 'audio':
                return this.descargarAudio(interaction);
            case 'info':
                return this.verInfo(interaction);
            case 'perfil':
                return this.verPerfil(interaction);
        }
    },

    async descargarVideo(interaction) {
        const url = interaction.options.getString('url');

        // Validar URL
        if (!this.isValidTikTokUrl(url)) {
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'URL de TikTok inválida',
                    description: 'Usá una URL válida como `https://www.tiktok.com/@user/video/123456`.',
                    tone: 'warning',
                    footer: 'TikTok',
                })],
            });
        }

        try {
            // Usar API de tikwm para obtener info
            const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`;
            const response = await axios.get(apiUrl, { timeout: 15000 });

            if (response.data.code !== 0 || !response.data.data) {
                throw new Error('No pude procesar el video');
            }

            const data = response.data.data;
            const videoUrl = data.play;

            const embed = makeEmbed({
                title: '🎵 Video de TikTok',
                description: `**${data.title || 'Sin título'}**`,
                color: 0x1A1A2E,
                thumbnail: data.cover || undefined,
                fields: [
                    { name: '👤 Autor', value: `@${data.author?.nickname || 'desconocido'}`, inline: true },
                    { name: '❤️ Likes', value: this.formatNumber(data.digg_count), inline: true },
                    { name: '💬 Comentarios', value: this.formatNumber(data.comment_count), inline: true },
                    { name: '🔄 Shares', value: this.formatNumber(data.share_count), inline: true },
                    { name: '▶️ Vistas', value: this.formatNumber(data.play_count), inline: true },
                    { name: '⏱️ Duración', value: `${data.duration || '?'}s`, inline: true }
                ],
                footer: 'TikTok · Video sin marca de agua',
                timestamp: true,
            });

            const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setLabel('📥 Descargar Sin WM')
                        .setStyle(ButtonStyle.Link)
                        .setURL(videoUrl),
                    new ButtonBuilder()
                        .setLabel('🎵 Audio')
                        .setStyle(ButtonStyle.Link)
                        .setURL(data.music || videoUrl),
                    new ButtonBuilder()
                        .setLabel('🔗 Original')
                        .setStyle(ButtonStyle.Link)
                        .setURL(url)
                );

            return interaction.editReply({ embeds: [embed], components: [row] });

        } catch (error) {
            console.error('Error descargando TikTok:', error.message);

            const embed = makeEmbed({
                title: '🎵 TikTok',
                description: 'No pude procesar el video directamente. Podés usar estos servicios alternativos:',
                tone: 'warning',
                fields: [
                    {
                        name: '📥 Servicios de descarga',
                        value:
                            `• [SnapTik](https://snaptik.app/${url})\n` +
                            `• [SSSTik](https://ssstik.io/${url})\n` +
                            `• [TikMate](https://tikmate.online/${url})`,
                        inline: false
                    }
                ],
                footer: 'TikTok',
                timestamp: true,
            });

            return interaction.editReply({ embeds: [embed] });
        }
    },

    async descargarAudio(interaction) {
        const url = interaction.options.getString('url');

        if (!this.isValidTikTokUrl(url)) {
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'URL inválida',
                    description: 'Ingresá una URL válida de TikTok.',
                    tone: 'warning',
                    footer: 'TikTok',
                })],
            });
        }

        try {
            const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`;
            const response = await axios.get(apiUrl, { timeout: 15000 });

            if (response.data.code !== 0) {
                throw new Error('Error procesando');
            }

            const data = response.data.data;

            const embed = makeEmbed({
                title: '🎵 Audio de TikTok',
                description: `**${data.music_info?.title || 'Audio original'}**`,
                color: 0x1A1A2E,
                fields: [
                    { name: '👤 Autor', value: data.music_info?.author || '@' + data.author?.nickname, inline: true },
                    { name: '⏱️ Duración', value: `${data.music_info?.duration || data.duration}s`, inline: true }
                ],
                footer: 'TikTok',
                timestamp: true,
            });

            const audioUrl = data.music || data.play;

            const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setLabel('📥 Descargar Audio')
                        .setStyle(ButtonStyle.Link)
                        .setURL(audioUrl)
                );

            return interaction.editReply({ embeds: [embed], components: [row] });

        } catch (error) {
            console.error('Error obteniendo audio:', error);
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'Audio no disponible',
                    description: 'No pude obtener el audio. Probá con `/tiktok video` para ver opciones alternativas.',
                    tone: 'error',
                    footer: 'TikTok',
                })],
            });
        }
    },

    async verInfo(interaction) {
        const url = interaction.options.getString('url');

        if (!this.isValidTikTokUrl(url)) {
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'URL inválida',
                    description: 'Ingresá una URL válida de TikTok.',
                    tone: 'warning',
                    footer: 'TikTok',
                })],
            });
        }

        try {
            const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`;
            const response = await axios.get(apiUrl, { timeout: 15000 });

            if (response.data.code !== 0) {
                throw new Error('Error obteniendo info');
            }

            const data = response.data.data;

            const embed = makeEmbed({
                title: '📋 Info del Video',
                description: `**${data.title || 'Sin descripción'}**`,
                color: 0x1A1A2E,
                thumbnail: data.cover || undefined,
                fields: [
                    { name: '👤 Autor', value: `@${data.author?.nickname || 'desconocido'}`, inline: true },
                    { name: '🆔 ID', value: data.id, inline: true },
                    { name: '📅 Creado', value: `<t:${data.create_time}:R>`, inline: true },
                    { name: '❤️ Likes', value: this.formatNumber(data.digg_count), inline: true },
                    { name: '💬 Comentarios', value: this.formatNumber(data.comment_count), inline: true },
                    { name: '🔄 Shares', value: this.formatNumber(data.share_count), inline: true },
                    { name: '▶️ Vistas', value: this.formatNumber(data.play_count), inline: true },
                    { name: '⏱️ Duración', value: `${data.duration}s`, inline: true },
                    { name: '🎵 Sonido', value: data.music_info?.title || 'Original', inline: false }
                ],
                footer: 'TikTok',
                timestamp: true,
            });

            return interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error('Error obteniendo info:', error);
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'No se pudo consultar',
                    description: 'No pude obtener la información del video en este momento.',
                    tone: 'error',
                    footer: 'TikTok',
                })],
            });
        }
    },

    async verPerfil(interaction) {
        const username = interaction.options.getString('username').replace('@', '');

        const profileUrl = `https://www.tiktok.com/@${username}`;

        const embed = makeEmbed({
            title: `🎵 @${username}`,
            url: profileUrl,
            description: 'Perfil de TikTok',
            color: 0x1A1A2E,
            thumbnail: `https://ui-avatars.com/api/?name=${username}&background=000000&color=fff&size=200`,
            fields: [{ name: '🔗 Ver Perfil', value: `[Abrir en TikTok](${profileUrl})`, inline: true }],
            footer: 'TikTok',
            timestamp: true,
        });

        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setLabel('Ver en TikTok')
                    .setStyle(ButtonStyle.Link)
                    .setURL(profileUrl)
            );

        return interaction.editReply({ embeds: [embed], components: [row] });
    },

    isValidTikTokUrl(url) {
        return url.match(/tiktok\.com\/@[\w.-]+\/video\/\d+/) || 
               url.match(/vm\.tiktok\.com\/[\w]+/) ||
               url.match(/vt\.tiktok\.com\/[\w]+/);
    },

    formatNumber(num) {
        if (!num) return '0';
        if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
        return num.toString();
    }
};
