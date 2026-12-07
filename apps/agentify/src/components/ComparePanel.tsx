"use client";
import { useState } from "react";

interface Compare { before: { tokens: number; pages: { path: string; tokens: number }[] }; after: { tokens: number; guideTokens: number; resultTokens: number }; ratio: number }

export function ComparePanel({ siteId }: { siteId: string }) {
  const [d, setD] = useState<Compare | null>(null);
  const [loading, setLoading] = useState(false);
  const run = async () => { setLoading(true); setD(await fetch(`/api/sites/${siteId}/compare`).then((r) => r.json())); setLoading(false); };
  const max = d ? Math.max(d.before.tokens, d.after.tokens) : 1;

  return (
    <section className="max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-semibold">Tokens to “buy the cheapest black chair”</h2>
          <p className="hint mt-0.5">What an agent has to read: browsing the human pages, compared with reading /agents once and calling tools.</p>
        </div>
        <button className="btn" onClick={run} disabled={loading}>{loading ? "Measuring…" : d ? "Measure again" : "Measure"}</button>
      </div>
      {d && "before" in d && (
        <div className="mt-8 space-y-7">
          <p className="text-5xl font-semibold tracking-tight tabular-nums">{d.ratio}× <span className="text-lg font-normal tracking-normal text-muted">fewer tokens with /agents</span></p>
          <div>
            <div className="flex justify-between text-sm"><span>Browsing the website ({d.before.pages.length} pages of HTML)</span><span className="font-mono tabular-nums">{d.before.tokens.toLocaleString()}</span></div>
            <div className="mt-1.5 h-5 rounded-sm bg-[#8c959f]" style={{ width: `${(d.before.tokens / max) * 100}%` }} />
            <p className="mt-1.5 font-mono text-xs text-muted">{d.before.pages.map((p) => `${p.path} ${p.tokens.toLocaleString()}`).join(", ")}</p>
          </div>
          <div>
            <div className="flex justify-between text-sm"><span>/agents guide plus tool calls</span><span className="font-mono tabular-nums">{d.after.tokens.toLocaleString()}</span></div>
            <div className="mt-1.5 h-5 rounded-sm bg-ink" style={{ width: `${Math.max((d.after.tokens / max) * 100, 0.6)}%` }} />
            <p className="mt-1.5 font-mono text-xs text-muted">guide {d.after.guideTokens.toLocaleString()}, tool results {d.after.resultTokens.toLocaleString()}</p>
          </div>
        </div>
      )}
    </section>
  );
}
