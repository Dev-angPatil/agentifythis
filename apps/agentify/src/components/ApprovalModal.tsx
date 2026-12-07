"use client";
import type { Approval } from "./types";

export function ApprovalModal({ approvals }: { approvals: Approval[] }) {
  const a = approvals[0];
  if (!a) return null;
  const args = JSON.parse(a.args) as Record<string, unknown>;
  const decide = (decision: "approved" | "denied") =>
    fetch(`/api/approvals/${a.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision }) });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f2328]/40 p-4" role="dialog" aria-modal="true" aria-labelledby="approval-title">
      <div className="w-full max-w-md rounded-lg border border-line bg-bg shadow-[0_16px_48px_rgba(31,35,40,0.25)]">
        <div className="border-b border-line px-6 py-4">
          <p className="text-sm font-medium text-write">Approval needed</p>
          <h2 id="approval-title" className="mt-1 text-lg font-semibold">{a.agent_name} wants to run <code className="font-mono">{a.tool}</code></h2>
          <p className="hint">acting for {a.on_behalf_of}</p>
        </div>
        <div className="px-6 py-5">
          {a.amount !== null && <p className="text-4xl font-semibold tabular-nums">${a.amount}</p>}
          <p className="mt-1 text-sm text-muted">{a.reason}</p>
          {Object.keys(args).length > 0 && (
            <dl className="mt-4 space-y-1 rounded-md bg-panel p-3 text-xs">
              {Object.entries(args).map(([k, v]) => (
                <div key={k} className="flex gap-3"><dt className="w-16 shrink-0 text-muted">{k}</dt><dd className="font-mono">{String(v)}</dd></div>
              ))}
            </dl>
          )}
          <p className="mt-4 text-xs text-muted">The agent is waiting for your answer.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-line px-6 py-4">
          <button className="btn-ghost py-2" onClick={() => decide("denied")}>Deny</button>
          <button className="btn py-2" onClick={() => decide("approved")}>Approve</button>
        </div>
        {approvals.length > 1 && <p className="pb-4 text-center text-xs text-muted">{approvals.length - 1} more waiting</p>}
      </div>
    </div>
  );
}
