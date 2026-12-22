-- Starting products. Safe to re-run: it only adds packs that don't exist yet.
INSERT OR IGNORE INTO products (id, tag, name, description, price, stock, sort) VALUES
  ('p10',    'Most popular',   '10 Blue Dream shrimp',    'Mixed sizes, hand-picked for deep blue. A great start for a new colony.', 35, 5, 1),
  ('p20',    'Best value',     '20 Blue Dream shrimp',    'Double pack for faster colony growth or a bigger tank.',                    65, 3, 2),
  ('bundle', 'Starter bundle', '10 shrimp + live plants', '10 shrimp plus a cup of the stem plants and moss they were raised on.',     45, 4, 3);
