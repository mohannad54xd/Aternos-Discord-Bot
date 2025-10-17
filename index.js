const { Client, GatewayIntentBits, EmbedBuilder, PermissionsBitField } = require("discord.js");
const fetch = require("node-fetch");
const dotenv = require("dotenv");
dotenv.config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const SERVER_IP = process.env.SERVER_IP;
const CHANNEL_ID = process.env.CHANNEL_ID;
let customStatus = null; // manual override (null = auto mode)
let statusMessage; // saved message reference

// --- Fetch server status from mcsrvstat.us ---
async function getServerStatus() {
  try {
    const res = await fetch(`https://api.mcsrvstat.us/2/${SERVER_IP}`);
    const data = await res.json();
    return data;
  } catch (e) {
    console.error("Error fetching server status:", e);
    return null;
  }
}

// --- Build the embed ---
function createEmbed(status) {
  const online = customStatus !== null ? customStatus : status.online;
  return new EmbedBuilder()
    .setTitle("🌍 Aternos Server Status")
    .setDescription(online ? "@everyone Server is now **ONLINE!** ✅" : "❌ Server is currently **OFFLINE**")
    .addFields(
      { name: "Server IP", value: SERVER_IP, inline: true },
      { name: "Online", value: online ? "✅ Yes" : "❌ No", inline: true },
      { name: "Players", value: online && status.players ? `${status.players.online}/${status.players.max}` : "0", inline: true }
    )
    .setColor(online ? 0x00ff00 : 0xff0000)
    .setFooter({ text: "Made by Mohannad 🚀" })
    .setTimestamp();
}

// --- Update the message periodically ---
async function updateStatus() {
  const status = await getServerStatus();
  if (!status || !statusMessage) return;

  const embed = createEmbed(status);
  await statusMessage.edit({ content: "@everyone", embeds: [embed] });
  client.user.setActivity(status.online ? "Server Online" : "Server Offline", { type: 3 });
}

// --- On bot ready ---
client.once("ready", async () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
  const channel = await client.channels.fetch(CHANNEL_ID);

  // Recreate message if deleted
  const messages = await channel.messages.fetch({ limit: 10 });
  statusMessage = messages.find(msg => msg.author.id === client.user.id);

  if (!statusMessage) {
    statusMessage = await channel.send("Checking server status...");
  }

  updateStatus();
  setInterval(updateStatus, 60_000); // every 60 sec
});

// --- Manual status change command ---
client.on("messageCreate", async (msg) => {
  if (!msg.content.startsWith("!status") || msg.author.bot) return;

  // Check if user has a high role (Manage Server or Administrator)
  if (!msg.member.permissions.has(PermissionsBitField.Flags.ManageGuild) &&
      !msg.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
    return msg.reply("❌ You don’t have permission to use this command.");
  }

  const args = msg.content.split(" ");
  if (args.length < 2) return msg.reply("Usage: `!status online` or `!status offline` or `!status auto`");

  const mode = args[1].toLowerCase();
  if (mode === "online") customStatus = true;
  else if (mode === "offline") customStatus = false;
  else if (mode === "auto") customStatus = null;
  else return msg.reply("❌ Invalid option. Use `online`, `offline`, or `auto`.");

  msg.reply(`✅ Manual status set to **${mode.toUpperCase()}**.`);
  updateStatus();
});

client.login(process.env.DISCORD_TOKEN);
