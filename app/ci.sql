CREATE TABLE IF NOT EXISTS ci_submissions (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  course TEXT NOT NULL,
  module TEXT NOT NULL,
  repo TEXT NOT NULL,
  sha TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  created INTEGER NOT NULL,
  lease TEXT,
  expires INTEGER,
  score INTEGER,
  feedback TEXT,
  UNIQUE(owner,course,module,repo,sha)
);
CREATE INDEX IF NOT EXISTS ci_queue ON ci_submissions(status,created);
CREATE INDEX IF NOT EXISTS ci_owner ON ci_submissions(owner,created);
