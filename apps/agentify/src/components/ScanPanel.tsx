"use client";
import type { ScanEvent } from "@agentify/core";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { readLlm } from "./llmKey";
import { SafetyBadge } from "./ui";

export function ScanPanel({ siteId, autoStart, hasDraft, onDone }: { siteId: string; autoStart: boolean; hasDraft: boolean; onDone: () => void }) {
  const [events, setEvents] = useState<ScanEvent[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<"no-key" | string>("");
  const started = useRef(false);
  const feed = useRef<HTMLDivElement>(null);

  async function start() {
    setError("");
    const llm = readLlm();
    if (!llm) { setError("no-key"); return; }
    setEvents([]);
    setRunning(true);
    const res = await fetch(`/api/sites/${siteId}/scan`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ llm }) });
    const data = await res.json();
    if (!res.ok) { setError(data.error); setRunning(false); return; }
    const es = new EventSource(`/api/scan/${data.jobId}`);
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
  const stats = [["Pages", count("page")], ["Forms", count("form")], ["API endpoints", apiPaths.size], ["Tools", count("tool")]] as const;
  const showLog = running || events.length > 0;

  return (
    <section className="card">
      <div className="flex items-center justify-between gap-6 px-5 py-4">
        <div>
          <h2 className="font-semibold">Scan</h2>
          <p className="hint mt-0.5">
            {running ? "Crawling pages and recording the API calls behind search and the cart…"
              : hasDraft ? "Scanned. Rescan if the site has changed."
              : "Crawls the site and safely tries search and the cart. Never checks out, pays or deletes."}
          </p>
        </div>
        <button className={hasDraft && !running ? "btn-ghost" : "btn"} disabled={running} onClick={start}>{running ? "Scanning…" : hasDraft ? "Rescan" : "Start scan"}</button>
      </div>

      {error && (
        <p className="border-t border-line px-5 py-3 text-sm text-danger">
          {error === "no-key" ? <>Add your LLM key on the <Link href="/" className="underline underline-offset-4">start page</Link> before scanning.</> : error}
        </p>
      )}

      {showLog && (
        <div className="border-t border-line">
          <dl className="grid grid-cols-4 divide-x divide-line border-b border-line">
            {stats.map(([k, v]) => (
              <div key={k} className="px-5 py-3">
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="mt-0.5 text-2xl font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <div ref={feed} className="h-56 overflow-y-auto bg-panel px-5 py-3 font-mono text-xs leading-6">
            {events.map((e, i) => (
              <div key={i} className={e.type === "error" || (e.type === "status" && e.warning) ? "text-danger" : e.type === "status" || e.type === "done" ? "text-muted" : "text-ink"}>
                {e.type === "status" && e.message}
                {e.type === "page" && <><span className="text-muted">page </span>{e.path}</>}
                {e.type === "form" && <><span className="text-muted">form </span>{e.method} {e.action} <span className="text-muted">on {e.pagePath}</span></>}
                {e.type === "api" && <><span className="text-muted">api </span>{e.method} {e.path} <span className="text-muted">({e.trigger})</span></>}
                {e.type === "tool" && <span className="flex items-center gap-3"><span><span className="text-muted">tool </span>{e.name}</span><SafetyBadge safety={e.safety} /></span>}
                {e.type === "done" && `Done. ${e.manifest.tools.length} tools ready to review below.`}
                {e.type === "error" && e.message}
              </div>
            ))}
            {running && <div className="text-muted">…</div>}
          </div>
        </div>
      )}
    </section>
  );
}
