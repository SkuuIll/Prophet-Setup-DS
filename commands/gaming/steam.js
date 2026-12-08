// ═══════════════════════════════════════════════════
//  COMANDO: /steam
//  Integración con Steam
// ═══════════════════════════════════════════════════

const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const steam = require('../../modules/steamIntegration');
const { makeEmbed, notice } = require('../../utils/discordUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('steam')
        .setDescription('Integración con Steam')
        .addSubcommand(sub =>
            sub.setName('vincular')
                .setDescription('Vincula tu cuenta de Steam')
                .addStringOption(opt => 
                    opt.setName('perfil')
                        .setDescription('Steam ID, URL o vanity name')
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('perfil')
                .setDescription('Muestra tu perfil de Steam vinculado')
                .addUserOption(opt => opt.setName('usuario').setDescription('Usuario de Discord').setRequired(false)))
        .addSubcommand(sub =>
            sub.setName('juegos')
                .setDescription('Muestra tu biblioteca de juegos')
                .addUserOption(opt => opt.setName('usuario').setDescription('Usuario de Discord').setRequired(false))
                .addIntegerOption(opt => opt.setName('pagina').setDescription('Página de resultados').setRequired(false)))
        .addSubcommand(sub =>
            sub.setName('info')
                .setDescription('Información de un juego de Steam')
                .addIntegerOption(opt => opt.setName('app_id').setDescription('App ID del juego').setRequired(false))
                .addStringOption(opt => opt.setName('nombre').setDescription('Nombre del juego').setRequired(false)))
        .addSubcommand(sub =>
            sub.setName('desvincular')
                .setDescription('Desvincula tu cuenta de Steam')),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const apiKey = process.env.STEAM_API_KEY;

        if (!apiKey && ['vincular', 'perfil', 'juegos', 'info'].includes(subcommand)) {
            return interaction.reply(notice({
                title: 'Steam no disponible',
                description: 'La integración de Steam no está configurada en este servidor.',
                tone: 'warning',
            }));
        }

        switch (subcommand) {
            case 'vincular':
                return await handleVincular(interaction, apiKey);
            case 'perfil':
                return await handlePerfil(interaction, apiKey);
            case 'juegos':
                return await handleJuegos(interaction);
            case 'info':
                return await handleInfo(interaction, apiKey);
            case 'desvincular':
                return await handleDesvincular(interaction);
        }
    }
};

async function handleVincular(interaction, apiKey) {
    const perfilInput = interaction.options.getString('perfil');

    await interaction.deferReply();

    const result = await steam.linkSteamAccount(
        interaction.user.id,
        interaction.guildId,
        perfilInput,
        apiKey
    );

    if (!result.success) {
        return interaction.editReply({
            embeds: [makeEmbed({
                title: 'No se pudo vincular Steam',
                description: result.error,
                tone: 'error',
                footer: 'Gaming · Steam',
            })],
        });
    }

    const embed = makeEmbed({
        title: 'Steam vinculado',
        description: `Tu cuenta **${result.profile.personaName}** fue vinculada correctamente.`,
        color: 0x1b2838,
        thumbnail: result.profile.avatar,
        fields: [
            { name: '🆔 Steam ID', value: result.profile.steamId, inline: true },
            { name: '🌐 País', value: result.profile.countryCode || 'N/A', inline: true }
        ],
        footer: 'Usá /steam perfil para ver tus estadísticas',
    });

    return interaction.editReply({ embeds: [embed] });
}

