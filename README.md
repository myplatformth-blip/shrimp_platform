# Your Buddy: shrimp shop platform

Local shop for home-bred Blue Dream shrimp in Burbank, CA: reserve online, pick up or get local delivery.
Runs free on Cloudflare Pages with a D1 (SQLite) database.

## Folders

| Path | What it holds |
| --- | --- |
| `web/` | Public site: shop (`/`), feedback form (`/feedback/`), admin (`/admin/`) |
| `functions/` | Server code (Cloudflare Pages Functions) under `/api` |
| `functions/_lib/shop.js` | Time slots, delivery fee, max packs per order |
| `db/` | Database schema and starting products |
| `photos/` | Original photos and videos of the tank |
| `clients/` | Customer notes (kept out of git) |

## How it works

- The shop reads live products and stock from `/api/shop` and saves reservations through `/api/orders`, which takes the packs out of stock.
- `/gift/` sells the Lucky Shrimp gift card, a product with the ID `gift`. In admin → Stock, press "Add the gift card" and Save. The card and its page show only while it is Visible and has stock.
- `/admin/` lists orders, changes status, edits stock and prices, and opens Messages with ready-to-send texts (confirmation with the pickup address, "ready", feedback link).
- Cancelling an order or marking a no-show puts its packs back in stock.
- After pickup, "Text feedback link" sends the customer to `/feedback/?t=…` for a 1–5 star rating and an "all shrimp alive?" check. Results show in the Feedback tab.
- `/admin` and `/api/admin` are protected by Cloudflare Access; the API also verifies the Access token itself.

## One-time setup on Cloudflare

1. **Database:** Dashboard → Storage & Databases → D1 → Create, name it `shrimp_shop`. Open its Console and run the contents of `db/schema.sql`, then `db/seed.sql`.
2. Put the new database ID into `wrangler.toml` (`database_id`), commit and push.
3. **Site:** Workers & Pages → Create → Pages → Connect to Git → `shrimp_platform`. Framework: None, build command: empty, output directory: `web`.
4. **Admin login:** Zero Trust → Access → Applications → Add → Self-hosted. Domains: `yourbuddyshrimp.com` and `shrimp-platform.pages.dev`, each with paths `admin` and `api/admin`. Policy: Allow, emails = your email. Copy the Application Audience (AUD) tag.
5. **Variables:** Pages project → Settings → Variables and Secrets, add as Secrets:
   - `ADMIN_EMAILS` = your email (comma-separate several)
   - `ACCESS_TEAM_DOMAIN` = e.g. `yourteam.cloudflareaccess.com` (Zero Trust → Settings)
   - `ACCESS_AUD` = the AUD tag from step 4
   - `PICKUP_ADDRESS` = the full pickup address (only shown in admin texts, never on the public site)
6. Redeploy (push any commit or press Retry deployment).

## Telegram alerts

Every new order is posted to the admins' Telegram group (item, total, pickup or delivery, time, name, phone,
a sold-out warning and a link to /admin). Ratings of 3 stars or less, or "lost some shrimp", are posted too.

1. In Telegram, open @BotFather, send `/newbot`, pick a name, copy the token.
2. Create a group with both admins and add the bot to it. Send any message in the group (e.g. `hi`).
3. Open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser and copy `"chat":{"id":-100…}`.
4. Pages project → Settings → Variables and Secrets, add as Secrets: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`. Redeploy.

To check the setup, open `/api/admin/telegram-test` while signed in to admin: it sends a test message and shows Telegram's answer.

Until both secrets are set, alerts are simply skipped. A Telegram outage never blocks an order.

## Run it locally

```sh
npm i -g wrangler
wrangler d1 execute shrimp_shop --local --file=db/schema.sql
wrangler d1 execute shrimp_shop --local --file=db/seed.sql
wrangler pages dev --binding DEV_ADMIN=1 --binding PICKUP_ADDRESS="your address"
# shop: http://localhost:8788   admin: http://localhost:8788/admin/
```

`DEV_ADMIN=1` skips the admin login and must never be set on the live site.
Opening `web/index.html` straight from disk shows the shop in demo mode (from `web/config.js`); nothing is saved.

## Search engines

- `web/robots.txt` and `web/sitemap.xml` tell Google and Bing what to index. Add each new public page to the sitemap.
- `web/404.html` is needed: without it, Cloudflare Pages answers every unknown address with the home page.
- The site's address is `https://yourbuddyshrimp.com`. It is written in `web/index.html`, `web/care/index.html`, `web/robots.txt`, `web/sitemap.xml` and `functions/_middleware.js`.
- `functions/_middleware.js` redirects `shrimp-platform.pages.dev` and `www` there. `/api/` still answers on the old address.
- The pickup address must stay out of all public pages, including the structured data in `web/index.html`.

## Photos

The home page shows one large photo, `web/assets/group.jpg`, behind the headline.
Files are in `web/assets/`; keep photos about 1280 px wide or larger. Originals are in `photos/`.
Pack photos are matched to pack IDs in `PACK_PHOTOS` in `web/app.js`.

## Payments

Customers pay with Zelle at pickup or delivery. Card payment is switched off: the server refuses it.
To switch it on, add the `card` option to `pays` in both `functions/_lib/shop.js` and `web/config.js`, then create a Stripe Payment Link per pack, then paste it into the pack's "Stripe link" in the admin Stock tab.
"Pay now by card" only appears for packs that have a link.

## Feed the shrimp (tips)

`/feed/` lets viewers tip through Ko-fi to claim one of the day's food portions. A tip never adds food. Settings and limits are in `functions/_lib/feeding.js`.
You drop the food by hand, then press "I dropped the food" in the admin Feeding tab. Tests: `node --test`.

YouTube, Twitch and TikTok tips are added by hand in the Feeding tab. They share the same queue and daily limit.

To finish switching it on after a deploy:

1. In Ko-fi, open Webhooks. Set the address to `https://<your site>/api/kofi` and copy the verification token.
2. In Cloudflare Pages > Settings > Variables and Secrets, add the token as the secret `KOFI_TOKEN`, then retry the deployment. The tip button stays hidden until this is set.
3. Send a test from Ko-fi's webhook page, check it in the admin Feeding tab, then remove it there.
4. In OBS, add `https://<your site>/feed/overlay/` as a Browser source, 1920 x 1080. Add `?for=twitch`, `?for=youtube` or `?for=tiktok` for one platform's own alerts.
5. Tick "Stream is on" while you are live.
6. When tips work, remove the `noindex` line from `web/feed/index.html` and add `/feed/` to the sitemap.

The database tables are created by themselves on first use.

## Status

- [x] Shop site with order flow
- [x] Shop name, pickup area, contact and tank info (exact address is texted, not shown on the site)
- [x] Orders saved in D1, live stock, admin page, customer feedback
- [ ] Cloudflare setup (steps above)
- [ ] Card payments (off for now, see Payments)
