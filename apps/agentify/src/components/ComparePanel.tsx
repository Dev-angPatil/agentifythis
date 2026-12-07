"use client";
import { useState } from "react";

interface Compare { before: { tokens: number; pages: { path: string; tokens: number }[] }; after: { tokens: number; guideTokens: number; resultTokens: number }; ratio: number }

export function ComparePanel({ siteId }: { siteId: string }) {
  const [d, setD] = useState<Compare | null>(null);
  const [loading, setLoading] = useState(false);
  const run = async () => { setLoading(true); setD(await fetch(`/api/sites/${siteId}/compare`).then((r) => r.json())); setLoading(false); };
  const max = d ? Math.max(d.before.tokens, d.after.tokens) : 1;

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-white">Before / after: &ldquo;buy the cheapest black chair&rdquo;</h2>
          <p className="text-sm text-slate-500">Tokens an agent must read: browsing the human pages vs. reading /agents once and calling tools.</p>
        </div>
        <button className="btn" onClick={run} disabled={loading}>{loading ? "Measuring…" : d ? "Re-measure" : "Measure"}</button>
      </div>
      {d && "before" in d && (
        <div className="mt-6 space-y-5">
          <div>
            <div className="flex justify-between text-sm"><span>🧑‍💻 Human website (HTML, {d.before.pages.length} pages)</span><span className="font-mono text-rose-300">{d.before.tokens.toLocaleString()} tokens</span></div>
            <div className="mt-1 h-6 rounded bg-rose-500/70" style={{ width: `${(d.before.tokens / max) * 100}%` }} />
            <p className="mt-1 text-xs text-slate-500">{d.before.pages.map((p) => `${p.path} ${p.tokens.toLocaleString()}`).join(" · ")}</p>
          </div>
          <div>
            <div className="flex justify-between text-sm"><span>🤖 /agents + tool calls</span><span className="font-mono text-mint">{d.after.tokens.toLocaleString()} tokens</span></div>
            <div className="mt-1 h-6 rounded bg-mint/80" style={{ width: `${Math.max((d.after.tokens / max) * 100, 1)}%` }} />
            <p className="mt-1 text-xs text-slate-500">guide {d.after.guideTokens.toLocaleString()} · tool results {d.after.resultTokens.toLocaleString()}</p>
          </div>
          <p className="text-center text-5xl font-bold text-white">{d.ratio}× <span className="text-lg font-normal text-slate-400">fewer tokens</span></p>
        </div>
      )}
    </div>
  );
}
