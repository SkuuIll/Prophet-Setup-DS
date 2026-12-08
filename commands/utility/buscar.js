// ═══════════════════════════════════════════════════
//  COMANDO: /buscar
//  Búsqueda semántica en la base de conocimiento
// ═══════════════════════════════════════════════════

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const semanticSearch = require('../../modules/semanticSearch');
const { makeEmbed } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('buscar')
        .setDescription('Busca información en la base de conocimiento del servidor')
        .addStringOption(option =>
            option.setName('consulta')
                .setDescription('Qué quieres buscar')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('categoria')
                .setDescription('Filtrar por categoría')
                .setRequired(false)
                .addChoices(
                    { name: '📜 Reglas', value: 'rules' },
                    { name: '❓ FAQs', value: 'faq' },
                    { name: '📚 General', value: 'general' },
                    { name: '📝 Archivo de canal', value: 'channel_archive' },
                    { name: '🎮 Gaming', value: 'gaming' }
                ))
        .setDefaultMemberPermissions(PermissionFlagsBits.SendMessages),

    async execute(interaction) {
        const query = interaction.options.getString('consulta');
        const category = interaction.options.getString('categoria');

        await interaction.deferReply();

        try {
            // Realizar búsqueda inteligente
            const result = await semanticSearch.intelligentSearch(
                interaction.guildId,
                query,
                { category }
            );

            if (!result.success) {
                return interaction.editReply({
                    embeds: [makeEmbed({
                        title: 'Sin resultados',
                        description: result.message || 'No se encontraron coincidencias.',
                        tone: 'info',
                        footer: 'Búsqueda',
                    })],
                });
            }

            // Si hay respuesta de IA
            if (result.response) {
                const fields = result.results.length > 0
                    ? [{
                        name: '📄 Fuentes',
                        value: result.results.slice(0, 5).map((r, i) => `[${i + 1}] ${r.title}`).join('\n'),
                        inline: false
                    }]
                    : [];

                const embed = makeEmbed({
                    title: '🔍 Resultado de búsqueda',
                    tone: 'primary',
                    description: result.response,
                    fields,
                    footer: `${result.results.length} documentos encontrados`,
                    timestamp: true,
                });

                return interaction.editReply({ embeds: [embed] });
            }

            // Sin respuesta de IA, mostrar resultados directamente
            if (result.results.length === 0) {
                return interaction.editReply({
                    embeds: [makeEmbed({
                        title: 'Sin resultados',
                        description: 'No se encontraron resultados relevantes para esa búsqueda.',
                        tone: 'info',
                        footer: 'Búsqueda',
                    })],
                });
            }

            const embed = makeEmbed({
                title: '🔍 Resultados de búsqueda',
                tone: 'primary',
                description: result.results.slice(0, 3).map((r, i) =>
                    `**${i + 1}. ${r.title}**\n${r.content?.substring(0, 200) || 'Sin contenido'}...`
                ).join('\n\n'),
                footer: 'Búsqueda · Base de conocimiento',
                timestamp: true,
            });

            return interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error('[Buscar] Error:', error);
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'Error en búsqueda',
                    description: 'No pudimos completar la búsqueda. Intentá nuevamente más tarde.',
                    tone: 'error',
                    footer: 'Búsqueda',
                })],
            });
        }
    }
};
