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
- `/admin/` lists orders, changes status, edits stock and prices, and opens Messages with ready-to-send texts (confirmation with the pickup address, "ready", feedback link).
- Cancelling an order or marking a no-show puts its packs back in stock.
- After pickup, "Text feedback link" sends the customer to `/feedback/?t=…` for a 1–5 star rating and an "all shrimp alive?" check. Results show in the Feedback tab.
- `/admin` and `/api/admin` are protected by Cloudflare Access; the API also verifies the Access token itself.

## One-time setup on Cloudflare

1. **Database:** Dashboard → Storage & Databases → D1 → Create, name it `shrimp_shop`. Open its Console and run the contents of `db/schema.sql`, then `db/seed.sql`.
2. Put the new database ID into `wrangler.toml` (`database_id`), commit and push.
3. **Site:** Workers & Pages → Create → Pages → Connect to Git → `shrimp_platform`. Framework: None, build command: empty, output directory: `web`.
4. **Admin login:** Zero Trust → Access → Applications → Add → Self-hosted. Domain: your `*.pages.dev` site, paths `admin` and `api/admin`. Policy: Allow, emails = your email. Copy the Application Audience (AUD) tag.
5. **Variables:** Pages project → Settings → Variables and Secrets, add as Secrets:
   - `ADMIN_EMAILS` = your email (comma-separate several)
   - `ACCESS_TEAM_DOMAIN` = e.g. `yourteam.cloudflareaccess.com` (Zero Trust → Settings)
   - `ACCESS_AUD` = the AUD tag from step 4
   - `PICKUP_ADDRESS` = the full pickup address (only shown in admin texts, never on the public site)
6. Redeploy (push any commit or press Retry deployment).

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
- When you move to your own domain, replace `https://shrimp-platform.pages.dev` in `web/index.html`, `web/care/index.html`, `web/robots.txt` and `web/sitemap.xml`.
- The pickup address must stay out of all public pages, including the structured data in `web/index.html`.

## Photos and video

The home page carousel is the list in `web/index.html` under `id="carousel"`; add a slide by copying an `<li>`.
Files are in `web/assets/`. Keep photos about 1280 px wide and videos short, silent and under 3 MB.
Pack photos are matched to pack IDs in `PACK_PHOTOS` in `web/app.js`.

## Payments

Customers pay with Zelle at pickup or delivery. Card payment is switched off: the server refuses it.
To switch it on, add the `card` option to `pays` in both `functions/_lib/shop.js` and `web/config.js`, then create a Stripe Payment Link per pack, then paste it into the pack's "Stripe link" in the admin Stock tab.
"Pay now by card" only appears for packs that have a link.

## Status

- [x] Shop site with order flow
- [x] Shop name, pickup area, contact and tank info (exact address is texted, not shown on the site)
- [x] Orders saved in D1, live stock, admin page, customer feedback
- [ ] Cloudflare setup (steps above)
- [ ] Card payments (off for now, see Payments)
