// GET /api/admin/telegram-test : sends a test message and shows Telegram's answer.
// Open it in the browser while signed in to admin to check the bot setup.
import { json } from '../../_lib/shop.js';

export async function onRequestGet({ env }) {
  const token = (env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (env.TELEGRAM_CHAT_ID || '').trim();
  if (!token || !chatId) {
    return json({ ok: false, problem: 'Missing secret(s)', hasToken: !!token, hasChatId: !!chatId,
      fix: 'Add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID as Production secrets, then redeploy.' });
  }
  const res = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: '✅ Your Buddy test: order alerts are working.' })
  });
  const data = await res.json().catch(() => ({}));
  const hints = {
    401: 'Bot token is wrong. Copy it again from @BotFather.',
    400: 'Chat id is wrong, or the bot is not in the group. Group ids start with -100 for supergroups.',
    403: 'The bot was removed from the group or cannot post there. Add it back.'
  };
  return json({ ok: !!data.ok, telegramStatus: res.status, telegramSays: data.description || null,
    chatIdUsed: chatId, hint: data.ok ? 'Check the group for the test message.' : hints[res.status] || null });
}
