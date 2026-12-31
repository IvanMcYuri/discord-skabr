import {
  Client,
  GatewayIntentBits,
  Partials,
  REST,
  Routes,
  SlashCommandBuilder
} from "discord.js";

const BOT_TOKEN = process.env.BOT_TOKEN;

// Канал для приветствий и сообщений о выходе
const WELCOME_CHANNEL_ID = process.env.WELCOME_CHANNEL_ID || "1534327950596505612";
const LEAVE_CHANNEL_ID = process.env.LEAVE_CHANNEL_ID || WELCOME_CHANNEL_ID;

// Каналы для отслеживания и отправки оповещений о стриме
const STREAM_SOURCE_CHANNEL_ID = "1586004732516901054";
const STREAM_NOTIFY_CHANNEL_ID = "1579646529667469312";

// Настройки анонимных реквестов и Make.com
const REQUESTS_CHANNEL_ID = process.env.REQUESTS_CHANNEL_ID || "1588089016396554331";
const MAKE_NEW_REQUEST_WEBHOOK = process.env.MAKE_NEW_REQUEST_WEBHOOK || "УКАЖИ_URL_ВЕБХУКА_MAKE_1";
const MAKE_MOD_ACTION_WEBHOOK = process.env.MAKE_MOD_ACTION_WEBHOOK || "УКАЖИ_URL_ВЕБХУКА_MAKE_2";

// Ссылка на стартовое сообщение
const START_MESSAGE_URL = "https://discord.com/channels/1534327948067344548/1534327950596505611/1534377256217215088";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers, // Для входа, выхода и подсчёта участников
    GatewayIntentBits.GuildMessages, // Для отслеживания сообщений в канале стримов
    GatewayIntentBits.MessageContent // Для чтения заголовка и картинки из Streamcord
  ],
  partials: [Partials.GuildMember] // Чтобы выход срабатывал даже для тех, кто не в кэше
});

// Регистрация slash-команды /anonim
const commands = [
  new SlashCommandBuilder()
    .setName("anonim")
    .setDescription("Отправить анонимный пост на модерацию")
    .addAttachmentOption((option) =>
      option
        .setName("media")
        .setDescription("Картинка, GIF или видео")
        .setRequired(false)
    )
    .addStringOption((option) =>
      option
        .setName("text")
        .setDescription("Текст или ссылка на медиа (необязательно)")
        .setRequired(false)
    )
    .addBooleanOption((option) =>
      option
        .setName("spoiler")
        .setDescription("Скрыть медиа под спойлер?")
        .setRequired(false)
    )
    .toJSON()
];

client.once("clientReady", async () => {
  console.log(`✅ Бот discord-skabr запущен как ${client.user.tag}`);

  const rest = new REST({ version: "10" }).setToken(BOT_TOKEN);
  for (const guild of client.guilds.cache.values()) {
    try {
      await rest.put(Routes.applicationGuildCommands(client.user.id, guild.id), {
        body: commands
      });
      await guild.members.fetch();
    } catch (err) {
      console.error(`⚠️ Ошибка инициализации для ${guild.name}:`, err.message);
    }
  }
});

// =========================================================================
// 1. ВХОД УЧАСТНИКА НА СЕРВЕР
// =========================================================================
client.on("guildMemberAdd", async (member) => {
  if (member.user?.bot) return;

  try {
    const channel =
      member.guild.channels.cache.get(WELCOME_CHANNEL_ID) ||
      (await member.guild.channels.fetch(WELCOME_CHANNEL_ID));

    if (!channel || !channel.isTextBased()) return;

    await channel.send({
      content: `Привет-привет, <@${member.id}>.\nНачни с канала ${START_MESSAGE_URL}, подробно его прочитав.`
    });

    console.log(`👋 Поприветствовали ${member.user.tag} (${member.id})`);
  } catch (err) {
    console.error(`❌ Ошибка при приветствии ${member.user?.tag}:`, err.message);
  }
});

