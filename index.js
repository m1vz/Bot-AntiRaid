const path = require('path');

const {
    Client,
    GatewayIntentBits,
    PermissionsBitField,
    PermissionFlagsBits,
    AttachmentBuilder,
    EmbedBuilder,
    SlashCommandBuilder,
    ChannelType,
    Events
} = require('discord.js');

const {
    joinVoiceChannel,
    entersState,
    VoiceConnectionStatus
} = require('@discordjs/voice');

require('dotenv').config();

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMembers
    ]
});




const INITIAL_SERVERS = [
    {
        trapChannelId: process.env.ID_CANAL_1,
        voiceChannelId: process.env.ID_CALL_1
    },

    {
        trapChannelId: process.env.ID_CANAL_2,
        voiceChannelId: process.env.ID_CALL_2
    }


];


const INITIAL_WHITELIST_ROLES = (process.env.WHITELIST_ROLES || '')
    .split(',')
    .map(id => id.trim())
    .filter(Boolean);




const guildConfigs = new Map();

function getGuildConfig(guildId) {
    if (!guildConfigs.has(guildId)) {
        guildConfigs.set(guildId, {
            trapChannelId: null,
            voiceChannelId: null,
            logChannelId: null,
            whitelistRoles: new Set(INITIAL_WHITELIST_ROLES),
            strikes: new Map()
        });
    }
    return guildConfigs.get(guildId);
}



const DM_TEXT = `\`\`\`
█   █   █   █   █    █████  ███   ███  █      ████
██ ██░ ██░  █░  █░    ░█░░░█ ░░█ █ ░░█ █░    █ ░░░░
█░█ █░░ █░░ █░░ █░░    █░░░█░ ░█░█░ ░█░█░░    ███░░░
█░░░█░░ █░░  █░█ ░░    █░░ █░░ █░█░░ █░█░░     ░░█
█░░ █░░███░   █ ░ ░    █░░  ███ ░░███ ░█████ ████░░
 ░░  ░░ ░░░    ░ ░      ░░   ░░░ ░ ░░░ ░░░░░░ ░░░░ ░
  ░   ░  ░░░    ░        ░    ░░░   ░░░  ░░░░░ ░░░░
\`\`\`
Você foi detectado enviando mensagem em um canal armadilha.`;


const DM_IMAGE_PATH = path.join(__dirname, 'assets', 'aviso.png');




function registrarStrike(config, userId) {
    const atual = (config.strikes.get(userId) || 0) + 1;
    config.strikes.set(userId, atual);
    return atual;
}

function definirPunicao(strikeCount) {
    if (strikeCount === 1) {
        return { tipo: 'timeout', ms: 60 * 60 * 1000, label: 'Timeout de 1 hora' };
    }
    if (strikeCount === 2) {
        return { tipo: 'timeout', ms: 24 * 60 * 60 * 1000, label: 'Timeout de 24 horas' };
    }
    return { tipo: 'ban', label: 'Ban permanente' };
}




async function enviarLog(config, guild, member, strikeCount, punicao) {
    if (!config.logChannelId) return;

    try {
        const canalLog = await guild.channels.fetch(config.logChannelId);
        if (!canalLog) return;

        const cor = strikeCount === 1 ? 0xFFD500 : strikeCount === 2 ? 0xFF7A00 : 0xFF0000;

        const embed = new EmbedBuilder()
            .setColor(cor)
            .setTitle('🛡️ Anti-Raid — Armadilha acionada')
            .setThumbnail(member.user.displayAvatarURL())
            .addFields(
                { name: 'Usuário', value: `${member.user.tag} (${member.id})`, inline: false },
                { name: 'Strike', value: `${strikeCount}/3`, inline: true },
                { name: 'Punição', value: punicao.label, inline: true }
            )
            .setTimestamp();

        await canalLog.send({ embeds: [embed] });

    } catch (err) {
        console.log('Erro ao enviar log:', err);
    }
}




