"use client";
import { useEffect, useState } from "react";
import type { Provider } from "@/lib/providers";

/** The judge's LLM key lives only in this browser and is sent along with each scan. */
export interface BrowserLlm { provider: Provider; apiKey: string }
const STORAGE = "agentify.llm";

export function readLlm(): BrowserLlm | null {
  try { return JSON.parse(localStorage.getItem(STORAGE) ?? "null"); } catch { return null; }
}

export function useLlmKey() {
  const [llm, setLlm] = useState<BrowserLlm | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { setLlm(readLlm()); setReady(true); }, []);
  return {
    llm, ready,
    save(v: BrowserLlm) { localStorage.setItem(STORAGE, JSON.stringify(v)); setLlm(v); },
    clear() { localStorage.removeItem(STORAGE); setLlm(null); },
  };
}
