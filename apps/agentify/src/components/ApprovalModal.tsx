"use client";
import type { Approval } from "./types";

export function ApprovalModal({ approvals }: { approvals: Approval[] }) {
  const a = approvals[0];
  if (!a) return null;
  const args = JSON.parse(a.args) as Record<string, unknown>;
  const decide = (decision: "approved" | "denied") =>
    fetch(`/api/approvals/${a.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision }) });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="card w-full max-w-md border-amber-500/40 p-6 shadow-2xl shadow-amber-500/10">
        <p className="label text-amber-300">⚠ Agent needs your approval</p>
        <h2 className="mt-3 text-xl font-semibold text-white">
          {a.agent_name} wants to run <code className="text-amber-200">{a.tool}</code>
        </h2>
        <p className="mt-1 text-sm text-slate-400">on behalf of <span className="text-white">{a.on_behalf_of}</span></p>
        {a.amount !== null && <p className="mt-5 text-4xl font-bold text-white">${a.amount}</p>}
        <p className="mt-2 text-sm text-amber-200/80">{a.reason}</p>
        {Object.keys(args).length > 0 && (
          <dl className="mt-4 space-y-1 rounded-lg border border-line bg-bg p-3 text-xs">
            {Object.entries(args).map(([k, v]) => (
              <div key={k} className="flex gap-2"><dt className="w-20 shrink-0 text-slate-500">{k}</dt><dd className="font-mono text-slate-200">{String(v)}</dd></div>
            ))}
          </dl>
        )}
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button className="btn-ghost justify-center py-2.5 text-rose-300" onClick={() => decide("denied")}>Deny</button>
          <button className="btn justify-center !bg-mint py-2.5 !text-bg" onClick={() => decide("approved")}>Approve</button>
        </div>
        {approvals.length > 1 && <p className="mt-3 text-center text-xs text-slate-500">+{approvals.length - 1} more waiting</p>}
      </div>
    </div>
  );
}
