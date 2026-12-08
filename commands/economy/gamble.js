// ═══ COMANDO: /gamble ═══
const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { stmts } = require('../../database');
const config = require('../../config');
const { makeEmbed, notice } = require('../../utils/discordUI');

const WIN_PHRASES = [
    '🎉 ¡La ruleta giró a tu favor!',
    '💫 ¡Los astros te sonrieron esta vez!',
    '🔥 ¡Instinto de campeón, puro juego!',
    '⚡ ¡Un golpe de suerte legendario!',
    '🤑 ¡El dinero llegó solo, rey!',
    '🎯 ¡Aim assist del universo activado!',
    '💎 ¡Drop de coins, full loot conseguido!',
    '🍀 ¡La suerte es tuya hoy, aprovechála!',
    '🚀 ¡Despegaste directo al top 1!',
    '🪅 ¡El as siempre estaba en tu manga!',
    '🌶️ ¡Sabes cómo se come, jefe!',
    '🏆 ¡Chicken dinner del casino!',
    '💰 Llovieron coins, y estabas en el lugar correcto.',
    '🤯 ¡Eso es lo que se llama olfato gamer!',
];

const LOSE_PHRASES = [
    '📉 La ruleta fue implacable...',
    '😬 La suerte te dio la espalda.',
    '💀 El casino siempre gana... hoy.',
    '🌧️ Mala racha, mañana mejor.',
    '🎲 El azar no perdonó esta vez.',
    '😭 Se fue como llegó, rápido y sin aviso.',
    '🫣 El RNG te odio esta vez.',
    '🔫 Headshot de la mala suerte.',
    '💫 Caiste en zone sin botiquin. R.I.P. coins.',
    '🤪 ¿En qué estabas pensando? (igual nosotros tampoco sabemos).',
    '💔 El corazón del servidor llora contigo.',
    '🌪️ Vino la tormenta y se llevó todo.',
    '💀 GG no re. La casa siempre gana, campeon.',
    '🙍 Hasta los pros pierden una. Seguimos.',
];

