const TelegramBot = require("node-telegram-bot-api");

// ==== YOUR TOKEN & ADMIN CHAT ID ====
const BOT_TOKEN = "8283144990:AAHkT_VlQjKV2ijErjjVltbYBZiuWs4SkTg";
const ADMIN_ID = "7154670070";

const bot = new TelegramBot(BOT_TOKEN, { polling: true });

// ==== PRICE LIST ====
const ITEMS = {
  A1: { name: "pent (1amp)", price: 950 },
  B2: { name: "prometh (1amp)", price: 100 },
  C3: { name: "syringe (1)", price: 50 },
  D4: { name: "Needle (1)", price: 30 },
  E5: { name: "Methylated Spirit (100mls)", price: 600 },
  F6: { name: "cotton wool (1)", price: 100 },
  G7: { name: "Methylated Spirit (200mls)", price: 800 }
};

// Temporary user session storage
let sessions = {};

function startOrder(chatId) {
  sessions[chatId] = {
    cart: [],
    step: "selecting"
  };

  showItemButtons(chatId);
}

function showItemButtons(chatId) {
  const keyboard = {
    inline_keyboard: Object.keys(ITEMS).map(code => ([
      { text: `${ITEMS[code].name} - ₦${ITEMS[code].price}`, callback_data: "add_" + code }
    ])).concat([[{ text: "🛒 Finish & Checkout", callback_data: "checkout" }]])
  };

  bot.sendMessage(chatId, "Select an item to add to cart:", {
    reply_markup: keyboard
  });
}

bot.onText(/\/start/, msg => {
  bot.sendMessage(msg.chat.id, "Welcome! Click below to begin ordering:", {
    reply_markup: { keyboard: [[{ text: "🛍 Start Order" }]], resize_keyboard: true }
  });
});

bot.on("message", msg => {
  if (msg.text === "🛍 Start Order") {
    startOrder(msg.chat.id);
  }
});

bot.on("callback_query", query => {
  const chatId = query.message.chat.id;
  const data = query.data;

  // Add item to cart
  if (data.startsWith("add_")) {
    const code = data.split("_")[1];
    const item = ITEMS[code];

    sessions[chatId].cart.push({ code, name: item.name, price: item.price });

    bot.answerCallbackQuery(query.id, { text: `${item.name} added to cart!` });
    showItemButtons(chatId);
  }

  // Checkout
  if (data === "checkout") {
    if (sessions[chatId].cart.length === 0) {
      bot.answerCallbackQuery(query.id, { text: "Cart is empty!" });
      return;
    }

    sessions[chatId].step = "name";

    bot.sendMessage(chatId, "Enter your *full name*:", { parse_mode: "Markdown" });
  }
});

bot.on("message", msg => {
  const chatId = msg.chat.id;

  if (!sessions[chatId]) return;

  // STEP 1: NAME
  if (sessions[chatId].step === "name" && msg.text !== "🛍 Start Order") {
    sessions[chatId].name = msg.text;
    sessions[chatId].step = "phone";
    bot.sendMessage(chatId, "Enter your *phone number*:", { parse_mode: "Markdown" });
    return;
  }

  // STEP 2: PHONE
  if (sessions[chatId].step === "phone") {
    sessions[chatId].phone = msg.text;
    sessions[chatId].step = "done";

    // Build order summary
    let total = 0;
    let summary = "🛒 *NEW ORDER*\n\nItems:\n";

    sessions[chatId].cart.forEach((item, i) => {
      total += item.price;
      summary += `${i + 1}. ${item.name} — ₦${item.price}\n`;
    });

    summary += `\nTotal: *₦${total}*`;
    summary += `\n\n👤 Name: *${sessions[chatId].name}*`;
    summary += `\n📞 Phone: *${sessions[chatId].phone}*`;
    summary += `\n🆔 Telegram: @${msg.chat.username || "No username"}`;

    // Send to ADMIN
    bot.sendMessage(ADMIN_ID, summary, { parse_mode: "Markdown" });

    // Confirm to customer
    bot.sendMessage(chatId, "✅ Your order has been received!\nWe will contact you shortly.");

    delete sessions[chatId];
  }
});
