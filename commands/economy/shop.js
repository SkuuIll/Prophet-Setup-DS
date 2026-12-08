// ═══ COMANDO: /shop ═══
const { SlashCommandBuilder, ActionRowBuilder, StringSelectMenuBuilder, ComponentType } = require('discord.js');
const { stmts } = require('../../database');
const config = require('../../config');
const { makeEmbed, notice } = require('../../utils/discordUI');

// Configuración de la tienda de roles
const ROLE_SHOP = [
    { id: 'rol_neon', name: 'Color Neón', desc: 'Rol con color verde neón brillante', price: 5000, emoji: '🟢', rareza: 'Común' },
    { id: 'rol_diablo', name: 'Color Diablo', desc: 'Rol con color rojo sangre', price: 5000, emoji: '🔴', rareza: 'Común' },
    { id: 'xp_boost', name: 'XP Boost x2', desc: 'Doble XP por 1 hora (se activa al comprar)', price: 8000, emoji: '⚡', rareza: 'Poco Común' },
    { id: 'shield', name: 'Escudo Anti-Rob', desc: 'Protege tu balance 24h contra /rob', price: 10000, emoji: '🛡️', rareza: 'Poco Común' },
    { id: 'lottery', name: 'Boleto de Lotería', desc: 'Chance de ganar entre 1x y 10x', price: 3000, emoji: '🎰', rareza: 'Común' },
    { id: 'rol_vip', name: 'Rango VIP Temporal', desc: 'Acceso a canales VIP (30 Días)', price: 15000, emoji: '💎', rareza: 'Premium' },
    { id: 'custom_role', name: 'Rol Personalizado', desc: 'Rol con el color que quieras (contactar Staff)', price: 25000, emoji: '🎨', rareza: 'Premium' },
    { id: 'legendary_badge', name: 'Insignia Legendaria', desc: 'Badge exclusivo en tu perfil', price: 50000, emoji: '👑', rareza: 'Legendario' },
];

