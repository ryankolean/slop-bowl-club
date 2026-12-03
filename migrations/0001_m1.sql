-- Contract C11, M1 schema (spec, "D1 schema (sketch)"). Additive only: later migrations add
-- tables, nullable columns and indexes, never drop or rename.

-- Daily product event counts, by name only: no per-user data.
CREATE TABLE events (
  day TEXT NOT NULL,
  name TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, name)
);

-- Hourly write limits. key is HMAC(ip or IPv6 /64) + ':' + action; hour is the unix hour.
-- The daily cron deletes rows older than 48 h.
CREATE TABLE limits (
  key TEXT NOT NULL,
  hour INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (key, hour)
);

-- Free-tier caps. images_count and images_bytes are running totals copied forward each day.
CREATE TABLE quota (
  day TEXT PRIMARY KEY,
  rows_written INTEGER NOT NULL DEFAULT 0,
  images_count INTEGER NOT NULL DEFAULT 0,
  images_bytes INTEGER NOT NULL DEFAULT 0
);
