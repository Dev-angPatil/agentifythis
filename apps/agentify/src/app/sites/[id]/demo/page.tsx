"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { SiteData } from "@/components/types";
import { Wordmark } from "@/components/ui";

/** A framed live view of one page, with its address and a way to open it in a tab. */
function Frame({ url, title }: { url: string; title: string }) {
  return (
    <div className="overflow-hidden rounded-md border border-line">
      <div className="flex items-center justify-between gap-4 border-b border-line bg-panel px-4 py-2">
        <span className="truncate font-mono text-xs text-muted">{url}</span>
        <a href={url} target="_blank" className="shrink-0 text-xs font-medium underline underline-offset-4">Open in new tab</a>
      </div>
      <iframe src={url} title={title} className="block h-[640px] w-full bg-bg" />
    </div>
  );
}

export default function DemoPage() {
  const { id } = useParams<{ id: string }>();
  const [site, setSite] = useState<SiteData | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    fetch(`/api/sites/${id}`).then((r) => (r.ok ? r.json() : null)).then((d) => (d ? setSite(d) : setMissing(true)));
  }, [id]);

  if (missing)
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <p className="text-lg font-medium">This site hasn&apos;t been agentified yet.</p>
        <p className="hint mt-2">Add your LLM key and agentify it on the start page, then come back here.</p>
        <Link href="/" className="btn mt-6">Go to the start page</Link>
      </div>
    );
  if (!site) return <p className="p-10 text-muted">Loading…</p>;
  const live = !!site.published;

  return (
    <div className="mx-auto max-w-6xl px-6 pb-24 pt-8">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line pb-5">
        <Wordmark />
        <span className="text-line">/</span>
        <span className="font-medium">{site.name}</span>
        <Link href={`/sites/${id}`} className="btn-ghost ml-auto">Open dashboard</Link>
      </header>

      <section className="mt-10">
        <h1 className="text-2xl font-semibold tracking-tight">The website people use</h1>
        <p className="hint mt-1 max-w-2xl">{site.name} as a person sees it: pages, menus, buttons and a checkout. An AI agent would have to read all of this HTML and guess where to click.</p>
        <div className="mt-5"><Frame url={site.origin} title={`${site.name} website`} /></div>
      </section>

      <section className="mt-16">
        <h1 className="text-2xl font-semibold tracking-tight">The same site for AI agents</h1>
        {live ? (
          <>
            <p className="hint mt-1 max-w-2xl">
              What AgentifyThis published at <code className="font-mono text-ink">/agents</code> on the store&apos;s own domain: a short guide and {site.published!.tools.filter((t) => t.enabled).length} tools
              agents call directly over MCP or HTTP, each with its safety level.
            </p>
            <div className="mt-5"><Frame url={`${site.origin}/agents`} title={`${site.name} agent interface`} /></div>
          </>
        ) : (
          <div className="mt-5 rounded-md border border-dashed border-line p-10 text-center">
            <p className="text-sm text-muted">No agent view yet. Agentify the store and publish its tools to create it.</p>
            <Link href="/" className="btn mt-4">Go to the start page</Link>
          </div>
        )}
      </section>
    </div>
  );
}
