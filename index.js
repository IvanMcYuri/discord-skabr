import { Client, GatewayIntentBits } from "discord.js";

const BOT_TOKEN = process.env.BOT_TOKEN;

// ID канала, куда бот будет писать приветствие при входе нового участника
// (Сейчас указан канал из вашей ссылки — замените, если нужно писать в другой)
const WELCOME_CHANNEL_ID = process.env.WELCOME_CHANNEL_ID || "1534327950596505611";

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
