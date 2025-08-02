require('dotenv').config();
const { Telegraf, Markup } = require('telegraf');
const fs = require('fs');

const bot = new Telegraf(process.env.BOT_TOKEN);

const DATA_FILE = './data.json';
let events = {}; // { id: { title, participants: [] } }

function loadData() {
  if (fs.existsSync(DATA_FILE)) {
    const raw = fs.readFileSync(DATA_FILE);
    events = JSON.parse(raw);
  }
}

function saveData() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(events, null, 2));
}

// Startup
loadData();

// Generate unique ID for each event
function generateId() {
  return `evt_${Math.random().toString(36).substr(2, 6)}`;
}

bot.start((ctx) => {
  ctx.reply('🎉 Use /newevent [title] to start a Magic: The Gathering event.');
});

bot.command('newevent', (ctx) => {
  const title = ctx.message.text.split(' ').slice(1).join(' ');
  if (!title) return ctx.reply('❗ Usage:\n/newevent Draft Night at 6PM');

  const id = generateId();
  events[id] = { title, participants: [] };
  saveData();

  ctx.reply(
    `📅 *New Event Created:*\n${title}`,
    {
      parse_mode: 'Markdown',
      ...Markup.inlineKeyboard([
        [Markup.button.callback('✅ Join', `join_${id}`)],
        [Markup.button.callback('❌ Leave', `leave_${id}`)],
      ])
    }
  );
});

bot.command('events', (ctx) => {
  const keys = Object.keys(events);
  if (keys.length === 0) return ctx.reply('❗ No active events.');

  for (const id of keys) {
    const event = events[id];
    ctx.replyWithMarkdown(
      `📅 *${event.title}*\n👥 Participants:\n${event.participants.join('\n') || 'Nobody yet'}`,
      Markup.inlineKeyboard([
        [Markup.button.callback('✅ Join', `join_${id}`)],
        [Markup.button.callback('❌ Leave', `leave_${id}`)],
      ])
    );
  }
});

bot.command('reset', (ctx) => {
  events = {};
  saveData();
  ctx.reply('♻️ All events cleared.');
});

bot.on('callback_query', (ctx) => {
  const data = ctx.callbackQuery.data;
  const [action, id] = data.split('_');
  const user = ctx.from.first_name;

  if (!events[id]) return ctx.answerCbQuery('❌ Event not found.');

  const event = events[id];

  if (action === 'join') {
    if (!event.participants.includes(user)) {
      event.participants.push(user);
      ctx.answerCbQuery(`${user} joined!`);
    } else {
      ctx.answerCbQuery('Already joined.');
    }
  }

  if (action === 'leave') {
    if (event.participants.includes(user)) {
      event.participants = event.participants.filter(u => u !== user);
      ctx.answerCbQuery(`${user} left.`);
    } else {
      ctx.answerCbQuery('Not in list.');
    }
  }

  saveData();

  ctx.editMessageText(
    `📅 *${event.title}*\n👥 Participants:\n${event.participants.join('\n') || 'Nobody yet'}`,
    {
      parse_mode: 'Markdown',
      ...Markup.inlineKeyboard([
        [Markup.button.callback('✅ Join', `join_${id}`)],
        [Markup.button.callback('❌ Leave', `leave_${id}`)],
      ])
    }
  );
});

bot.launch();
