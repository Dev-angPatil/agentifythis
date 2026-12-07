"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLlmKey } from "@/components/llmKey";
import { Wordmark } from "@/components/ui";
import { PROVIDERS, PROVIDER_IDS, type Provider } from "@/lib/providers";

interface SiteSummary { id: string; name: string; origin: string; published: boolean; hasDraft: boolean }

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[2rem_1fr] gap-x-4 border-t border-line py-7">
      <span className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-medium ${done ? "bg-ink text-white" : "border border-line text-muted"}`}>
        {done ? <svg width="14" height="14" viewBox="0 0 16 16" aria-label="Done"><path d="M3 8.5l3.2 3L13 5" fill="none" stroke="currentColor" strokeWidth="2" /></svg> : n}
      </span>
      <div>
        <h2 className="text-base font-semibold leading-7">{title}</h2>
        <div className="mt-2">{children}</div>
      </div>
    </li>
  );
}

export default function Home() {
  const router = useRouter();
  const key = useLlmKey();
  const [editing, setEditing] = useState(false);
  const [provider, setProvider] = useState<Provider>("anthropic");
  const [apiKey, setApiKey] = useState("");
  const [url, setUrl] = useState("http://localhost:3001");
  const [demoUrl, setDemoUrl] = useState<string | null>(null);
  const [sites, setSites] = useState<SiteSummary[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { fetch("/api/sites").then((r) => r.json()).then(setSites); }, []);
  useEffect(() => { fetch("/api/config").then((r) => r.json()).then((c) => { if (c.demoUrl) { setUrl(c.demoUrl); setDemoUrl(c.demoUrl); } }); }, []);

  const hasKey = key.ready && !!key.llm && !editing;

  function saveKey(e: React.FormEvent) {
    e.preventDefault();
    if (apiKey.trim().length < 8) return;
    key.save({ provider, apiKey: apiKey.trim() });
    setApiKey("");
    setEditing(false);
  }

  async function agentify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    // The demo store must keep the id "arch-store": its /agents rewrite points there.
    const name = !demoUrl || url.replace(/\/$/, "") === demoUrl ? "Arch Store" : new URL(url).hostname;
    const res = await fetch("/api/sites", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ origin: url, name }) });
    const data = await res.json();
    if (!res.ok) { setError(data.error); setBusy(false); return; }
    router.push(`/sites/${data.id}?scan=1`);
  }

  return (
    <div className="mx-auto max-w-2xl px-6 pb-24 pt-10">
      <header className="flex items-center justify-between">
        <Wordmark />
        <a href="https://github.com/Dev-angPatil/agentifythis" className="text-sm text-muted hover:text-ink">Source on GitHub</a>
      </header>

      <section className="mt-16">
        <h1 className="text-[2.5rem] font-semibold leading-[1.1] tracking-tight">Give a website a front door for AI agents.</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
          AgentifyThis scans a site, turns what people can do there into tools, and publishes them at <code className="font-mono text-[0.95em] text-ink">/agents</code>.
          Agents then use the site directly, within the permissions and spend limits you set.
        </p>
      </section>

      <ol className="mt-12 border-b border-line">
        <Step n={1} title="Add your LLM key" done={hasKey}>
          {hasKey ? (
            <div className="flex items-center gap-3 text-sm">
              <span className="text-muted">{PROVIDERS[key.llm!.provider].label} key ending in <span className="font-mono text-ink">{key.llm!.apiKey.slice(-4)}</span></span>
              <button className="text-sm font-medium underline underline-offset-4" onClick={() => { setProvider(key.llm!.provider); setEditing(true); }}>Change</button>
            </div>
          ) : (
            <>
              <p className="hint">Required. The LLM writes the tool names and descriptions agents read. Your key stays in this browser and is only sent with your own scans.</p>
              <form onSubmit={saveKey} className="mt-4 flex flex-col gap-2 sm:flex-row">
                <select className="input sm:w-44" value={provider} onChange={(e) => setProvider(e.target.value as Provider)} aria-label="Provider">
                  {PROVIDER_IDS.map((p) => <option key={p} value={p}>{PROVIDERS[p].label}</option>)}
                </select>
                <input className="input flex-1 font-mono" type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={PROVIDERS[provider].keyHint} aria-label="API key" />
                <button className="btn" disabled={apiKey.trim().length < 8}>Save key</button>
              </form>
              {editing && <button className="mt-2 text-sm text-muted underline underline-offset-4" onClick={() => setEditing(false)}>Cancel</button>}
            </>
          )}
        </Step>

        <Step n={2} title={demoUrl ? "Agentify the demo store" : "Agentify a site"}>
          <p className="hint">
            {demoUrl ? <>The scan crawls <a href={demoUrl} target="_blank" className="text-ink underline underline-offset-4">Arch Store</a>, a sample furniture shop, and safely tries search and add-to-cart. It never checks out. Takes about a minute.</> : "Enter the site's URL. The scan never checks out, pays or deletes anything."}
          </p>
          <form onSubmit={agentify} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input className="input flex-1 font-mono" value={url} onChange={(e) => setUrl(e.target.value)} readOnly={!!demoUrl} aria-label="Site URL" />
            <button className="btn" disabled={!hasKey || busy}>{busy ? "Starting…" : "Agentify"}</button>
          </form>
          {!hasKey && key.ready && <p className="mt-2 text-sm text-muted">Add your LLM key first.</p>}
          {error && <p className="mt-2 text-sm text-danger">{error}</p>}
        </Step>

        <Step n={3} title="Connect an agent">
          <p className="hint">After you publish, issue an agent key with a spend limit and connect Claude Code with one command. Purchases over the limit wait for your approval.</p>
        </Step>
      </ol>

      {sites.length > 0 && (
        <section className="mt-14">
          <h2 className="text-sm font-semibold">Sites</h2>
          <ul className="mt-3 divide-y divide-line rounded-md border border-line">
            {sites.map((s) => (
              <li key={s.id}>
                <Link href={`/sites/${s.id}/demo`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-panel">
                  <span>
                    <span className="block text-sm font-medium">{s.name}</span>
                    <span className="block text-sm text-muted">{s.published ? "See the website and its agent view" : "See the website. The agent view appears once it's published."}</span>
                  </span>
                  <span className="shrink-0 text-sm font-medium underline underline-offset-4">View</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
