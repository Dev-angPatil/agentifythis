"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/ui";

interface SiteSummary { id: string; name: string; origin: string; published: boolean; hasDraft: boolean; published_at: string | null }

export default function Home() {
  const router = useRouter();
  const [url, setUrl] = useState("http://localhost:3001");
  const [name, setName] = useState("Arch Store");
  const [sites, setSites] = useState<SiteSummary[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { fetch("/api/sites").then((r) => r.json()).then(setSites); }, []);
  useEffect(() => { fetch("/api/config").then((r) => r.json()).then((c) => { if (c.demoUrl) setUrl(c.demoUrl); }); }, []);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/sites", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ origin: url, name }) });
    const data = await res.json();
    if (!res.ok) { setError(data.error); setBusy(false); return; }
    router.push(`/sites/${data.id}?scan=1`);
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <header className="flex items-center justify-between">
        <Logo />
        <Link href="/settings" className="btn-ghost">⚙ LLM settings</Link>
      </header>

      <section className="mt-20 text-center">
        <p className="label text-mint">Software built for agents</p>
        <h1 className="mt-4 text-5xl font-bold leading-tight text-white">
          Your website, <span className="bg-gradient-to-r from-accent to-mint bg-clip-text text-transparent">agent-ready</span> in 60 seconds.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-slate-400">
          Paste a URL. We scan it, turn its forms and APIs into tools, and publish an agent interface at <code className="text-slate-200">yoursite.com/agents</code>, with agent identity, permissions, spend limits and human approval built in.
        </p>
        <form onSubmit={go} className="card mx-auto mt-10 flex max-w-2xl flex-col gap-3 p-3 sm:flex-row">
          <input className="input flex-[2]" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://yoursite.com" aria-label="Site URL" />
          <input className="input flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Site name" aria-label="Site name" />
          <button className="btn whitespace-nowrap" disabled={busy}>{busy ? "Starting…" : "Agentify ⚡"}</button>
        </form>
        {error && <p className="mt-3 text-sm text-rose-400">{error}</p>}
      </section>

      {sites.length > 0 && (
        <section className="mt-16">
          <p className="label mb-3">Your sites</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {sites.map((s) => (
              <Link key={s.id} href={`/sites/${s.id}`} className="card flex items-center justify-between p-4 hover:border-slate-500">
                <div>
                  <p className="font-medium text-white">{s.name}</p>
                  <p className="text-xs text-slate-500">{s.origin}</p>
                </div>
                <span className={`text-xs ${s.published ? "text-mint" : "text-slate-500"}`}>{s.published ? "● live" : s.hasDraft ? "draft" : "not scanned"}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
