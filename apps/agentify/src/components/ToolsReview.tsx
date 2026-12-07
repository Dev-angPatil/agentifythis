"use client";
import type { Manifest, Tool } from "@agentify/core";
import { useEffect, useState } from "react";
import { SafetyBadge } from "./ui";

export function ToolsReview({ siteId, draft, publishedVersion, onPublished }: { siteId: string; draft: Manifest; publishedVersion: number | null; onPublished: () => void }) {
  const [m, setM] = useState(draft);
  const [open, setOpen] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { setM(draft); setDirty(false); }, [draft]);

  const update = (i: number, patch: Partial<Tool>) => {
    setM((prev) => ({ ...prev, tools: prev.tools.map((t, j) => (j === i ? { ...t, ...patch } : t)) }));
    setDirty(true);
  };

  async function save() {
    const res = await fetch(`/api/sites/${siteId}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(m) });
    const d = await res.json();
    if (!res.ok) { setMsg(d.error); return false; }
    setDirty(false);
    return true;
  }
  async function publish() {
    setMsg("");
    if (dirty && !(await save())) return;
    const d = await fetch(`/api/sites/${siteId}/publish`, { method: "POST" }).then((r) => r.json());
    setMsg(d.ok ? `Published v${d.version}` : d.error);
    onPublished();
  }

  const enabled = m.tools.filter((t) => t.enabled).length;
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-semibold">Review tools <span className="ml-1 text-sm font-normal text-muted">{enabled} of {m.tools.length} on</span></h2>
          <p className="hint mt-0.5">Rename them, edit what agents read, change the safety level, or switch off anything agents shouldn&apos;t do.</p>
        </div>
        <div className="flex items-center gap-3">
          {msg && <span className="text-sm text-muted" role="status">{msg}</span>}
          {dirty && <button className="btn-ghost" onClick={save}>Save draft</button>}
          <button className="btn" onClick={publish}>{publishedVersion ? "Republish" : "Publish"} /agents</button>
        </div>
      </div>
      <ul className="mt-4 divide-y divide-line rounded-md border border-line">
        {m.tools.map((t, i) => (
          <li key={i} className={t.enabled ? "" : "opacity-50"}>
            <div className="flex cursor-pointer items-center gap-4 px-4 py-3 hover:bg-panel" onClick={() => setOpen(open === t.name ? null : t.name)} aria-expanded={open === t.name}>
              <input type="checkbox" checked={t.enabled} onClick={(e) => e.stopPropagation()} onChange={(e) => update(i, { enabled: e.target.checked })} aria-label={`Turn ${t.name} on or off`} className="h-4 w-4 accent-[#1f2328]" />
              <code className="w-44 shrink-0 truncate font-mono text-sm font-medium">{t.name}</code>
              <span className="w-16 shrink-0"><SafetyBadge safety={t.safety} /></span>
              <span className="min-w-0 flex-1 truncate text-sm text-muted">{t.description}</span>
              <code className="hidden shrink-0 font-mono text-xs text-muted md:block">{t.http.method} {t.http.path}</code>
            </div>
            {open === t.name && (
              <div className="grid gap-6 border-t border-line bg-panel px-4 py-5 md:grid-cols-2">
                <div className="space-y-4">
                  <label className="block"><span className="label">Name</span>
                    <input className="input mt-1.5 font-mono" value={t.name} onChange={(e) => update(i, { name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })} />
                  </label>
                  <label className="block"><span className="label">Description agents read</span>
                    <textarea className="input mt-1.5" rows={4} value={t.description} onChange={(e) => update(i, { description: e.target.value })} />
                  </label>
                  <label className="block"><span className="label">Safety</span>
                    <select className="input mt-1.5" value={t.safety} onChange={(e) => update(i, { safety: e.target.value as Tool["safety"] })}>
                      <option value="read">Read: always allowed</option>
                      <option value="write">Write: needs the write scope</option>
                      <option value="danger">Danger: spend limit, then human approval</option>
                    </select>
                  </label>
                </div>
                <div className="space-y-5 text-sm">
                  <div>
                    <p className="label">Parameters</p>
                    {t.params.length === 0 ? <p className="hint mt-1">None</p> : (
                      <table className="mt-1.5 w-full text-left text-xs">
                        <tbody>{t.params.map((p) => (
                          <tr key={p.name} className="border-b border-line last:border-0">
                            <td className="py-1.5 pr-3 font-mono">{p.name}{p.required && <span className="text-muted"> (required)</span>}</td>
                            <td className="pr-3 text-muted">{p.type}</td>
                            <td className="text-muted">{p.enum ? p.enum.join(", ") : p.description}</td>
                          </tr>))}
                        </tbody>
                      </table>
                    )}
                  </div>
                  <div>
                    <p className="label">Calls</p>
                    <p className="mt-1 font-mono text-xs">{t.http.method} {m.site.origin}{t.http.path}</p>
                    {t.http.sessionParams.length > 0 && <p className="hint mt-1">The gateway handles the session ({t.http.sessionParams.join(", ")}).</p>}
                    {t.costProbe && <p className="hint mt-1">Spend is checked first via GET {t.costProbe.path} ({t.costProbe.field}).</p>}
                  </div>
                  <div>
                    <p className="label">Found from</p>
                    <p className="hint mt-1">{t.source}</p>
                  </div>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