const RAREZA_COLOR = {
    'Común': 0x78909C,
    'Poco Común': 0x43A047,
    'Premium': 0x9C27B0,
    'Legendario': 0xFFD700,
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('shop')
        .setDescription('🛒 Abre la tienda de roles para gastar tu economía'),

    async execute(interaction) {
        const userId = interaction.user.id;
        const eco = stmts.getEconomy(userId);
        const currency = config.ECONOMIA.CURRENCY;

        // Armar listado de items con estado de asequibilidad
        const renderDescription = (bal, boughtId = null) => {
            const shopList = ROLE_SHOP.map(item => {
                const canAfford = bal >= item.price;
                const icon = item.id === boughtId ? '✨' : canAfford ? '✅' : '🔒';
                return `> ${item.emoji} **${item.name}** — \`${currency} ${item.price.toLocaleString('es-AR')}\` ${icon}\n> *${item.desc}* · **${item.rareza}**`;
            }).join('\n\n');
            return (
                `> 💵 Tu saldo: **${currency} ${bal.toLocaleString('es-AR')}**\n\n` +
                `**Artículos disponibles:**\n\n` +
                shopList +
                `\n\n> ✅ = Podés comprar  ·  🔒 = Fondos insuficientes${boughtId ? '  ·  ✨ = Recién comprado' : ''}`
            );
        };

        const embed = makeEmbed({
            title: '🛒 Tienda Prophet Gaming',
            iconURL: interaction.guild.iconURL(),
            tone: 'success',
            description: renderDescription(eco.balance),
            footer: 'Seleccioná un artículo del menú para comprarlo · Economía',
            timestamp: true,
        });

        const options = ROLE_SHOP.map(item => ({
            label: `${item.name} — ${currency} ${item.price.toLocaleString()}`,
            description: item.desc,
            value: item.id,
            emoji: item.emoji
        }));

        const menu = new StringSelectMenuBuilder()
            .setCustomId('shop_selector')
            .setPlaceholder('🛍️ Seleccioná un artículo...')
            .addOptions(options);

        const row = new ActionRowBuilder().addComponents(menu);
        const msg = await interaction.reply({ embeds: [embed], components: [row], fetchReply: true });

        const collector = msg.createMessageComponentCollector({
            componentType: ComponentType.StringSelect,
            time: 90000,
            filter: i => i.user.id === interaction.user.id
        });

        collector.on('collect', async i => {
            const selectedId = i.values[0];
            const item = ROLE_SHOP.find(x => x.id === selectedId);
            if (!item) return;

            const currEco = stmts.getEconomy(userId);

            if (currEco.balance < item.price) {
                const falta = item.price - currEco.balance;
                return i.reply(notice({
                    title: 'Fondos insuficientes',
                    description:
                        `No te alcanza para **${item.name}**.\n\n` +
                        `> Costo: \`${currency} ${item.price.toLocaleString('es-AR')}\`\n` +
                        `> Tu saldo: \`${currency} ${currEco.balance.toLocaleString('es-AR')}\`\n` +
                        `> Te faltan: \`${currency} ${falta.toLocaleString('es-AR')}\``,
                    tone: 'error',
                    footer: 'Usá /work o /daily para ganar más',
                }));
            }

            const role = i.guild.roles.cache.find(r => r.name.toLowerCase().includes(item.name.toLowerCase().split(' ')[1] || item.name.toLowerCase()));

            if (!role && item.id !== 'rol_vip') {
                return i.reply(notice({
                    title: 'Artículo no disponible',
                    description: `El Staff todavía no creó el rol **"${item.name}"** en el servidor.`,
                    tone: 'warning',
                }));
            }

            const charge = stmts.atomicModifyBalance(userId, -item.price, 'shop', 'buy', item.id);
            if (!charge.success) {
                return i.reply(notice({
                    title: 'No se pudo procesar el cobro',
                    description: 'Saldo insuficiente al momento de confirmar la compra.',
                    tone: 'error',
                }));
            }

            try {
                if (role) await i.member.roles.add(role);
                if (item.id === 'rol_vip' && config.ROLES?.VIP) {
                    const vipRole = i.guild.roles.cache.find(r => r.name === config.ROLES.VIP);
                    if (vipRole) await i.member.roles.add(vipRole);
                }

                const newBal = charge.balance;

                await i.reply(notice({
                    title: '🛒 ¡Compra exitosa!',
                    description:
                        `> ${item.emoji} **${item.name}** ha sido añadido a tu cuenta.\n\n` +
                        `> 💸 Gastaste: **${currency} ${item.price.toLocaleString('es-AR')}**\n` +
                        `> 💵 Saldo restante: **${currency} ${newBal.toLocaleString('es-AR')}**`,
                    tone: 'success',
                    iconURL: interaction.user.displayAvatarURL(),
                    footer: `Rareza: ${item.rareza} · Economía`,
                }));

                // Actualizar embed con nuevo saldo
                const updatedEmbed = makeEmbed({
                    title: '🛒 Tienda Prophet Gaming',
                    iconURL: interaction.guild.iconURL(),
                    color: RAREZA_COLOR[item.rareza],
                    tone: 'success',
                    description: renderDescription(newBal, selectedId),
                    footer: 'Seleccioná un artículo del menú para comprarlo · Economía',
                    timestamp: true,
                });
                await interaction.editReply({ embeds: [updatedEmbed] });

            } catch {
                stmts.atomicModifyBalance(userId, item.price, 'shop', 'refund', item.id);
                await i.reply(notice({
                    title: 'Error asignando el rol',
                    description: 'No tengo permisos para darte el rol. Se devolvió tu dinero automáticamente.',
                    tone: 'error',
                }));
            }
        });

        collector.on('end', () => {
            const disabledMenu = new StringSelectMenuBuilder()
                .setCustomId('shop_selector_disabled')
                .setPlaceholder('⏰ Tienda cerrada — Usá /shop de nuevo')
                .setDisabled(true)
                .addOptions([{ label: 'Expirado', value: 'expired' }]);
            interaction.editReply({ components: [new ActionRowBuilder().addComponents(disabledMenu)] }).catch(() => { });
        });
    }
};
