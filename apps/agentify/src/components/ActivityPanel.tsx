"use client";
import type { AuditRow } from "./types";

const DECISION: Record<string, string> = {
  allowed: "text-emerald-300",
  approved: "text-mint",
  denied: "text-rose-400",
  rejected: "text-rose-400",
  awaiting_approval: "text-amber-300",
};

export function ActivityPanel({ rows }: { rows: AuditRow[] }) {
  if (rows.length === 0) return <div className="card p-10 text-center text-slate-500">Waiting for agents… Every tool call shows up here live.</div>;
  return (
    <div className="card overflow-hidden">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-xs uppercase tracking-wider text-slate-500">
          <tr><th className="px-4 py-2">Time</th><th>Agent → for</th><th>Tool</th><th>Args</th><th>Decision</th><th>Result</th><th className="pr-4 text-right">ms</th></tr>
        </thead>
        <tbody>
          {[...rows].reverse().map((r) => (
            <tr key={r.id} className="border-b border-line/50 align-top">
              <td className="px-4 py-2 font-mono text-xs text-slate-500">{new Date(r.ts).toLocaleTimeString()}</td>
              <td className="py-2">{r.agent_name} <span className="text-slate-500">→ {r.on_behalf_of}</span></td>
              <td className="py-2 font-mono text-white">{r.tool}</td>
              <td className="max-w-[16rem] truncate py-2 font-mono text-xs text-slate-400" title={r.args}>{r.args === "{}" ? "" : r.args}</td>
              <td className={`py-2 text-xs font-semibold uppercase ${DECISION[r.decision] ?? ""}`} title={r.reason}>{r.decision.replace("_", " ")}</td>
              <td className={`max-w-[16rem] truncate py-2 text-xs ${r.ok === 0 ? "text-rose-400" : "text-slate-300"}`} title={r.reason}>{r.summary || r.reason}</td>
              <td className="pr-4 text-right font-mono text-xs text-slate-500">{r.latency_ms ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
