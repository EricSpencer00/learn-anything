CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY,owner TEXT NOT NULL,name TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS oauth (id TEXT PRIMARY KEY,provider TEXT NOT NULL,verifier TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS notes (owner TEXT,course TEXT,module TEXT,body TEXT NOT NULL,updated INTEGER,PRIMARY KEY(owner,course,module));
CREATE TABLE IF NOT EXISTS grades (owner TEXT,course TEXT,module TEXT,score INTEGER,updated INTEGER,PRIMARY KEY(owner,course,module));
CREATE TABLE IF NOT EXISTS exams (id TEXT PRIMARY KEY,owner TEXT,course TEXT,module TEXT,prompt TEXT,expires INTEGER,claimed INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS plans (owner TEXT,course TEXT,start TEXT,target TEXT,token TEXT UNIQUE,updated INTEGER,PRIMARY KEY(owner,course));
CREATE TABLE IF NOT EXISTS usage (owner TEXT,day TEXT,calls INTEGER,PRIMARY KEY(owner,day));
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);

CREATE TABLE IF NOT EXISTS probes (exam TEXT PRIMARY KEY, first_answer TEXT NOT NULL, question TEXT NOT NULL);
