import { Client, GatewayIntentBits } from "discord.js";

const BOT_TOKEN = process.env.BOT_TOKEN;

// ID канала, куда бот будет писать приветствие при входе нового участника
// (Сейчас указан канал из вашей ссылки — замените, если нужно писать в другой)
const WELCOME_CHANNEL_ID = process.env.WELCOME_CHANNEL_ID || "1534327950596505612";

// Ссылка на сообщение, с которого нужно начать
const START_MESSAGE_URL = "https://discord.com/channels/1534327948067344548/1534327950596505611/1534377256217215088";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers // Обязательно для отслеживания входа новых участников
  ]
});

client.once("ready", () => {
  console.log(`✅ Бот discord-skabr запущен как ${client.user.tag}`);
});

client.on("guildMemberAdd", async (member) => {
  if (member.user.bot) return;

  try {
    const channel =
      member.guild.channels.cache.get(WELCOME_CHANNEL_ID) ||
      (await member.guild.channels.fetch(WELCOME_CHANNEL_ID));

    if (!channel || !channel.isTextBased()) {
      console.error(`❌ Канал ${WELCOME_CHANNEL_ID} не найден или не является текстовым`);
      return;
    }

    await channel.send({
      content: `Пивет-пивет <@${member.id}>.\nНачни с канала ${START_MESSAGE_URL}, поробно его прочитав`
    });

    console.log(`👋 Поприветствовали ${member.user.tag} (${member.id})`);
  } catch (err) {
    console.error(`❌ Ошибка при отправке приветствия для ${member.user.tag}:`, err.message);
  }
});

client.login(BOT_TOKEN);


import { Client, GatewayIntentBits, Partials } from "discord.js";

const BOT_TOKEN = process.env.BOT_TOKEN;

// Канал для приветствий и сообщений о выходе (по умолчанию — канал из вашей ссылки)
const WELCOME_CHANNEL_ID = process.env.WELCOME_CHANNEL_ID || "1534327950596505611";
const LEAVE_CHANNEL_ID = process.env.LEAVE_CHANNEL_ID || WELCOME_CHANNEL_ID;

// Ссылка на стартовое сообщение
const START_MESSAGE_URL = "https://discord.com";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers // Обязательно для входа, выхода и подсчета участников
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
      content: `Пивет-пивет <@${member.id}>.\nНачни с канала ${START_MESSAGE_URL}, поробно его прочитав`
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
    // Обновляем список участников, чтобы получить точное текущее число
    await member.guild.members.fetch();
  } catch (err) {
    console.error("Ошибка fetch участников:", err.message);
  }

  // Считаем общее число живых участников на сервере (без учета ботов)
  // Если нужно считать вообще всех вместе с ботами — замените на: const totalMembers = member.guild.memberCount;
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
      content: `<@${member.id}> вышел. Ну и пашол нахуй, нас все еще - ${totalMembers}`
    });

    console.log(`🚪 Участник ${member.user?.tag} (${member.id}) вышел. Осталось: ${totalMembers}`);
  } catch (err) {
    console.error(`❌ Ошибка при отправке сообщения о выходе ${member.id}:`, err.message);
  }
});

client.login(BOT_TOKEN);
