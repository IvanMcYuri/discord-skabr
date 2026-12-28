import { Client, GatewayIntentBits, Partials } from "discord.js";

const BOT_TOKEN = process.env.BOT_TOKEN;

// Канал для приветствий и сообщений о выходе
const WELCOME_CHANNEL_ID = process.env.WELCOME_CHANNEL_ID || "1534327950596505612";
const LEAVE_CHANNEL_ID = process.env.LEAVE_CHANNEL_ID || WELCOME_CHANNEL_ID;

// Каналы для отслеживания и отправки оповещений о стриме
const STREAM_SOURCE_CHANNEL_ID = "1586004732516901054";
const STREAM_NOTIFY_CHANNEL_ID = "1579646529667469312";

// Ссылка на стартовое сообщение
const START_MESSAGE_URL = "https://discord.com/channels/1534327948067344548/1534327950596505611/1534377256217215088";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers, // Для входа, выхода и подсчёта участников
    GatewayIntentBits.GuildMessages // Для отслеживания сообщений в канале стримов
  ],
  partials: [Partials.GuildMember] // Чтобы выход срабатывал даже для тех, кто не в кэше
});

client.once("ready", async () => {
  console.log(`✅ Бот discord-skabr запущен как ${client.user.tag}`);
  for (const guild of client.guilds.cache.values()) {
    try {
      await guild.members.fetch();
    } catch (err) {
      console.error(`⚠️ Ошибка кэширования участников для ${guild.name}:`, err.message);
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
// 3. ОПОВЕЩЕНИЕ О СТРИМЕ ИЗ КАНАЛА-ИСТОЧНИКА
// =========================================================================
client.on("messageCreate", async (message) => {
  // Проверяем нужный канал и исключаем сообщения самого этого бота
  if (message.channelId !== STREAM_SOURCE_CHANNEL_ID) return;
  if (message.author.id === client.user.id) return;

  const payload = {
    flags: 32768,
    components: [
      {
        id: 1,
        type: 17,
        accent_color: null,
        spoiler: false,
        components: [
          {
            type: 9,
            components: [
              {
                type: 10,
                content: "## @here *Начался стрим*"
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
        ]
      }
    ]
  };

  try {
    const apiBase = "https://discord.com";
    const response = await fetch(`${apiBase}${STREAM_NOTIFY_CHANNEL_ID}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bot ${BOT_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText}`);
    }

    console.log(`📺 Отправлено оповещение о стриме в канал ${STREAM_NOTIFY_CHANNEL_ID}`);
  } catch (err) {
    console.error("❌ Ошибка при отправке оповещения о стриме:", err.message, err.cause || "");
  }
});

client.login(BOT_TOKEN);
