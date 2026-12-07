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
    <div className="space-y-4">
      <form onSubmit={create} className="card grid gap-3 p-5 md:grid-cols-[1fr_1fr_auto_auto_auto] md:items-end">
        <label><span className="label">Agent</span><input className="input mt-1" value={agentName} onChange={(e) => setAgentName(e.target.value)} /></label>
        <label><span className="label">Acts on behalf of</span><input className="input mt-1" value={onBehalfOf} onChange={(e) => setOnBehalfOf(e.target.value)} /></label>
        <fieldset><span className="label">Scopes</span>
          <div className="mt-2 flex gap-3 text-sm">
            {SCOPES.map((s) => (
              <label key={s} className="flex items-center gap-1">
                <input type="checkbox" className="accent-[#7c6cff]" checked={scopes.includes(s)} onChange={(e) => setScopes(e.target.checked ? [...scopes, s] : scopes.filter((x) => x !== s))} />{s}
              </label>
            ))}
          </div>
        </fieldset>
        <label><span className="label">Spend limit $</span><input type="number" min={0} className="input mt-1 w-28" value={limit} onChange={(e) => setLimit(Number(e.target.value))} /></label>
        <button className="btn">Issue key</button>
      </form>

      {keys.length === 0 && <p className="text-sm text-slate-500">No agent keys yet. Agents without a key get read-only access.</p>}
      {keys.map((k) => (
        <div key={k.id} className={`card p-5 ${fresh === k.id ? "border-accent" : ""}`}>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <p className="font-medium text-white">🤖 {k.agent_name} <span className="text-slate-500">for</span> 👤 {k.on_behalf_of}</p>
            <div className="flex gap-3 text-sm">
              {SCOPES.map((s) => (
                <label key={s} className="flex items-center gap-1 text-slate-400">
                  <input type="checkbox" className="accent-[#7c6cff]" checked={k.scopes.includes(s)} onChange={(e) => patch(k, e.target.checked ? [...k.scopes, s] : k.scopes.filter((x) => x !== s), k.spend_limit)} />{s}
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-400">limit $
              <input type="number" min={0} className="input w-24 py-1" defaultValue={k.spend_limit} onBlur={(e) => patch(k, k.scopes, Number(e.target.value))} />
            </label>
            <button className="btn-ghost ml-auto text-rose-300" onClick={async () => { await fetch(`/api/keys/${k.id}`, { method: "DELETE" }); load(); }}>Revoke</button>
          </div>
          <div className="mt-4"><CopyBox label="Connect Claude Code" text={cmd(k)} /></div>
        </div>
      ))}
    </div>
  );
}
