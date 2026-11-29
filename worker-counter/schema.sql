CREATE TABLE IF NOT EXISTS views (
  path TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0
);

-- Migrasi alamat review yang diganti (idempoten: aman dijalankan berulang)
INSERT INTO views (path, n)
  SELECT '/review/kartu-kredit-bca-singapore-airlines-krisflyer-visa-signature/', n FROM views
  WHERE path = '/review/kartu-kredit-bca-krisflyer-visa-signature/'
  ON CONFLICT(path) DO UPDATE SET n = n + excluded.n;
DELETE FROM views WHERE path = '/review/kartu-kredit-bca-krisflyer-visa-signature/';
