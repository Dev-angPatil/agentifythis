"use client";
import type { ScanEvent } from "@agentify/core";
import { useEffect, useRef, useState } from "react";
import { SafetyBadge } from "./ui";

const ICON: Record<string, string> = { status: "›", page: "📄", form: "📝", api: "🔌", tool: "🛠", done: "✅", error: "⚠️" };

export function ScanPanel({ siteId, autoStart, onDone }: { siteId: string; autoStart: boolean; onDone: () => void }) {
  const [events, setEvents] = useState<ScanEvent[]>([]);
  const [running, setRunning] = useState(false);
  const started = useRef(false);
  const feed = useRef<HTMLDivElement>(null);

  async function start() {
    setEvents([]);
    setRunning(true);
    const { jobId } = await fetch(`/api/sites/${siteId}/scan`, { method: "POST" }).then((r) => r.json());
    const es = new EventSource(`/api/scan/${jobId}`);
    es.onmessage = (m) => {
      const e = JSON.parse(m.data) as ScanEvent;
      setEvents((prev) => [...prev, e]);
      if (e.type === "done" || e.type === "error") {
        es.close();
        setRunning(false);
        if (e.type === "done") onDone();
      }
    };
    es.onerror = () => { es.close(); setRunning(false); };
  }

  useEffect(() => {
    if (autoStart && !started.current) { started.current = true; void start(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);
  useEffect(() => { feed.current?.scrollTo({ top: feed.current.scrollHeight }); }, [events]);

  const count = (t: ScanEvent["type"]) => events.filter((e) => e.type === t).length;
  const apiPaths = new Set(events.flatMap((e) => (e.type === "api" ? [`${e.method} ${e.path}`] : [])));
  const stats = [
    ["Pages", count("page")],
    ["Forms", count("form")],
    ["API endpoints", apiPaths.size],
    ["Tools", count("tool")],
  ] as const;

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-white">Scan</h2>
          <p className="text-sm text-slate-500">Crawls pages, reads forms, and safely probes search / cart to record the site&apos;s real API calls. It never submits checkout or payment forms.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" disabled={running} onClick={async () => { await fetch(`/api/sites/${siteId}/demo-manifest`, { method: "POST" }); onDone(); }} title="Load a known-good manifest without scanning">Load example</button>
          <button className="btn" disabled={running} onClick={start}>{running ? "Scanning…" : events.length ? "Rescan" : "Start scan"}</button>
        </div>
      </div>
      {(running || events.length > 0) && (
        <>
          <div className="mt-4 grid grid-cols-4 gap-3">
            {stats.map(([k, v]) => (
              <div key={k} className="rounded-lg border border-line bg-bg p-3">
                <p className="text-2xl font-bold text-white tabular-nums">{v}</p>
                <p className="label">{k}</p>
              </div>
            ))}
          </div>
          <div ref={feed} className="mt-4 h-56 overflow-y-auto rounded-lg border border-line bg-bg p-3 font-mono text-xs leading-6">
            {events.map((e, i) => (
              <div key={i} className={e.type === "error" ? "text-rose-400" : e.type === "status" ? "text-slate-400" : "text-slate-300"}>
                <span className="mr-2">{ICON[e.type]}</span>
                {e.type === "status" && e.message}
                {e.type === "page" && <>page <span className="text-white">{e.path}</span> · {e.title}</>}
                {e.type === "form" && <>form {e.method} <span className="text-white">{e.action}</span> on {e.pagePath}</>}
                {e.type === "api" && <>api <span className="text-accent">{e.method}</span> <span className="text-white">{e.path}</span> <span className="text-slate-500">← {e.trigger}</span></>}
                {e.type === "tool" && <>tool <span className="text-white">{e.name}</span> <SafetyBadge safety={e.safety} /></>}
                {e.type === "done" && `Done: ${e.manifest.tools.length} tools generated (${e.manifest.generatedBy})`}
                {e.type === "error" && e.message}
              </div>
            ))}
            {running && <div className="animate-pulse text-slate-500">…</div>}
          </div>
        </>
      )}
    </div>
  );
}