module.exports = {
    cooldown: 5, // 5 segundos entre apuestas
    data: new SlashCommandBuilder()
        .setName('gamble')
        .setDescription('🎰 Apostar dinero — ¡Doble o Nada!')
        .addIntegerOption(o => o.setName('cantidad').setDescription('Cantidad a apostar').setMinValue(10).setRequired(true)),

    async execute(interaction) {
        const amount = interaction.options.getInteger('cantidad');
        const userId = interaction.user.id;
        const eco = stmts.getEconomy(userId);

        // Evitar importes manipulados o premios fuera del rango de enteros seguros.
        if (!Number.isSafeInteger(amount) || amount < 10
            || amount > Math.floor(Number.MAX_SAFE_INTEGER / 5)) {
            return interaction.reply(notice({
                title: 'Apuesta inválida',
                description: 'La apuesta debe ser un número entero válido dentro del límite permitido.',
                tone: 'warning',
            }));
        }

        if (eco.balance < amount) {
            return interaction.reply({
                embeds: [makeEmbed({
                    title: '🎰 Fondos insuficientes',
                    description:
                        `> ❌ **No tenés suficiente saldo.**\n\n` +
                        `> 💰 Apuesta: **${config.ECONOMIA.CURRENCY} ${amount.toLocaleString('es-AR')}**\n` +
                        `> 💵 Tu saldo: **${config.ECONOMIA.CURRENCY} ${eco.balance.toLocaleString('es-AR')}**`,
                    tone: 'error',
                    footer: 'Economía · Usá /work o /daily para ganar más',
                })],
                flags: MessageFlags.Ephemeral,
            });
        }

        await interaction.deferReply();

        // ── Slot Machine ──
        const SYMBOLS = ['🍒', '🍋', '🍊', '💎', '7️⃣', '🔔', '⭐', '🍀'];
        const roll = () => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];

        const s1 = roll(), s2 = roll(), s3 = roll();
        const slotDisplay = `\`╔══════════╗\`\n\`║\` ${s1} \`│\` ${s2} \`│\` ${s3} \`║\`\n\`╚══════════╝\``;

        // Animación de giro
        const spinEmbed = makeEmbed({
            title: '🎰 Casino Prophet · Girando...',
            iconURL: interaction.user.displayAvatarURL(),
            tone: 'primary',
            description:
                `> 🎲 Apostando **${config.ECONOMIA.CURRENCY} ${amount.toLocaleString('es-AR')}**...\n\n` +
                `\`╔══════════╗\`\n\`║\` ❓ \`│\` ❓ \`│\` ❓ \`║\`\n\`╚══════════╝\`\n\n` +
                `> *Los rodillos están girando...*`,
            footer: 'Casino Prophet',
        });
        await interaction.editReply({ embeds: [spinEmbed] });


        // Determinar resultado
        let multiplier = 0;
        let resultLabel = '';

        if (s1 === s2 && s2 === s3) {
            // Triple — premio gordo
            multiplier = s1 === '7️⃣' ? 5 : s1 === '💎' ? 4 : 3;
            resultLabel = s1 === '7️⃣' ? '🎰 ¡¡¡JACKPOT!!!' : '🎰 ¡TRIPLE!';
        } else if (s1 === s2 || s2 === s3 || s1 === s3) {
            // Doble — gana x1.5
            multiplier = 1.5;
            resultLabel = '✨ ¡Par!';
        } else {
            // Nada
            multiplier = 0;
            resultLabel = '💀 Sin suerte';
        }

        const winnings = Math.floor(amount * multiplier);
        const netGain = winnings - amount;
        const phrase = multiplier > 0
            ? WIN_PHRASES[Math.floor(Math.random() * WIN_PHRASES.length)]
            : LOSE_PHRASES[Math.floor(Math.random() * LOSE_PHRASES.length)];

        // Resolver la apuesta en una sola operación: no se puede apostar,
        // gastar el dinero durante la animación y escapar del débito si se pierde.
        const settlement = stmts.atomicModifyBalance(
            userId, netGain, 'slots', 'spin', `wager=${amount};multiplier=${multiplier}`
        );
        if (!settlement.success) {
            return interaction.editReply({
                embeds: [makeEmbed({
                    title: 'Apuesta no procesada',
                    description: 'Saldo insuficiente o límite permitido alcanzado.',
                    tone: 'error',
                    footer: 'Casino Prophet',
                })],
            });
        }
        await new Promise(r => setTimeout(r, 1800));

        if (multiplier > 0) {
            const newBal = settlement.balance;

            const embed = makeEmbed({
                title: `🎰 ${resultLabel} (x${multiplier})`,
                iconURL: interaction.user.displayAvatarURL(),
                color: multiplier >= 3 ? 0xFFD700 : undefined,
                tone: 'success',
                description:
                    `${slotDisplay}\n\n` +
                    `> ${phrase}\n\n` +
                    `> 💰 Apuesta: **${config.ECONOMIA.CURRENCY} ${amount.toLocaleString('es-AR')}**\n` +
                    `> 🏆 Ganancia: **+${config.ECONOMIA.CURRENCY} ${netGain.toLocaleString('es-AR')}** (x${multiplier})\n` +
                    `> 💵 Nuevo saldo: **${config.ECONOMIA.CURRENCY} ${newBal.toLocaleString('es-AR')}**`,
                footer: 'Casino Prophet · ¿Otra ronda?',
                timestamp: true,
            });
            await interaction.editReply({ embeds: [embed] });
        } else {
            const newBal = settlement.balance;

            const embed = makeEmbed({
                title: `🎰 ${resultLabel}`,
                iconURL: interaction.user.displayAvatarURL(),
                tone: 'error',
                description:
                    `${slotDisplay}\n\n` +
                    `> ${phrase}\n\n` +
                    `> 💸 **-${config.ECONOMIA.CURRENCY} ${amount.toLocaleString('es-AR')}**\n` +
                    `> 💵 Nuevo saldo: **${config.ECONOMIA.CURRENCY} ${newBal.toLocaleString('es-AR')}**`,
                footer: 'Casino Prophet · Mejor suerte la próxima',
                timestamp: true,
            });
            await interaction.editReply({ embeds: [embed] });
        }
    }
};
