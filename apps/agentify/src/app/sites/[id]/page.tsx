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
import { CopyBox, Logo } from "@/components/ui";

const TABS = ["Tools", "Agents & keys", "Activity", "Before / after", "Install"] as const;

function Dashboard() {
  const { id } = useParams<{ id: string }>();
  const autoScan = useSearchParams().get("scan") === "1";
  const [site, setSite] = useState<SiteData | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Tools");
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);

  const load = useCallback(() => fetch(`/api/sites/${id}`).then((r) => r.json()).then(setSite), [id]);
  useEffect(() => { load(); }, [load]);

  // Live feed: audit log + pending approvals.
  useEffect(() => {
    const es = new EventSource(`/api/sites/${id}/events`);
    es.addEventListener("audit", (m) => setAudit((prev) => [...prev, ...JSON.parse((m as MessageEvent).data)].slice(-200)));
    es.addEventListener("approvals", (m) => setApprovals(JSON.parse((m as MessageEvent).data)));
    return () => es.close();
  }, [id]);
  useEffect(() => { document.title = approvals.length ? `(${approvals.length}) ⚠ Approval needed` : "AgentifyThis"; }, [approvals.length]);

  if (!site) return <p className="p-10 text-slate-500">Loading…</p>;
  const agentsUrl = `${site.origin}/agents`;
  const live = !!site.published;

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <ApprovalModal approvals={approvals} />
      <header className="flex items-center gap-4">
        <Link href="/"><Logo /></Link>
        <span className="text-slate-600">/</span>
        <span className="font-medium text-white">{site.name}</span>
        <span className="text-sm text-slate-500">{site.origin}</span>
        <div className="ml-auto flex items-center gap-3">
          {live ? (
            <a href={agentsUrl} target="_blank" className="btn-ghost border-mint/40 text-mint">● Live v{site.published!.version}: {agentsUrl.replace(/^https?:\/\//, "")} ↗</a>
          ) : (
            <span className="text-sm text-slate-500">Not published</span>
          )}
          <Link href="/settings" className="btn-ghost">⚙</Link>
        </div>
      </header>

      <div className="mt-6"><ScanPanel siteId={id} autoStart={autoScan && !site.draft} onDone={load} /></div>

      <nav className="mt-8 flex gap-1 border-b border-line">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`-mb-px border-b-2 px-4 py-2 text-sm ${tab === t ? "border-accent text-white" : "border-transparent text-slate-500 hover:text-slate-300"}`}>
            {t}{t === "Activity" && audit.length > 0 && <span className="ml-1.5 rounded-full bg-accent/20 px-1.5 text-xs text-accent">{audit.length}</span>}
          </button>
        ))}
      </nav>

      <div className="mt-6">
        {tab === "Tools" && (site.draft
          ? <ToolsReview siteId={id} draft={site.draft} publishedVersion={site.published?.version ?? null} onPublished={load} />
          : <p className="text-slate-500">Scan the site to generate tools.</p>)}
        {tab === "Agents & keys" && <KeysPanel siteId={id} agentsUrl={agentsUrl} />}
        {tab === "Activity" && <ActivityPanel rows={audit} />}
        {tab === "Before / after" && (live ? <ComparePanel siteId={id} /> : <p className="text-slate-500">Publish first.</p>)}
        {tab === "Install" && (
          <div className="card space-y-5 p-5">
            <p className="text-sm text-slate-400">Add one rewrite so <code>/agents</code> is served from your own domain. Agents discover it via the link tag or <code>/llms.txt</code>.</p>
            <CopyBox label="Next.js: next.config.ts" text={`async rewrites() {\n  return [\n    { source: "/agents", destination: "${typeof window !== "undefined" ? window.location.origin : ""}/gateway/${id}" },\n    { source: "/agents/:path*", destination: "${typeof window !== "undefined" ? window.location.origin : ""}/gateway/${id}/:path*" },\n  ];\n}`} />
            <CopyBox label="nginx" text={`location /agents {\n  proxy_pass ${typeof window !== "undefined" ? window.location.origin : ""}/gateway/${id};\n  proxy_set_header X-Forwarded-Host $host;\n}`} />
            <CopyBox label="Discovery: add to your <head>" text={`<link rel="alternate" type="text/markdown" title="Agent interface" href="/agents">`} />
          </div>
        )}
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense><Dashboard /></Suspense>;
}
