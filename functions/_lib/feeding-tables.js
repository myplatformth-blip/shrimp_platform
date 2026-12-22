// Tables for tips and feedings. They are created on first use, so there is no database step to run.
// Days are Los Angeles dates. message_id is unique because Ko-fi can repeat a notice.
// The (day, slot) key makes a repeated portion number impossible.
export const FEEDING_TABLES = [
  `CREATE TABLE IF NOT EXISTS tips (
     seq         INTEGER PRIMARY KEY AUTOINCREMENT,
     message_id  TEXT NOT NULL UNIQUE,
     created_at  TEXT NOT NULL,
     source      TEXT NOT NULL DEFAULT 'kofi',
     name        TEXT NOT NULL,
     message     TEXT NOT NULL DEFAULT '',
     cents       INTEGER NOT NULL,
     currency    TEXT NOT NULL,
     status      TEXT NOT NULL DEFAULT 'queued'
   )`,
  `CREATE INDEX IF NOT EXISTS tips_status ON tips (status, seq)`,
  `CREATE TABLE IF NOT EXISTS feedings (
     day      TEXT NOT NULL,
     slot     INTEGER NOT NULL,
     tip_seq  INTEGER UNIQUE REFERENCES tips (seq),
     fed_at   TEXT NOT NULL,
     PRIMARY KEY (day, slot)
   )`,
  `CREATE TABLE IF NOT EXISTS feed_settings (
     key   TEXT PRIMARY KEY,
     value TEXT NOT NULL
   )`
];