function construirComandos() {
    return [
        new SlashCommandBuilder()
            .setName('config')
            .setDescription('Configura o anti-raid neste servidor')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
            .addSubcommand(sub =>
                sub.setName('trap')
                    .setDescription('Define o canal armadilha')
                    .addChannelOption(opt =>
                        opt.setName('canal')
                            .setDescription('Canal armadilha')
                            .addChannelTypes(ChannelType.GuildText)
                            .setRequired(true)))
            .addSubcommand(sub =>
                sub.setName('voice')
                    .setDescription('Define a call que o bot entra automaticamente')
                    .addChannelOption(opt =>
                        opt.setName('canal')
                            .setDescription('Canal de voz')
                            .addChannelTypes(ChannelType.GuildVoice)
                            .setRequired(true)))
            .addSubcommand(sub =>
                sub.setName('log')
                    .setDescription('Define o canal onde os logs de moderação são enviados')
                    .addChannelOption(opt =>
                        opt.setName('canal')
                            .setDescription('Canal de log')
                            .addChannelTypes(ChannelType.GuildText)
                            .setRequired(true)))
            .toJSON(),

        new SlashCommandBuilder()
            .setName('whitelist')
            .setDescription('Gerencia cargos isentos da armadilha')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
            .addSubcommand(sub =>
                sub.setName('add')
                    .setDescription('Adiciona um cargo à whitelist')
                    .addRoleOption(opt =>
                        opt.setName('cargo')
                            .setDescription('Cargo a isentar')
                            .setRequired(true)))
            .addSubcommand(sub =>
                sub.setName('remove')
                    .setDescription('Remove um cargo da whitelist')
                    .addRoleOption(opt =>
                        opt.setName('cargo')
                            .setDescription('Cargo a remover')
                            .setRequired(true)))
            .addSubcommand(sub =>
                sub.setName('list')
                    .setDescription('Lista os cargos isentos'))
            .toJSON(),

        new SlashCommandBuilder()
            .setName('stats')
            .setDescription('Mostra estatísticas do anti-raid neste servidor')
            .toJSON()
    ];
}



client.once(Events.ClientReady, async () => {

    console.log(`Bot ligado como ${client.user.tag}`);

    
    for (const server of INITIAL_SERVERS) {

        try {

            if (!server.voiceChannelId) continue;

            const channel = await client.channels.fetch(server.voiceChannelId);

            if (!channel) {
                console.log(`Call não encontrada: ${server.voiceChannelId}`);
                continue;
            }

            const config = getGuildConfig(channel.guild.id);
            config.voiceChannelId = server.voiceChannelId;
            if (server.trapChannelId) config.trapChannelId = server.trapChannelId;

            const connection = joinVoiceChannel({
                channelId: channel.id,
                guildId: channel.guild.id,
                adapterCreator: channel.guild.voiceAdapterCreator,
                selfDeaf: false,
                selfMute: true
            });

            await entersState(connection, VoiceConnectionStatus.Ready, 30000);

            console.log(`Conectado na call: ${channel.name}`);

        } catch (err) {
            console.log(`Erro ao entrar na call ${server.voiceChannelId}`);
            console.log(err);
        }
    }

    // garante config mesmo pra servidores que só têm canal armadilha (sem call)
    for (const server of INITIAL_SERVERS) {
        if (!server.trapChannelId) continue;

        try {
            const canal = await client.channels.fetch(server.trapChannelId);
            if (canal) {
                const config = getGuildConfig(canal.guild.id);
                config.trapChannelId = server.trapChannelId;
            }
        } catch (err) {
            console.log(`Canal armadilha não encontrado: ${server.trapChannelId}`);
        }
    }

    // registra os slash commands em cada servidor que o bot está
    const comandos = construirComandos();

    for (const guild of client.guilds.cache.values()) {
        try {
            await guild.commands.set(comandos);
            console.log(`Slash commands registrados em: ${guild.name}`);
        } catch (err) {
            console.log(`Erro ao registrar comandos em ${guild.name}:`, err);
        }
    }
});



