"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { ActivityPanel } from "@/components/ActivityPanel";
import { ApprovalModal } from "@/components/ApprovalModal";
import { ComparePanel } from "@/components/ComparePanel";
import { KeysPanel } from "@/components/KeysPanel";
import { ScanPanel } from "@/components/ScanPanel";
import { ToolsReview } from "@/components/ToolsReview";
import type { Approval, AuditRow, SiteData } from "@/components/types";
import { CopyBox, Wordmark } from "@/components/ui";

const TABS = ["Tools", "Agent keys", "Activity", "Before / after", "Install"] as const;

function Dashboard() {
  const { id } = useParams<{ id: string }>();
  const autoScan = useSearchParams().get("scan") === "1";
  const [site, setSite] = useState<SiteData | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Tools");
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [origin, setOrigin] = useState("");

  const load = useCallback(() => fetch(`/api/sites/${id}`).then((r) => r.json()).then(setSite), [id]);
  useEffect(() => { load(); setOrigin(window.location.origin); }, [load]);

  // Live feed: audit log + pending approvals.
  useEffect(() => {
    const es = new EventSource(`/api/sites/${id}/events`);
    es.addEventListener("audit", (m) => setAudit((prev) => [...prev, ...JSON.parse((m as MessageEvent).data)].slice(-200)));
    es.addEventListener("approvals", (m) => setApprovals(JSON.parse((m as MessageEvent).data)));
    return () => es.close();
  }, [id]);
  useEffect(() => { document.title = approvals.length ? `(${approvals.length}) Approval needed · AgentifyThis` : "AgentifyThis"; }, [approvals.length]);

  if (!site) return <p className="p-10 text-muted">Loading…</p>;
  const agentsUrl = `${site.origin}/agents`;
  const live = !!site.published;

  return (
    <div className="mx-auto max-w-6xl px-6 pb-24 pt-8">
      <ApprovalModal approvals={approvals} />
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line pb-5">
        <Wordmark />
        <span className="text-line">/</span>
        <span className="font-medium">{site.name}</span>
        <span className="font-mono text-xs text-muted">{site.origin}</span>
        <div className="ml-auto flex items-center gap-5 text-sm">
          <Link href={`/sites/${id}/demo`} className="text-muted underline underline-offset-4 hover:text-ink">Website and agent view</Link>
          {live ? (
            <a href={agentsUrl} target="_blank" className="inline-flex items-center gap-2 font-medium underline underline-offset-4">
              <span className="h-2 w-2 rounded-full bg-read" aria-hidden />Published v{site.published!.version}: open /agents
            </a>
          ) : (
            <span className="text-muted">Not published yet</span>
          )}
        </div>
      </header>

      <div className="mt-8"><ScanPanel siteId={id} autoStart={autoScan && !site.draft} hasDraft={!!site.draft} onDone={load} /></div>

      <nav className="mt-10 flex gap-6 border-b border-line" aria-label="Sections">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} aria-current={tab === t ? "page" : undefined}
            className={`-mb-px border-b-2 pb-2.5 text-sm font-medium ${tab === t ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}>
            {t}{t === "Activity" && audit.length > 0 && <span className="ml-1.5 rounded-full bg-panel px-1.5 py-0.5 text-xs tabular-nums text-muted">{audit.length}</span>}
          </button>
        ))}
      </nav>

      <div className="mt-6">
        {tab === "Tools" && (site.draft
          ? <ToolsReview siteId={id} draft={site.draft} publishedVersion={site.published?.version ?? null} onPublished={load} />
          : <p className="hint">Tools appear here after the scan.</p>)}
        {tab === "Agent keys" && <KeysPanel siteId={id} agentsUrl={agentsUrl} />}
        {tab === "Activity" && <ActivityPanel rows={audit} />}
        {tab === "Before / after" && (live ? <ComparePanel siteId={id} /> : <p className="hint">Publish the tools first, then measure.</p>)}
        {tab === "Install" && (
          <div className="max-w-3xl space-y-6">
            <p className="hint">Site owners add one rewrite so <code className="font-mono text-ink">/agents</code> is served from their own domain. Agents find it through the link tag or <code className="font-mono text-ink">/llms.txt</code>.</p>
            <CopyBox label="Next.js (next.config.ts)" text={`async rewrites() {\n  return [\n    { source: "/agents", destination: "${origin}/gateway/${id}" },\n    { source: "/agents/:path*", destination: "${origin}/gateway/${id}/:path*" },\n  ];\n}`} />
            <CopyBox label="nginx" text={`location /agents {\n  proxy_pass ${origin}/gateway/${id};\n  proxy_set_header X-Forwarded-Host $host;\n}`} />
            <CopyBox label="Discovery tag for your <head>" text={`<link rel="alternate" type="text/markdown" title="Agent interface" href="/agents">`} />
          </div>
        )}
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense><Dashboard /></Suspense>;
}
