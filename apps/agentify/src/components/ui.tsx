"use client";
import { useState } from "react";

export const SAFETY_STYLE = {
  read: "bg-emerald-500/10 text-emerald-300 ring-emerald-500/30",
  write: "bg-amber-500/10 text-amber-300 ring-amber-500/30",
  danger: "bg-rose-500/10 text-rose-300 ring-rose-500/30",
} as const;

export function SafetyBadge({ safety }: { safety: keyof typeof SAFETY_STYLE }) {
  return <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase ring-1 ${SAFETY_STYLE[safety]}`}>{safety}</span>;
}

export function CopyBox({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="group relative">
      {label && <p className="label mb-1">{label}</p>}
      <pre className="overflow-x-auto rounded-lg border border-line bg-bg p-3 pr-16 font-mono text-xs text-slate-300">{text}</pre>
      <button
        className="btn-ghost absolute right-2 top-[calc(50%+0.5rem)] -translate-y-1/2 py-0.5 text-xs"
        style={label ? {} : { top: "50%" }}
        onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1200); }}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export function Logo() {
  return (
    <span className="text-lg font-bold tracking-tight text-white">
      Agentify<span className="bg-gradient-to-r from-accent to-mint bg-clip-text text-transparent">This</span>
    </span>
  );
}
