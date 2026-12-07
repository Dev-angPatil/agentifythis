import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = process.env.AGENTIFY_DATA_DIR ?? path.join(process.cwd(), "data");

function open() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(path.join(DATA_DIR, "agentify.db"));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS sites (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, origin TEXT NOT NULL,
      draft TEXT, manifest TEXT, published_at TEXT, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS agent_keys (
      id TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL, site_id TEXT NOT NULL,
      agent_name TEXT NOT NULL, on_behalf_of TEXT NOT NULL, scopes TEXT NOT NULL,
      spend_limit REAL NOT NULL DEFAULT 0, created_at TEXT NOT NULL, revoked INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sessions (
      site_id TEXT NOT NULL, key_id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (site_id, key_id)
    );
    CREATE TABLE IF NOT EXISTS approvals (
      id TEXT PRIMARY KEY, site_id TEXT NOT NULL, key_id TEXT NOT NULL, agent_name TEXT NOT NULL,
      on_behalf_of TEXT NOT NULL, tool TEXT NOT NULL, args TEXT NOT NULL, amount REAL, reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL, decided_at TEXT, executed INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, site_id TEXT NOT NULL, key_id TEXT NOT NULL,
      agent_name TEXT NOT NULL, on_behalf_of TEXT NOT NULL, tool TEXT NOT NULL, args TEXT NOT NULL,
      decision TEXT NOT NULL, reason TEXT NOT NULL, status INTEGER, ok INTEGER, latency_ms INTEGER, summary TEXT
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);
  return db;
}

const g = globalThis as unknown as { __agentifyDb?: DatabaseSync };
export const db = (g.__agentifyDb ??= open());

export const now = () => new Date().toISOString();
export const newId = (prefix: string) => `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