// =========================================================================
// 2. ВЫХОД УЧАСТНИКА С СЕРВЕРА
// =========================================================================
client.on("guildMemberRemove", async (member) => {
  if (member.user?.bot) return;

  try {
    await member.guild.members.fetch();
  } catch (err) {
    console.error("Ошибка fetch участников:", err.message);
  }

  const botsCount = member.guild.members.cache.filter((m) => m.user.bot).size;
  const totalMembers = Math.max(
    member.guild.memberCount - botsCount,
    member.guild.members.cache.filter((m) => !m.user.bot).size
  );

  try {
    const channel =
      member.guild.channels.cache.get(LEAVE_CHANNEL_ID) ||
      (await member.guild.channels.fetch(LEAVE_CHANNEL_ID));

    if (!channel || !channel.isTextBased()) return;

    await channel.send({
      content: `<@${member.id}> вышел с сервера. Нас всё ещё — ${totalMembers}`
    });

    console.log(`🚪 Участник ${member.user?.tag} (${member.id}) вышел. Осталось: ${totalMembers}`);
  } catch (err) {
    console.error(`❌ Ошибка при отправке сообщения о выходе ${member.id}:`, err.message);
  }
});

// =========================================================================
// 3. ОПОВЕЩЕНИЕ О СТРИМЕ ИЗ КАНАЛА-ИСТОЧНИКА (STREAMCORD)
// =========================================================================
client.on("messageCreate", async (message) => {
  if (message.channelId !== STREAM_SOURCE_CHANNEL_ID) return;
  if (message.author.id === client.user.id) return;

  const embed = message.embeds[0];

  // Вытаскиваем название стрима
  const streamTitle = embed?.title || embed?.description || message.content || "";

  // Вытаскиваем ID видео YouTube и формируем корректный URL обложки 16:9 HD
  const videoUrl = embed?.url || "";
  const ytMatch = videoUrl.match(/(?:v=|youtu\.be\/|live\/)([a-zA-Z0-9_-]{11})/);
  const hdYouTubeThumbnail = ytMatch
    ? ["https://i.ytimg.com/vi", ytMatch[1], "maxresdefault.jpg"].join("/")
    : null;

  const streamImage =
    hdYouTubeThumbnail ||
    embed?.image?.url ||
    embed?.thumbnail?.url ||
    message.attachments.first()?.url ||
    null;

  // Проверяем, что ссылка на картинку действительно валидная, чтобы Discord её не отклонил
  let validImageUrl = null;
  if (streamImage) {
    try {
      new URL(streamImage);
      validImageUrl = streamImage;
    } catch {
      validImageUrl = null;
    }
  }

  const mainText = streamTitle
    ? `## @here *Начался стрим*\n${streamTitle}`
    : `## @here *Начался стрим*`;

  const containerComponents = [];

  if (validImageUrl) {
    containerComponents.push({
      type: 12,
      items: [
        {
          media: {
            url: validImageUrl
          }
        }
      ]
    });
  }

  containerComponents.push(
    {
      type: 9,
      components: [
        {
          type: 10,
          content: mainText
        }
      ],
      accessory: {
        type: 2,
        style: 5,
        label: "Смотреть",
        url: "https://www.youtube.com/@skabrezlost/live",
        emoji: {
          id: "1337560025820041342",
          name: "youtube",
          animated: false
        }
      }
    },
    {
      type: 14,
      spacing: 2
    },
    {
      type: 10,
      content: "-# © Пост под протекторатом <:skabr:1579642831423668244> [Филиала Скабрезлости](https://discord.gg/zZA3SAzrP7)"
    }
  );

  const payload = {
    flags: 32768,
    components: [
      {
        id: 1,
        type: 17,
        accent_color: null,
        spoiler: false,
        components: containerComponents
      }
    ]
  };

  try {
    // 1. Отправляем сообщение в новостной канал и сохраняем ответ (в нём есть ID созданного сообщения)
    const sentMessage = await client.rest.post(`/channels/${STREAM_NOTIFY_CHANNEL_ID}/messages`, {
      body: payload
    });

    console.log(`📺 Отправлено оповещение о стриме: "${streamTitle}"`);

    // 2. Публикуем (кросспостим) отправленное сообщение в подписанные каналы
    if (sentMessage?.id) {
      await client.rest.post(
        `/channels/${STREAM_NOTIFY_CHANNEL_ID}/messages/${sentMessage.id}/crosspost`
      );
      console.log(`📢 Оповещение о стриме (${sentMessage.id}) опубликовано для подписчиков`);
    }
  } catch (err) {
    console.error("❌ Ошибка при отправке или публикации оповещения о стриме:", err);
  }
});

