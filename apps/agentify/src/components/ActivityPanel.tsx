"use client";
import type { AuditRow } from "./types";

const DECISION: Record<string, { label: string; color: string }> = {
  allowed: { label: "Allowed", color: "text-read" },
  approved: { label: "Approved", color: "text-read" },
  denied: { label: "Denied", color: "text-danger" },
  rejected: { label: "Rejected", color: "text-danger" },
  awaiting_approval: { label: "Waiting for approval", color: "text-write" },
};

export function ActivityPanel({ rows }: { rows: AuditRow[] }) {
  if (rows.length === 0) return <div className="rounded-md border border-dashed border-line p-10 text-center text-sm text-muted">No agent activity yet. Every tool call an agent makes shows up here as it happens.</div>;
  return (
    <div className="overflow-x-auto rounded-md border border-line">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line bg-panel text-xs text-muted">
          <tr><th className="px-4 py-2 font-medium">Time</th><th className="font-medium">Agent</th><th className="font-medium">Tool</th><th className="font-medium">Arguments</th><th className="font-medium">Decision</th><th className="font-medium">Result</th><th className="pr-4 text-right font-medium">ms</th></tr>
        </thead>
        <tbody>
          {[...rows].reverse().map((r) => {
            const d = DECISION[r.decision] ?? { label: r.decision, color: "" };
            return (
              <tr key={r.id} className="border-b border-line align-top last:border-0">
                <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-muted">{new Date(r.ts).toLocaleTimeString()}</td>
                <td className="whitespace-nowrap py-2.5 pr-4">{r.agent_name} <span className="text-muted">for {r.on_behalf_of}</span></td>
                <td className="py-2.5 pr-4 font-mono text-xs">{r.tool}</td>
                <td className="max-w-[16rem] truncate py-2.5 pr-4 font-mono text-xs text-muted" title={r.args}>{r.args === "{}" ? "" : r.args}</td>
                <td className={`whitespace-nowrap py-2.5 pr-4 text-xs font-medium ${d.color}`} title={r.reason}>{d.label}</td>
                <td className={`max-w-[16rem] truncate py-2.5 pr-4 text-xs ${r.ok === 0 ? "text-danger" : "text-muted"}`} title={r.reason}>{r.summary || r.reason}</td>
                <td className="py-2.5 pr-4 text-right font-mono text-xs text-muted">{r.latency_ms ?? ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
