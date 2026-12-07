import { Manifest, type AgentIdentity, type Safety } from "@agentify/core";
import { db, newId, now } from "./db";

// ───────── Sites ─────────
export interface SiteRow {
  id: string; name: string; origin: string; draft: string | null; manifest: string | null;
  published_at: string | null; updated_at: string;
}

export function listSites() {
  return db.prepare("SELECT * FROM sites ORDER BY updated_at DESC").all() as unknown as SiteRow[];
}
export function getSite(id: string) {
  return db.prepare("SELECT * FROM sites WHERE id = ?").get(id) as unknown as SiteRow | undefined;
}
export function upsertSite(id: string, name: string, origin: string) {
  db.prepare(
    `INSERT INTO sites (id, name, origin, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, origin = excluded.origin, updated_at = excluded.updated_at`,
  ).run(id, name, origin, now());
}
export function saveDraft(id: string, m: Manifest) {
  db.prepare("UPDATE sites SET draft = ?, updated_at = ? WHERE id = ?").run(JSON.stringify(Manifest.parse(m)), now(), id);
}
export function publish(id: string) {
  const s = getSite(id);
  if (!s?.draft) throw new Error("Nothing to publish: scan the site first");
  const draft = Manifest.parse(JSON.parse(s.draft));
  const prev = s.manifest ? Manifest.parse(JSON.parse(s.manifest)) : null;
  const m = { ...draft, version: (prev?.version ?? 0) + 1 };
  db.prepare("UPDATE sites SET manifest = ?, draft = ?, published_at = ?, updated_at = ? WHERE id = ?")
    .run(JSON.stringify(m), JSON.stringify(m), now(), now(), id);
  return m;
}
export function publishedManifest(id: string): Manifest | null {
  const s = getSite(id);
  return s?.manifest ? Manifest.parse(JSON.parse(s.manifest)) : null;
}
export function draftManifest(id: string): Manifest | null {
  const s = getSite(id);
  return s?.draft ? Manifest.parse(JSON.parse(s.draft)) : null;
}

// ───────── Agent keys ─────────
export interface KeyRow {
  id: string; token: string; site_id: string; agent_name: string; on_behalf_of: string;
  scopes: string; spend_limit: number; created_at: string; revoked: number;
}
export function createKey(siteId: string, agentName: string, onBehalfOf: string, scopes: Safety[], spendLimit: number) {
  const id = newId("key");
  const token = `agt_${crypto.randomUUID().replace(/-/g, "")}`;
  db.prepare(
    "INSERT INTO agent_keys (id, token, site_id, agent_name, on_behalf_of, scopes, spend_limit, created_at) VALUES (?,?,?,?,?,?,?,?)",
  ).run(id, token, siteId, agentName, onBehalfOf, JSON.stringify(scopes), spendLimit, now());
  return { id, token };
}
export function listKeys(siteId: string) {
  return db.prepare("SELECT * FROM agent_keys WHERE site_id = ? AND revoked = 0 ORDER BY created_at DESC").all(siteId) as unknown as KeyRow[];
}
export function updateKey(id: string, scopes: Safety[], spendLimit: number) {
  db.prepare("UPDATE agent_keys SET scopes = ?, spend_limit = ? WHERE id = ?").run(JSON.stringify(scopes), spendLimit, id);
}
export function revokeKey(id: string) {
  db.prepare("UPDATE agent_keys SET revoked = 1 WHERE id = ?").run(id);
}
export function identityFromToken(siteId: string, token: string | null): AgentIdentity | null {
  if (!token) return null;
  const k = db.prepare("SELECT * FROM agent_keys WHERE token = ? AND site_id = ? AND revoked = 0").get(token, siteId) as unknown as KeyRow | undefined;
  if (!k) return null;
  return { keyId: k.id, agentName: k.agent_name, onBehalfOf: k.on_behalf_of, scopes: JSON.parse(k.scopes), spendLimit: k.spend_limit };
}

// ───────── Sessions (per agent key: cartId etc.) ─────────
export function getSession(siteId: string, keyId: string): Record<string, string> {
  const r = db.prepare("SELECT data FROM sessions WHERE site_id = ? AND key_id = ?").get(siteId, keyId) as { data: string } | undefined;
  return r ? JSON.parse(r.data) : {};
}
export function setSession(siteId: string, keyId: string, data: Record<string, string>) {
  db.prepare(
    "INSERT INTO sessions (site_id, key_id, data) VALUES (?, ?, ?) ON CONFLICT(site_id, key_id) DO UPDATE SET data = excluded.data",
  ).run(siteId, keyId, JSON.stringify(data));
}

// ───────── Approvals ─────────
export interface ApprovalRow {
  id: string; site_id: string; key_id: string; agent_name: string; on_behalf_of: string; tool: string;
  args: string; amount: number | null; reason: string; status: "pending" | "approved" | "denied";
  created_at: string; decided_at: string | null; executed: number;
}
export function createApproval(siteId: string, agent: AgentIdentity, tool: string, args: unknown, amount: number | null, reason: string) {
  const id = newId("apr");
  db.prepare(
    "INSERT INTO approvals (id, site_id, key_id, agent_name, on_behalf_of, tool, args, amount, reason, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
  ).run(id, siteId, agent.keyId, agent.agentName, agent.onBehalfOf, tool, JSON.stringify(args), amount, reason, now());
  return id;
}
export function getApproval(id: string) {
  return db.prepare("SELECT * FROM approvals WHERE id = ?").get(id) as unknown as ApprovalRow | undefined;
}
export function listApprovals(siteId: string, status?: string) {
  return (status
    ? db.prepare("SELECT * FROM approvals WHERE site_id = ? AND status = ? ORDER BY created_at DESC").all(siteId, status)
    : db.prepare("SELECT * FROM approvals WHERE site_id = ? ORDER BY created_at DESC LIMIT 50").all(siteId)) as unknown as ApprovalRow[];
}
export function decideApproval(id: string, status: "approved" | "denied") {
  db.prepare("UPDATE approvals SET status = ?, decided_at = ? WHERE id = ? AND status = 'pending'").run(status, now(), id);
}
/** Atomically claim an approved request for execution (so it runs exactly once). */
export function claimApproval(id: string) {
  return db.prepare("UPDATE approvals SET executed = 1 WHERE id = ? AND status = 'approved' AND executed = 0").run(id).changes === 1;
}

// ───────── Audit ─────────
export interface AuditRow {
  id: number; ts: string; site_id: string; key_id: string; agent_name: string; on_behalf_of: string; tool: string;
  args: string; decision: string; reason: string; status: number | null; ok: number | null; latency_ms: number | null; summary: string | null;
}
export function audit(e: Omit<AuditRow, "id" | "ts">) {
  db.prepare(
    `INSERT INTO audit (ts, site_id, key_id, agent_name, on_behalf_of, tool, args, decision, reason, status, ok, latency_ms, summary)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(now(), e.site_id, e.key_id, e.agent_name, e.on_behalf_of, e.tool, e.args, e.decision, e.reason, e.status, e.ok, e.latency_ms, e.summary);
}
export function auditSince(siteId: string, afterId: number, limit = 100) {
  return db.prepare("SELECT * FROM audit WHERE site_id = ? AND id > ? ORDER BY id DESC LIMIT ?").all(siteId, afterId, limit) as unknown as AuditRow[];
}

// ───────── Settings (LLM key etc.) ─────────
export function getSetting(key: string) {
  return (db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined)?.value;
}
export function setSetting(key: string, value: string) {
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, value);
}
