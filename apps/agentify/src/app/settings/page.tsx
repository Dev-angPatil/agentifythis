"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "@/components/ui";

type Providers = Record<string, { label: string; defaultModel: string }>;

export default function Settings() {
  const [providers, setProviders] = useState<Providers>({});
  const [current, setCurrent] = useState<{ provider: string; model: string; keyPreview: string } | null>(null);
  const [provider, setProvider] = useState("anthropic");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [msg, setMsg] = useState("");

  const load = () =>
    fetch("/api/settings").then((r) => r.json()).then((d) => {
      setProviders(d.providers);
      setCurrent(d.current);
      if (d.current) { setProvider(d.current.provider); setModel(d.current.model); }
    });
  useEffect(() => { load(); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ provider, model: model || providers[provider]?.defaultModel, apiKey: apiKey || undefined }) });
    setMsg(res.ok ? "Saved ✓" : "Failed to save");
    setApiKey("");
    load();
  }

  return (
    <div className="mx-auto max-w-xl px-6 py-10">
      <Link href="/"><Logo /></Link>
      <h1 className="mt-10 text-2xl font-semibold text-white">LLM settings</h1>
      <p className="mt-2 text-sm text-slate-400">
        Optional. Without a key, AgentifyThis uses built-in heuristics. With a key, an LLM rewrites tool names and descriptions and can tighten safety labels. Keys are stored locally in SQLite and never leave this machine except to call your provider.
      </p>
      {current && <p className="mt-4 text-sm text-mint">Active: {providers[current.provider]?.label} · {current.model} · {current.keyPreview}</p>}
      <form onSubmit={save} className="card mt-6 space-y-4 p-5">
        <label className="block"><span className="label">Provider</span>
          <select className="input mt-1" value={provider} onChange={(e) => { setProvider(e.target.value); setModel(""); }}>
            {Object.entries(providers).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </label>
        <label className="block"><span className="label">Model</span>
          <input className="input mt-1" value={model} onChange={(e) => setModel(e.target.value)} placeholder={providers[provider]?.defaultModel} />
        </label>
        <label className="block"><span className="label">API key</span>
          <input className="input mt-1" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={current ? "Leave blank to keep the current key" : "sk-…"} />
        </label>
        <div className="flex items-center gap-3"><button className="btn">Save</button><span className="text-sm text-mint">{msg}</span></div>
      </form>
    </div>
  );
}