async function handlePerfil(interaction, apiKey) {
    const discordUser = interaction.options.getUser('usuario');
    const userId = discordUser?.id || interaction.user.id;

    const account = steam.getLinkedSteamAccount(userId, interaction.guildId);

    if (!account) {
        return interaction.reply(notice({
            title: 'Cuenta sin vincular',
            description: discordUser
                ? `${discordUser.username} no tiene una cuenta de Steam vinculada.`
                : 'No tenés una cuenta de Steam vinculada. Usá `/steam vincular` primero.',
            tone: 'warning',
        }));
    }

    await interaction.deferReply();

    const embed = await steam.generateSteamProfileEmbed(account, apiKey);

    if (embed.error) {
        return interaction.editReply({
            embeds: [makeEmbed({
                title: 'No pudimos cargar el perfil',
                description: embed.error,
                tone: 'error',
                footer: 'Gaming · Steam',
            })],
        });
    }

    // Botones
    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId(`steam_games_${userId}_0`)
                .setLabel('Ver Juegos')
                .setStyle(ButtonStyle.Primary)
                .setEmoji('📚'),
            new ButtonBuilder()
                .setLabel('Perfil Steam')
                .setStyle(ButtonStyle.Link)
                .setURL(account.profile_url)
        );

    return interaction.editReply({ embeds: [embed], components: [row] });
}

async function handleJuegos(interaction) {
    const discordUser = interaction.options.getUser('usuario');
    const userId = discordUser?.id || interaction.user.id;
    const pagina = interaction.options.getInteger('pagina') || 0;

    const account = steam.getLinkedSteamAccount(userId, interaction.guildId);

    if (!account) {
        return interaction.reply(notice({
            title: 'Cuenta sin vincular',
            description: 'No tenés una cuenta de Steam vinculada.',
            tone: 'warning',
        }));
    }

    const embed = steam.generateLibraryEmbed(account, pagina);

    if (embed.error) {
        return interaction.reply(notice({
            title: 'No se pudo cargar la biblioteca',
            description: embed.error,
            tone: 'error',
        }));
    }

    // Botones de navegación
    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId(`steam_games_${userId}_${pagina - 1}`)
                .setLabel('◀️ Anterior')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(pagina === 0),
            new ButtonBuilder()
                .setCustomId(`steam_games_${userId}_${pagina + 1}`)
                .setLabel('Siguiente ▶️')
                .setStyle(ButtonStyle.Secondary)
        );

    return interaction.reply({ embeds: [embed], components: [row] });
}

async function handleInfo(interaction, apiKey) {
    let appId = interaction.options.getInteger('app_id');
    const nombre = interaction.options.getString('nombre');

    // Si se busca por nombre, buscar el app ID
    if (!appId && nombre) {
        // Buscar en la tienda de Steam
        try {
            const searchRes = await fetch(
                `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(nombre)}&cc=AR&l=spanish`
            );
            const searchData = await searchRes.json();

            if (searchData.items?.length > 0) {
                appId = searchData.items[0].id;
            } else {
                return interaction.reply(notice({
                    title: 'Juego no encontrado',
                    description: `No encontramos resultados en Steam para **${nombre}**.`,
                    tone: 'warning',
                }));
            }
        } catch {
            return interaction.reply(notice({
                title: 'Error en Steam',
                description: 'No pudimos consultar la tienda de Steam en este momento.',
                tone: 'error',
            }));
        }
    }

    if (!appId) {
        return interaction.reply(notice({
            title: 'Falta parámetro',
            description: 'Indicá un `app_id` o el `nombre` del juego a buscar.',
            tone: 'warning',
        }));
    }

    await interaction.deferReply();

    const embed = await steam.generateGameEmbed(appId, null, apiKey);

    if (embed.error) {
        return interaction.editReply({
            embeds: [makeEmbed({
                title: 'No se pudo cargar el juego',
                description: embed.error,
                tone: 'error',
                footer: 'Gaming · Steam',
            })],
        });
    }

    return interaction.editReply({ embeds: [embed] });
}

async function handleDesvincular(interaction) {
    const deleted = steam.unlinkSteamAccount(interaction.user.id, interaction.guildId);

    if (deleted) {
        return interaction.reply(notice({
            title: 'Cuenta desvinculada',
            description: 'Tu cuenta de Steam fue desvinculada correctamente.',
            tone: 'success',
        }));
    }
    return interaction.reply(notice({
        title: 'Sin cuenta vinculada',
        description: 'No tenías una cuenta de Steam vinculada.',
        tone: 'info',
    }));
}
