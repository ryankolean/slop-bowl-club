-- M2 schema (spec, "D1 schema (sketch)"). Additive only, applied to DB before the Worker deploys.

-- Published bowls. Every column but id, the rating stats and created_at is derived on the server
-- from the canonical code. score is the Bayesian average, kept current on every rating write.
-- allergens is a bitmask: the "free of" filter is (allergens & mask) = 0. created_at is unix seconds.
CREATE TABLE bowls (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  protein_family TEXT NOT NULL,
  diet TEXT NOT NULL,
  allergens INTEGER NOT NULL,
  kcal INTEGER NOT NULL,
  protein_g INTEGER NOT NULL,
  carbs_g INTEGER NOT NULL,
  fat_g INTEGER NOT NULL,
  rating_sum INTEGER NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  score REAL NOT NULL DEFAULT 3.5,
  created_at INTEGER NOT NULL
);

-- One rating per browser per bowl. voter_hash is an HMAC of the anonymous id, never the id itself.
CREATE TABLE ratings (
  bowl_id TEXT NOT NULL REFERENCES bowls(id),
  voter_hash TEXT NOT NULL,
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (bowl_id, voter_hash)
);

-- Per-bowl, per-day rating deltas for the weekly ranking. day is YYYY-MM-DD.
CREATE TABLE rating_daily (
  bowl_id TEXT NOT NULL REFERENCES bowls(id),
  day TEXT NOT NULL,
  sum INTEGER NOT NULL DEFAULT 0,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (bowl_id, day)
);

-- Keyset pagination orders (score, id), (created_at, id) and (protein_g, id), plus the leaderboard.
CREATE INDEX bowls_score ON bowls(score DESC, id);
CREATE INDEX bowls_new ON bowls(created_at DESC, id);
CREATE INDEX bowls_protein ON bowls(protein_g DESC, id);
CREATE INDEX bowls_family_score ON bowls(protein_family, score DESC, id);
CREATE INDEX rating_daily_day ON rating_daily(day);
