// Sends a message to the admins' Telegram group. Does nothing until both secrets are set:
//   TELEGRAM_BOT_TOKEN  from @BotFather, e.g. 123456:ABC-...
//   TELEGRAM_CHAT_ID    the group's id, e.g. -1001234567890
// A failed or slow Telegram call never blocks or breaks the customer's order.
export function notifyAdmins(context, text) {
  const { env } = context;
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  const send = fetch('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN.trim() + '/sendMessage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID.trim(), text, disable_web_page_preview: true })
  })
    .then(async (res) => {
      if (!res.ok) console.error('Telegram error', res.status, await res.text());
    })
    .catch((err) => console.error('Telegram failed', err));
  if (typeof context.waitUntil === 'function') context.waitUntil(send);
  return send;
}

export function adminUrl(request, path = '/admin/') {
  return new URL(path, request.url).toString();
}
