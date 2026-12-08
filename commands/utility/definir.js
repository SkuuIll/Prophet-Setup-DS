// ═══ COMANDO: /definir ═══
const { SlashCommandBuilder } = require('discord.js');
const { makeEmbed } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('definir')
        .setDescription('📖 Buscar la definición de una palabra en inglés o español')
        .addStringOption(o =>
            o.setName('palabra')
                .setDescription('Palabra a buscar')
                .setRequired(true))
        .addStringOption(o =>
            o.setName('idioma')
                .setDescription('Idioma (por defecto: español)')
                .addChoices(
                    { name: '🇦🇷 Español', value: 'es' },
                    { name: '🇺🇸 Inglés', value: 'en' },
                )
                .setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply();

        const palabra = interaction.options.getString('palabra').trim().toLowerCase();
        const idioma = interaction.options.getString('idioma') || 'es';

        const langMap = {
            'es': { name: 'Español', flag: '🇦🇷', api: 'es' },
            'en': { name: 'Inglés', flag: '🇺🇸', api: 'en' },
        };
        const lang = langMap[idioma];

        try {
            const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/${lang.api}/${encodeURIComponent(palabra)}`);

            // Para español primero intentamos dictionaryapi, si falla usamos wiktionary
            let data;
            if (!res.ok && idioma === 'es') {
                // Fallback: Wiktionary (español)
                const wikRes = await fetch(`https://es.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(palabra)}`);
                if (!wikRes.ok) throw new Error('no_found');

                const wikData = await wikRes.json();
                const esDef = wikData.es?.[0];
                if (!esDef) throw new Error('no_found');

                const defs = esDef.definitions?.slice(0, 3) || [];
                const desc = defs
                    .map((d, i) => `> **${i + 1}.** ${d.definition.replace(/<[^>]+>/g, '').trim()}`)
                    .join('\n');

                return interaction.editReply({
                    embeds: [makeEmbed({
                        title: `📖 Definición · "${palabra}"`,
                        tone: 'info',
                        description: desc || '> Sin definición encontrada.',
                        footer: `Fuente: Wikcionario (${lang.flag} ${lang.name})`,
                        timestamp: true,
                    })]
                });
            }

            if (!res.ok) throw new Error('no_found');
            data = await res.json();

            if (!Array.isArray(data) || data.length === 0) throw new Error('no_found');

            const entry = data[0];
            const phonetic = entry.phonetics?.find(p => p.text)?.text || '';
            const meanings = entry.meanings?.slice(0, 2) || [];

            let desc = '';
            for (const meaning of meanings) {
                const partOfSpeech = meaning.partOfSpeech || 'desconocido';
                const defs = meaning.definitions?.slice(0, 2) || [];

                desc += `**_${partOfSpeech}_**\n`;
                for (const [i, def] of defs.entries()) {
                    desc += `> **${i + 1}.** ${def.definition}\n`;
                    if (def.example) {
                        desc += `> *Ej: "${def.example}"*\n`;
                    }
                }
                desc += '\n';
            }

            const synonyms = meanings[0]?.definitions?.[0]?.synonyms?.slice(0, 5) || [];
            if (synonyms.length > 0) {
                desc += `**Sinónimos:** ${synonyms.map(s => `\`${s}\``).join(', ')}`;
            }

            await interaction.editReply({
                embeds: [makeEmbed({
                    title: `📖 "${entry.word}"${phonetic ? ` — *${phonetic}*` : ''}`,
                    tone: 'info',
                    description: desc.trim() || '> Sin definición encontrada.',
                    footer: `Fuente: Free Dictionary API (${lang.flag} ${lang.name})`,
                    timestamp: true,
                })]
            });

        } catch {
            await interaction.editReply({
                embeds: [makeEmbed({
                    title: '📖 Definición · Sin resultados',
                    tone: 'warning',
                    description:
                        `> ❌ No encontré definición para **"${palabra}"** en ${lang.flag} ${lang.name}.\n\n` +
                        `> 💡 Verificá la ortografía o probá en otro idioma.`,
                    footer: '/definir <palabra> [idioma]',
                })]
            });
        }
    }
};
