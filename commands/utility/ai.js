// ═══ COMANDO: /ai — Chat con ProphetBot usando Gemini ═══

const { SlashCommandBuilder } = require('discord.js');
const { notice } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ai')
        .setDescription('🤖 Chateá con ProphetBot (IA con memoria de conversación)')
        .addSubcommand(sub => sub
            .setName('preguntar')
            .setDescription('Hacé una pregunta o escribí algo')
            .addStringOption(o => o.setName('mensaje').setDescription('Escribí tu pregunta o mensaje').setRequired(true))
        )
        .addSubcommand(sub => sub
            .setName('limpiar')
            .setDescription('Limpiá el historial de conversación de este canal')
        ),

    async execute(interaction) {
        return interaction.reply(notice({
            title: 'IA en mantenimiento',
            description: 'La Inteligencia Artificial está temporalmente desactivada por mantenimiento.',
            tone: 'info',
        }));
    }
};
