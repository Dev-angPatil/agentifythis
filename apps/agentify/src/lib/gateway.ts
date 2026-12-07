import {
  ANONYMOUS,
  decide,
  executeTool,
  probeCost,
  type AgentIdentity,
  type Manifest,
  type Tool,
} from "@agentify/core";
import * as repo from "./repo";

/** How long a tool call waits for a human to approve before returning `pending`. */
const APPROVAL_WAIT_MS = Number(process.env.APPROVAL_WAIT_MS ?? 60_000);

export type CallOutcome =
  | { status: "ok"; data: unknown; httpStatus: number }
  | { status: "error"; data: unknown; httpStatus: number }
  | { status: "denied"; reason: string }
  | { status: "pending"; approvalId: string; reason: string }
  | { status: "rejected"; reason: string };

export function identify(siteId: string, req: Request): AgentIdentity {
  const auth = req.headers.get("authorization");
  const token = auth?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? null;
  return repo.identityFromToken(siteId, token) ?? ANONYMOUS;
}

function summarize(data: unknown): string {
  if (data && typeof data === "object") {
    const d = data as Record<string, unknown>;
    if (typeof d.error === "string") return `error: ${d.error}`;
    if (typeof d.orderId === "string") return `order ${d.orderId} · total ${d.total}`;
    if (typeof d.bookingId === "string") return `booking ${d.bookingId}`;
    if (Array.isArray(d.products)) return `${d.products.length} products`;
    if (typeof d.cartId === "string" && Array.isArray(d.items)) return `cart: ${d.items.length} items · total ${d.total}`;
    if (typeof d.name === "string") return String(d.name);
  }
  return typeof data === "string" ? data.slice(0, 80) : "";
}

async function run(siteId: string, m: Manifest, tool: Tool, agent: AgentIdentity, args: Record<string, unknown>, decision: string, reason: string): Promise<CallOutcome> {
  const session = repo.getSession(siteId, agent.keyId);
  const t0 = Date.now();
  try {
    const r = await executeTool(m, tool, args, session, { "x-agent-name": `${agent.agentName} for ${agent.onBehalfOf}` });
    if (Object.keys(r.captured).length) repo.setSession(siteId, agent.keyId, { ...session, ...r.captured });
    repo.audit({
      site_id: siteId, key_id: agent.keyId, agent_name: agent.agentName, on_behalf_of: agent.onBehalfOf, tool: tool.name,
      args: JSON.stringify(args), decision, reason, status: r.status, ok: r.ok ? 1 : 0, latency_ms: Date.now() - t0, summary: summarize(r.data),
    });
    return { status: r.ok ? "ok" : "error", data: r.data, httpStatus: r.status };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    repo.audit({
      site_id: siteId, key_id: agent.keyId, agent_name: agent.agentName, on_behalf_of: agent.onBehalfOf, tool: tool.name,
      args: JSON.stringify(args), decision, reason, status: 502, ok: 0, latency_ms: Date.now() - t0, summary: `site unreachable: ${msg}`,
    });
    return { status: "error", data: { error: `Site unreachable: ${msg}` }, httpStatus: 502 };
  }
}

function logDecision(siteId: string, agent: AgentIdentity, tool: string, args: unknown, decision: string, reason: string, summary = "") {
  repo.audit({
    site_id: siteId, key_id: agent.keyId, agent_name: agent.agentName, on_behalf_of: agent.onBehalfOf, tool,
    args: JSON.stringify(args), decision, reason, status: null, ok: null, latency_ms: null, summary,
  });
}

async function waitForDecision(approvalId: string, signal?: AbortSignal) {
  const deadline = Date.now() + APPROVAL_WAIT_MS;
  while (Date.now() < deadline && !signal?.aborted) {
    const a = repo.getApproval(approvalId);
    if (a && a.status !== "pending") return a.status;
    await new Promise((r) => setTimeout(r, 400));
  }
  return "pending" as const;
}

/** The trust pipeline every agent call goes through: identify → policy → (approval) → execute → audit. */
export async function callTool(siteId: string, m: Manifest, agent: AgentIdentity, name: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<CallOutcome> {
  const tool = m.tools.find((t) => t.name === name && t.enabled);
  if (!tool) return { status: "error", data: { error: `Unknown tool ${name}` }, httpStatus: 404 };

  const session = repo.getSession(siteId, agent.keyId);
  const amount = tool.safety === "danger" ? await probeCost(m, tool, session) : null;
  const d = decide(tool, agent, amount);

  if (d.action === "deny") {
    logDecision(siteId, agent, name, args, "denied", d.reason);
    return { status: "denied", reason: d.reason };
  }
  if (d.action === "allow") return run(siteId, m, tool, agent, args, "allowed", d.reason);

  // Human approval required: park the call, notify the dashboard, wait.
  const approvalId = repo.createApproval(siteId, agent, name, args, amount, d.reason);
  logDecision(siteId, agent, name, args, "awaiting_approval", d.reason, amount !== null ? `amount ${amount}` : "");
  const outcome = await waitForDecision(approvalId, signal);
  if (outcome === "pending") return { status: "pending", approvalId, reason: d.reason };
  return resolveApproval(siteId, m, agent, approvalId);
}

/** Continue a parked call once a human decided (used by the wait loop and by `check_approval`). */
export async function resolveApproval(siteId: string, m: Manifest, agent: AgentIdentity, approvalId: string): Promise<CallOutcome> {
  const a = repo.getApproval(approvalId);
  if (!a || a.site_id !== siteId || a.key_id !== agent.keyId) return { status: "error", data: { error: "Unknown approval id" }, httpStatus: 404 };
  if (a.status === "pending") return { status: "pending", approvalId, reason: a.reason };
  if (a.status === "denied") {
    logDecision(siteId, agent, a.tool, JSON.parse(a.args), "rejected", "Denied by a human reviewer");
    return { status: "rejected", reason: "A human reviewer denied this action." };
  }
  if (!repo.claimApproval(approvalId)) return { status: "error", data: { error: "This approval was already used" }, httpStatus: 409 };
  const tool = m.tools.find((t) => t.name === a.tool)!;
  return run(siteId, m, tool, agent, JSON.parse(a.args), "approved", `Approved by human (${a.reason})`);
}
