import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('scout','dev','hq')),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  phone TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  password TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','paused','declined')),
  skills TEXT NOT NULL DEFAULT '[]',
  link TEXT NOT NULL DEFAULT '',
  about TEXT NOT NULL DEFAULT '',
  upi TEXT NOT NULL DEFAULT '',
  pan_ok INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS resets (
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  scout_id TEXT REFERENCES users(id),
  source TEXT NOT NULL,
  business TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  person TEXT NOT NULL DEFAULT '',
  contact TEXT NOT NULL,
  contact_key TEXT NOT NULL,
  service TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','verified','quoted','won','lost')),
  score INTEGER,
  score_why TEXT NOT NULL DEFAULT '',
  quote TEXT NOT NULL DEFAULT '',
  forwarded INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS leads_contact ON leads (contact_key, created_at);
CREATE INDEX IF NOT EXISTS leads_scout ON leads (scout_id, created_at);
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL UNIQUE REFERENCES leads(id),
  business TEXT NOT NULL,
  service TEXT NOT NULL,
  startup INTEGER NOT NULL,
  monthly INTEGER NOT NULL,
  scout_id TEXT REFERENCES users(id),
  scout_percent INTEGER NOT NULL DEFAULT 0,
  scout_monthly_percent INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'building' CHECK (status IN ('building','live','cancelled')),
  advance_at INTEGER, final_at INTEGER, handover_at INTEGER, cancelled_at INTEGER,
  months_paid INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  title TEXT NOT NULL,
  brief TEXT NOT NULL,
  skill TEXT NOT NULL,
  pay INTEGER NOT NULL CHECK (pay > 0),
  days INTEGER NOT NULL,
  dev_id TEXT REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','doing','review','changes','approved','dropped')),
  due_at INTEGER,
  link TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  checks TEXT NOT NULL DEFAULT '[]',
  feedback TEXT NOT NULL DEFAULT '',
  submissions INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS payouts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  gross INTEGER NOT NULL, tds INTEGER NOT NULL, net INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','approved','paid','declined')),
  reference TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL, paid_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS one_open_payout ON payouts (user_id) WHERE status IN ('proposed','approved');
CREATE TABLE IF NOT EXISTS ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,
  ref TEXT NOT NULL,
  project_id TEXT REFERENCES projects(id),
  label TEXT NOT NULL,
  amount INTEGER NOT NULL,
  payout_id TEXT REFERENCES payouts(id),
  created_at INTEGER NOT NULL,
  UNIQUE (kind, ref)
);
CREATE TABLE IF NOT EXISTS actions (
  id TEXT PRIMARY KEY,
  agent TEXT NOT NULL,
  kind TEXT NOT NULL,
  ref TEXT NOT NULL,
  title TEXT NOT NULL,
  reason TEXT NOT NULL,
  payload TEXT NOT NULL,
  engine TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','done','dismissed','failed')),
  decided_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL, decided_at INTEGER,
  UNIQUE (kind, ref)
);
CREATE TABLE IF NOT EXISTS notices (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), text TEXT NOT NULL, seen INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  kind TEXT NOT NULL CHECK (kind IN ('advance','final','month')),
  n INTEGER NOT NULL,
  amount INTEGER NOT NULL, gst INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'due' CHECK (status IN ('due','paid','void')),
  due_at INTEGER NOT NULL, paid_at INTEGER,
  reference TEXT NOT NULL DEFAULT '',
  claim TEXT NOT NULL DEFAULT '', claim_wrong INTEGER NOT NULL DEFAULT 0,
  link_id TEXT NOT NULL DEFAULT '', link_url TEXT NOT NULL DEFAULT '', link_open INTEGER NOT NULL DEFAULT 0,
  tries INTEGER NOT NULL DEFAULT 0, checked_at INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  UNIQUE (project_id, kind, n)
);
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY, lead_id TEXT NOT NULL REFERENCES leads(id), question TEXT NOT NULL, answer TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered')), created_at INTEGER NOT NULL, answered_at INTEGER
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY, key TEXT NOT NULL UNIQUE, ref TEXT NOT NULL, to_contact TEXT NOT NULL, name TEXT NOT NULL, subject TEXT NOT NULL,
  body TEXT NOT NULL, brief TEXT NOT NULL, link TEXT NOT NULL, internal INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'waiting', channel TEXT NOT NULL DEFAULT '', error TEXT NOT NULL DEFAULT '', tries INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL, sent_at INTEGER
);
CREATE INDEX IF NOT EXISTS messages_status ON messages (status, created_at);
CREATE TABLE IF NOT EXISTS identities (
  provider TEXT NOT NULL CHECK (provider IN ('google','github')), subject TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  login TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, PRIMARY KEY (provider, subject), UNIQUE (provider, user_id)
);
CREATE TABLE IF NOT EXISTS github (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, data TEXT NOT NULL, fetched_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ai_usage (at INTEGER NOT NULL, agent TEXT NOT NULL, service TEXT NOT NULL, tokens_in INTEGER NOT NULL, tokens_out INTEGER NOT NULL, ok INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ai_usage_at ON ai_usage (at);
CREATE TABLE IF NOT EXISTS wa_seen (id TEXT PRIMARY KEY, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS wa_stop (contact_key TEXT PRIMARY KEY, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS log (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, who TEXT NOT NULL, what TEXT NOT NULL);
`;

export const dataDir = () => process.env.DATA_DIR || "./data";

const store = globalThis as unknown as { __fzdb?: DatabaseSync };

export function db() {
  if (store.__fzdb) return store.__fzdb;
  const memory = process.env.DATA_DIR === ":memory:";
  if (!memory) mkdirSync(dataDir(), { recursive: true });
  const d = new DatabaseSync(memory ? ":memory:" : join(dataDir(), "freelanzzers.db"));
  d.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  d.exec(SCHEMA);
  // Added later: the secret part of each client's private page.
  if (!d.prepare("PRAGMA table_info(leads)").all().some((c) => c.name === "token")) d.exec("ALTER TABLE leads ADD COLUMN token TEXT NOT NULL DEFAULT ''");
  d.exec("UPDATE leads SET token = lower(hex(randomblob(16))) WHERE token = ''; CREATE UNIQUE INDEX IF NOT EXISTS leads_token ON leads (token);");
  // Added later: accounts made with Google or GitHub. `applied` is 0 until they have finished the short form.
  const has = new Set(d.prepare("PRAGMA table_info(users)").all().map((c) => c.name));
  for (const [name, type] of [["applied", "INTEGER NOT NULL DEFAULT 1"], ["email_ok", "INTEGER NOT NULL DEFAULT 0"], ["best", "TEXT NOT NULL DEFAULT '[]'"], ["resume", "TEXT NOT NULL DEFAULT ''"]])
    if (!has.has(name)) d.exec(`ALTER TABLE users ADD COLUMN ${name} ${type}`);
  return (store.__fzdb = d);
}

export const all = <T>(sql: string, ...args: SQLInputValue[]) => db().prepare(sql).all(...args).map((r) => ({ ...r })) as T[];
export const get = <T>(sql: string, ...args: SQLInputValue[]) => {
  const row = db().prepare(sql).get(...args);
  return row ? ({ ...row } as T) : undefined;
};
export const run = (sql: string, ...args: SQLInputValue[]) => Number(db().prepare(sql).run(...args).changes);
export const count = (sql: string, ...args: SQLInputValue[]) => Number(get<{ n: number | null }>(sql, ...args)?.n ?? 0);

let depth = 0;
/** Runs everything or nothing. Safe to nest. */
export function tx<T>(work: () => T): T {
  if (depth) return work();
  db().exec("BEGIN IMMEDIATE");
  depth++;
  try {
    const result = work();
    db().exec("COMMIT");
    return result;
  } catch (error) {
    db().exec("ROLLBACK");
    throw error;
  } finally {
    depth--;
  }
}

export function setting(key: string, fallback: string) {
  return get<{ value: string }>("SELECT value FROM settings WHERE key = ?", key)?.value ?? fallback;
}
export const setSetting = (key: string, value: string) =>
  run("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value", key, value);

export const log = (who: string, what: string) => run("INSERT INTO log (at, who, what) VALUES (?, ?, ?)", Date.now(), who, what);

/** A message that is safe to show to the person who caused it. */
export class Problem extends Error {}
