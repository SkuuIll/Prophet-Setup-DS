// ═══ COMANDO: /traductor ═══
const { SlashCommandBuilder } = require('discord.js');
const { makeEmbed } = require('../../utils/discordUI');

const IDIOMAS = [
    { name: '🇦🇷 Español', value: 'es' },
    { name: '🇺🇸 Inglés', value: 'en' },
    { name: '🇧🇷 Portugués', value: 'pt' },
    { name: '🇫🇷 Francés', value: 'fr' },
    { name: '🇩🇪 Alemán', value: 'de' },
    { name: '🇮🇹 Italiano', value: 'it' },
    { name: '🇯🇵 Japonés', value: 'ja' },
    { name: '🇰🇷 Coreano', value: 'ko' },
    { name: '🇷🇺 Ruso', value: 'ru' },
    { name: '🇨🇳 Chino (simp.)', value: 'zh' },
];

const LANG_FLAGS = {
    es: '🇦🇷', en: '🇺🇸', pt: '🇧🇷', fr: '🇫🇷',
    de: '🇩🇪', it: '🇮🇹', ja: '🇯🇵', ko: '🇰🇷',
    ru: '🇷🇺', zh: '🇨🇳', af: '🇿🇦', ar: '🇸🇦',
};
const LANG_NAMES = {
    es: 'Español', en: 'Inglés', pt: 'Portugués', fr: 'Francés',
    de: 'Alemán', it: 'Italiano', ja: 'Japonés', ko: 'Coreano',
    ru: 'Ruso', zh: 'Chino',
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('traductor')
        .setDescription('🌐 Traducir texto a cualquier idioma')
        .addStringOption(o =>
            o.setName('texto')
                .setDescription('Texto a traducir')
                .setRequired(true)
                .setMaxLength(500))
        .addStringOption(o =>
            o.setName('destino')
                .setDescription('Idioma de destino (por defecto: Inglés)')
                .addChoices(...IDIOMAS)
                .setRequired(false))
        .addStringOption(o =>
            o.setName('origen')
                .setDescription('Idioma de origen (por defecto: auto-detectar)')
                .addChoices(...IDIOMAS)
                .setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply();

        const texto = interaction.options.getString('texto').trim();
        const destino = interaction.options.getString('destino') || 'en';
        const origen = interaction.options.getString('origen') || 'auto';

        // API de MyMemory (gratuita, 5000 chars/día anónimo, 10000 con email)
        const params = new URLSearchParams({
            q: texto,
            langpair: `${origen === 'auto' ? 'es' : origen}|${destino}`,
        });

        const url = `https://api.mymemory.translated.net/get?${params}`;

        try {
            const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
            if (!res.ok) throw new Error('API error');

            const data = await res.json();

            if (data.responseStatus !== 200) {
                throw new Error(data.responseMessage || 'translation_failed');
            }

            const traduccion = data.responseData.translatedText;
            const matchOrigen = data.responseData.detectedLanguage || origen;

            // Calidad de traducción
            const quality = parseFloat(data.responseData.match || 0);
            const qualityBar = quality >= 0.8
                ? '🟢 Alta'
                : quality >= 0.5
                    ? '🟡 Media'
                    : '🔴 Baja';

            const origenFlag = LANG_FLAGS[matchOrigen] || '🌐';
            const destinoFlag = LANG_FLAGS[destino] || '🌐';
            const origenName = LANG_NAMES[matchOrigen] || matchOrigen.toUpperCase();
            const destinoName = LANG_NAMES[destino] || destino.toUpperCase();

            await interaction.editReply({
                embeds: [makeEmbed({
                    title: '🌐 Traductor · Prophet Bot',
                    iconURL: interaction.user.displayAvatarURL(),
                    tone: 'info',
                    description: `Traducción de **${origenName}** a **${destinoName}**.`,
                    fields: [
                        {
                            name: `${origenFlag} Texto original (${origenName})`,
                            value: `\`\`\`\n${texto.slice(0, 400)}\n\`\`\``,
                            inline: false
                        },
                        {
                            name: `${destinoFlag} Traducción (${destinoName})`,
                            value: `\`\`\`\n${traduccion.slice(0, 400)}\n\`\`\``,
                            inline: false
                        },
                        {
                            name: '📊 Calidad',
                            value: qualityBar,
                            inline: true
                        },
                        {
                            name: '🔁 Desde → Hasta',
                            value: `${origenName} → ${destinoName}`,
                            inline: true
                        }
                    ],
                    footer: `Fuente: MyMemory API · ${interaction.user.username}`,
                    timestamp: true,
                })]
            });

        } catch {
            await interaction.editReply({
                embeds: [makeEmbed({
                    title: '🌐 Traductor · Error',
                    tone: 'error',
                    description:
                        `> ❌ **No pude traducir el texto.**\n\n` +
                        `> 💡 Verificá que el texto no esté vacío y volvé a intentarlo.`,
                    footer: 'Fuente: MyMemory API (gratis)',
                })]
            });
        }
    }
};
