// GET /api/feed : public state for the Feed page and the stream alert. No amounts or messages.
import { json } from '../_lib/shop.js';
import { FEED, readFeed } from '../_lib/feeding.js';

export async function onRequestGet({ env }) {
  const s = await readFeed(env);
  return json({
    portionsPerDay: FEED.portionsPerDay, minTip: FEED.minTipCents / 100,
    kofiUrl: env.KOFI_TOKEN ? FEED.kofiUrl : '', // no button until tips can be recorded
    channelId: FEED.youtubeChannelId,
    paused: s.paused, live: s.live, fedToday: s.fedToday, next: s.next,
    queue: s.queue.map((t) => ({ seq: t.seq, name: t.name, source: t.source, when: t.when })),
    recent: s.recent.map((f) => ({ id: f.day + '-' + f.slot, name: f.name, source: f.source, fedAt: f.fed_at, tipSeq: f.tip_seq }))
  });
}
