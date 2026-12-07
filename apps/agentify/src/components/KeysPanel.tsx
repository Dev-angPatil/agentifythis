"use client";
import { useEffect, useState } from "react";
import type { KeyRow } from "./types";
import { CopyBox } from "./ui";

const SCOPES = ["read", "write", "danger"] as const;

export function KeysPanel({ siteId, agentsUrl }: { siteId: string; agentsUrl: string }) {
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [agentName, setAgentName] = useState("Claude Code");
  const [onBehalfOf, setOnBehalfOf] = useState("Devang");
  const [scopes, setScopes] = useState<string[]>(["read", "write", "danger"]);
  const [limit, setLimit] = useState(100);
  const [fresh, setFresh] = useState<string | null>(null);

  const load = () => fetch(`/api/sites/${siteId}/keys`).then((r) => r.json()).then(setKeys);
  useEffect(() => { load(); }, [siteId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const d = await fetch(`/api/sites/${siteId}/keys`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ agentName, onBehalfOf, scopes, spendLimit: limit }) }).then((r) => r.json());
    setFresh(d.id);
    load();
  }
  async function patch(k: KeyRow, scopes: string[], spendLimit: number) {
    await fetch(`/api/keys/${k.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ scopes, spendLimit }) });
    load();
  }
  const cmd = (k: KeyRow) => `claude mcp add --transport http ${siteId} ${agentsUrl}/mcp \\\n  --header "Authorization: Bearer ${k.token}"`;

  return (
    <div className="space-y-6">
      <form onSubmit={create} className="card p-5">
        <h2 className="font-semibold">Issue an agent key</h2>
        <p className="hint mt-0.5">A key says which agent is acting, for whom, what it may do, and how much it may spend. Agents without a key can only read.</p>
        <div className="mt-5 grid gap-4 md:grid-cols-[1fr_1fr_auto_8rem_auto] md:items-end">
          <label><span className="label">Agent</span><input className="input mt-1.5" value={agentName} onChange={(e) => setAgentName(e.target.value)} /></label>
          <label><span className="label">Acts for</span><input className="input mt-1.5" value={onBehalfOf} onChange={(e) => setOnBehalfOf(e.target.value)} /></label>
          <fieldset><legend className="label">Allowed</legend>
            <div className="mt-2.5 flex gap-4 text-sm">
              {SCOPES.map((s) => (
                <label key={s} className="flex items-center gap-1.5 capitalize">
                  <input type="checkbox" className="h-4 w-4 accent-[#1f2328]" checked={scopes.includes(s)} onChange={(e) => setScopes(e.target.checked ? [...scopes, s] : scopes.filter((x) => x !== s))} />{s}
                </label>
              ))}
            </div>
          </fieldset>
          <label><span className="label">Spend limit ($)</span><input type="number" min={0} className="input mt-1.5" value={limit} onChange={(e) => setLimit(Number(e.target.value))} /></label>
          <button className="btn">Issue key</button>
        </div>
      </form>

      {keys.length === 0 && <p className="hint">No keys yet.</p>}
      {keys.map((k) => (
        <div key={k.id} className={`card p-5 ${fresh === k.id ? "border-ink" : ""}`}>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <p className="font-medium">{k.agent_name} <span className="font-normal text-muted">acting for</span> {k.on_behalf_of}</p>
            <div className="flex gap-4 text-sm">
              {SCOPES.map((s) => (
                <label key={s} className="flex items-center gap-1.5 capitalize text-muted">
                  <input type="checkbox" className="h-4 w-4 accent-[#1f2328]" checked={k.scopes.includes(s)} onChange={(e) => patch(k, e.target.checked ? [...k.scopes, s] : k.scopes.filter((x) => x !== s), k.spend_limit)} />{s}
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm text-muted">Limit $
              <input type="number" min={0} className="input w-24 py-1" defaultValue={k.spend_limit} onBlur={(e) => patch(k, k.scopes, Number(e.target.value))} />
            </label>
            <button className="btn-ghost ml-auto text-danger" onClick={async () => { await fetch(`/api/keys/${k.id}`, { method: "DELETE" }); load(); }}>Revoke</button>
          </div>
          <div className="mt-5"><CopyBox label="Connect Claude Code" text={cmd(k)} /></div>
        </div>
      ))}
    </div>
  );
}
