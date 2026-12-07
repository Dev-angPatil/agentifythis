import type { AgentIdentity, PolicyDecision, Tool } from "./types";

export const ANONYMOUS: AgentIdentity = {
  keyId: "anonymous",
  agentName: "Anonymous agent",
  onBehalfOf: "unknown",
  scopes: ["read"],
  spendLimit: 0,
};

/**
 * read   → always allowed.
 * write  → allowed with the `write` scope, otherwise denied.
 * danger → allowed with the `danger` scope when the amount is within the spend limit;
 *          otherwise a human must approve it (if the agent has at least `write`).
 */
export function decide(tool: Tool, agent: AgentIdentity, amount: number | null): PolicyDecision {
  const has = (s: string) => agent.scopes.includes(s as never);

  if (tool.safety === "read") return { action: "allow", reason: "Read-only tool" };

  if (tool.safety === "write") {
    return has("write")
      ? { action: "allow", reason: "Agent has write scope" }
      : { action: "deny", reason: "This action needs the `write` scope. Ask the site owner for an agent key." };
  }

  // danger
  if (!has("write") && !has("danger")) {
    return { action: "deny", reason: "This action needs an authenticated agent key with `write` or `danger` scope." };
  }
  if (has("danger") && amount !== null && amount <= agent.spendLimit) {
    return { action: "allow", reason: `Amount ${amount} is within the spend limit of ${agent.spendLimit}` };
  }
  const why =
    amount === null
      ? "Amount could not be determined"
      : !has("danger")
        ? "Agent lacks `danger` scope"
        : `Amount ${amount} exceeds the spend limit of ${agent.spendLimit}`;
  return { action: "approve", reason: `${why}: human approval required` };
}
