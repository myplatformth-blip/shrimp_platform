# Your Buddy: shrimp shop platform

Local shop for home-bred Blue Dream shrimp in Burbank, CA: reserve online, pick up or get local delivery.

## Folders

| Folder | What it holds |
| --- | --- |
| `web/` | The public website (plain HTML, CSS and JS, no build step) |
| `photos/` | Original photos and videos of the tank |
| `clients/` | Customer notes (kept out of git, see `.gitignore`) |

## Run it locally

```sh
cd web
python3 -m http.server 8000
# open http://localhost:8000
```

## Change products, prices, stock and time slots

Edit `web/config.js`. Set `stock: 0` to show a pack as sold out.

## Status

- [x] Static site with order flow (demo mode: reservations are not saved yet)
- [x] Shop name, pickup area, contact and tank info filled in (exact address is texted to buyers, not shown on the site)
- [ ] Host on Cloudflare Pages (free)
- [ ] Save orders: Cloudflare Pages Function + D1 database, set `orderEndpoint` in `config.js`
- [ ] Card payments: Stripe Payment Links, paste each link into `paymentLink` in `config.js`
- [ ] Admin page for stock, orders and customer follow-up
