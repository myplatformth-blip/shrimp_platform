-- Your Buddy shrimp shop: Cloudflare D1 schema.
-- Apply with: npx wrangler d1 execute shrimp_shop --remote --file=db/schema.sql

CREATE TABLE IF NOT EXISTS products (
  id          TEXT PRIMARY KEY,
  tag         TEXT NOT NULL DEFAULT '',
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price       INTEGER NOT NULL,            -- whole US dollars
  stock       INTEGER NOT NULL DEFAULT 0,  -- packs available
  sort        INTEGER NOT NULL DEFAULT 0,
  active      INTEGER NOT NULL DEFAULT 1,  -- 0 hides it from the shop
  payment_link TEXT NOT NULL DEFAULT ''    -- Stripe Payment Link, optional
);

CREATE TABLE IF NOT EXISTS orders (
  id            TEXT PRIMARY KEY,          -- e.g. YB-7K2QX
  created_at    TEXT NOT NULL,
  product_id    TEXT NOT NULL,
  product_name  TEXT NOT NULL,
  qty           INTEGER NOT NULL,
  method        TEXT NOT NULL,             -- pickup | delivery
  slot          TEXT NOT NULL,
  slot_label    TEXT NOT NULL,
  pay           TEXT NOT NULL,             -- later | card
  total         INTEGER NOT NULL,
  name          TEXT NOT NULL,
  phone         TEXT NOT NULL,
  address       TEXT NOT NULL DEFAULT '',  -- delivery only
  status        TEXT NOT NULL DEFAULT 'new', -- new | confirmed | ready | picked_up | no_show | cancelled
  notes         TEXT NOT NULL DEFAULT '',
  feedback_token TEXT NOT NULL UNIQUE
);
CREATE INDEX IF NOT EXISTS orders_status ON orders (status, created_at);

CREATE TABLE IF NOT EXISTS feedback (
  order_id    TEXT PRIMARY KEY REFERENCES orders (id),
  rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  all_alive   INTEGER,                     -- 1 yes, 0 no, NULL not answered
  comment     TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL
);
