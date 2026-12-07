"use client";
import Link from "next/link";
import { useState } from "react";

const SAFETY = {
  read: { label: "Read", color: "text-read" },
  write: { label: "Write", color: "text-write" },
  danger: { label: "Danger", color: "text-danger" },
} as const;

/** Safety level as a coloured dot plus the word, so it never relies on colour alone. */
export function SafetyBadge({ safety }: { safety: keyof typeof SAFETY }) {
  const s = SAFETY[safety];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${s.color}`}>
      <span className="h-2 w-2 rounded-full bg-current" aria-hidden />{s.label}
    </span>
  );
}

export function CopyBox({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      {label && <p className="label mb-1.5">{label}</p>}
      <div className="flex items-start gap-2 rounded-md border border-line bg-panel p-3">
        <pre className="min-w-0 flex-1 overflow-x-auto font-mono text-xs leading-5 text-ink">{text}</pre>
        <button className="btn-ghost shrink-0 py-1 text-xs" onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1200); }}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

export function Wordmark() {
  return <Link href="/" className="text-[15px] font-semibold tracking-tight text-ink">AgentifyThis</Link>;
}