// =========================================================================
// 4. КОМАНДА /ANONIM И МОДЕРАЦИЯ (КНОПКИ + ВЫБОР ТЕГОВ)
// =========================================================================
client.on("interactionCreate", async (interaction) => {
  // --- Обработка команды /anonim ---
  if (interaction.isChatInputCommand() && interaction.commandName === "anonim") {
    const attachment = interaction.options.getAttachment("media");
    const text = interaction.options.getString("text") || "";
    const spoiler = interaction.options.getBoolean("spoiler") || false;

    if (!attachment && !text.trim()) {
      return interaction.reply({
        content: "Нужно прикрепить медиафайл или написать текст.",
        ephemeral: true
      });
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      const requestsChannel =
        interaction.guild.channels.cache.get(REQUESTS_CHANNEL_ID) ||
        (await interaction.guild.channels.fetch(REQUESTS_CHANNEL_ID));

      if (!requestsChannel || !requestsChannel.isTextBased()) {
        throw new Error("Канал реквестов не найден");
      }

      // Пересылаем файл в канал реквестов, чтобы получить постоянный attachment URL
      let forwardedMessage = null;
      if (attachment) {
        const fileName =
          spoiler && !attachment.name.startsWith("SPOILER_")
            ? `SPOILER_${attachment.name}`
            : attachment.name;

        forwardedMessage = await requestsChannel.send({
          files: [{ attachment: attachment.url, name: fileName }]
        });
      }

      // Отправляем данные в Make.com (Сценарий 1)
      const response = await fetch(MAKE_NEW_REQUEST_WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_channel_id: interaction.channelId,
          requests_channel_id: REQUESTS_CHANNEL_ID,
          forwarded_message_id: forwardedMessage ? forwardedMessage.id : null,
          media_url: forwardedMessage?.attachments.first()?.url || null,
          text: text,
          spoiler: spoiler
        })
      });

      if (!response.ok) {
        throw new Error(`Make webhook вернул статус ${response.status}`);
      }

      await interaction.editReply({
        content: "✅ Анонимный пост отправлен на проверку модераторам."
      });
    } catch (err) {
      console.error("❌ Ошибка в /anonim:", err);
      await interaction.editReply({
        content: "❌ Не удалось отправить пост. Попробуй позже."
      });
    }
    return;
  }

  // --- Обработка кнопок и выпадающего меню тегов (Сценарий 2 в Make) ---
  if (interaction.isButton() || interaction.isStringSelectMenu()) {
    if (!interaction.customId.startsWith("anon_")) return;

    await interaction.deferUpdate();

    try {
      await fetch(MAKE_MOD_ACTION_WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          custom_id: interaction.customId,
          values: interaction.isStringSelectMenu() ? interaction.values : [],
          message_id: interaction.message.id,
          channel_id: interaction.channelId,
          moderator_id: interaction.user.id
        })
      });
    } catch (err) {
      console.error("❌ Ошибка отправки действия модератора в Make:", err);
    }
  }
});

client.login(BOT_TOKEN);