client.on(Events.InteractionCreate, async (interaction) => {

    if (!interaction.isChatInputCommand()) return;
    if (!interaction.guild) return;

    const config = getGuildConfig(interaction.guild.id);

    try {

        if (interaction.commandName === 'config') {

            const sub = interaction.options.getSubcommand();
            const canal = interaction.options.getChannel('canal');

            if (sub === 'trap') {
                config.trapChannelId = canal.id;
                await interaction.reply({ content: `✅ Canal armadilha definido: ${canal}`, ephemeral: true });
            }

            if (sub === 'voice') {
                config.voiceChannelId = canal.id;

                try {
                    const connection = joinVoiceChannel({
                        channelId: canal.id,
                        guildId: interaction.guild.id,
                        adapterCreator: interaction.guild.voiceAdapterCreator,
                        selfDeaf: false,
                        selfMute: true
                    });
                    await entersState(connection, VoiceConnectionStatus.Ready, 30000);
                } catch (err) {
                    console.log('Erro ao entrar na call via /config voice:', err);
                }

                await interaction.reply({ content: `✅ Call definida: ${canal}`, ephemeral: true });
            }

            if (sub === 'log') {
                config.logChannelId = canal.id;
                await interaction.reply({ content: `✅ Canal de log definido: ${canal}`, ephemeral: true });
            }
        }

        if (interaction.commandName === 'whitelist') {

            const sub = interaction.options.getSubcommand();

            if (sub === 'add') {
                const cargo = interaction.options.getRole('cargo');
                config.whitelistRoles.add(cargo.id);
                await interaction.reply({ content: `✅ Cargo ${cargo} adicionado à whitelist.`, ephemeral: true });
            }

            if (sub === 'remove') {
                const cargo = interaction.options.getRole('cargo');
                config.whitelistRoles.delete(cargo.id);
                await interaction.reply({ content: `✅ Cargo ${cargo} removido da whitelist.`, ephemeral: true });
            }

            if (sub === 'list') {
                if (config.whitelistRoles.size === 0) {
                    await interaction.reply({ content: 'Nenhum cargo na whitelist ainda.', ephemeral: true });
                } else {
                    const lista = [...config.whitelistRoles].map(id => `<@&${id}>`).join('\n');
                    await interaction.reply({ content: `**Cargos isentos:**\n${lista}`, ephemeral: true });
                }
            }
        }

        if (interaction.commandName === 'stats') {

            const totalStrikes = [...config.strikes.values()].reduce((a, b) => a + b, 0);
            const totalUsuarios = config.strikes.size;

            const embed = new EmbedBuilder()
                .setColor(0x00B0F4)
                .setTitle('📊 Estatísticas — Anti-Raid')
                .addFields(
                    { name: 'Usuários que caíram na trap', value: `${totalUsuarios}`, inline: true },
                    { name: 'Total de strikes', value: `${totalStrikes}`, inline: true },
                    { name: 'Canal armadilha', value: config.trapChannelId ? `<#${config.trapChannelId}>` : 'não configurado', inline: false },
                    { name: 'Canal de log', value: config.logChannelId ? `<#${config.logChannelId}>` : 'não configurado', inline: false }
                )
                .setFooter({ text: 'Dados em memória — resetam se o bot reiniciar (ainda sem banco de dados)' });

            await interaction.reply({ embeds: [embed] });
        }

    } catch (err) {
        console.log('Erro ao processar interação:', err);
        if (interaction.isRepliable() && !interaction.replied) {
            await interaction.reply({ content: '❌ Ocorreu um erro ao processar o comando.', ephemeral: true }).catch(() => {});
        }
    }
});




client.on(Events.MessageCreate, async (message) => {

    if (message.author.bot) return;
    if (!message.member) return;
    if (!message.guild) return;

    const config = getGuildConfig(message.guild.id);

    if (!config.trapChannelId) return;
    if (message.channel.id !== config.trapChannelId) return;

    // ignora admins
    if (message.member.permissions.has(PermissionsBitField.Flags.Administrator)) return;

    // ignora cargos na whitelist
    if (message.member.roles.cache.some(role => config.whitelistRoles.has(role.id))) return;

    try {

        await message.delete();

        const strikeCount = registrarStrike(config, message.author.id);
        const punicao = definirPunicao(strikeCount);

        
        try {

            const attachment = new AttachmentBuilder(DM_IMAGE_PATH);

            await message.member.send({
                content: `${DM_TEXT}\n\n**Strike ${strikeCount}/3** — ${punicao.label}`,
                files: [attachment]
            });

        } catch (dmErr) {
            console.log(`Não consegui mandar DM pra ${message.author.tag} (provavelmente DM fechada)`);
        }

        if (punicao.tipo === 'timeout') {
            await message.member.timeout(punicao.ms, `Caiu no canal armadilha — strike ${strikeCount}`);
        } else {
            await message.member.ban({ reason: `Caiu no canal armadilha — strike ${strikeCount}` });
        }

        console.log(`${message.author.tag} caiu na trap — strike ${strikeCount} (${punicao.label})`);

        await enviarLog(config, message.guild, message.member, strikeCount, punicao);

    } catch (err) {
        console.log(err);
    }
});




client.login(process.env.TOKEN_BOT);
