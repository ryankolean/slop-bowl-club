-- Contract C11 image store on D1 (the zero-cost default). Production keeps it in its own database
-- for a separate 500 MB; preview shares one database with migrations/. Previews are JPEG, so the
-- spec's png column is jpg.
CREATE TABLE images (
  key TEXT PRIMARY KEY,
  jpg BLOB NOT NULL,
  bytes INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
