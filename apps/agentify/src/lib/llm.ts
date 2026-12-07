import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";
import { getSetting, setSetting } from "./repo";

export const PROVIDERS = {
  anthropic: { label: "Anthropic (Claude)", defaultModel: "claude-sonnet-5-5" },
  openai: { label: "OpenAI", defaultModel: "gpt-4.1-mini" },
  google: { label: "Google Gemini (free tier)", defaultModel: "gemini-2.5-flash" },
  groq: { label: "Groq (free tier)", defaultModel: "llama-3.3-70b-versatile" },
  openrouter: { label: "OpenRouter", defaultModel: "openai/gpt-oss-120b:free" },
} as const;
export type Provider = keyof typeof PROVIDERS;

export interface LlmSettings { provider: Provider; model: string; apiKey: string }

export function getLlmSettings(): LlmSettings | null {
  const provider = getSetting("llm.provider") as Provider | undefined;
  const apiKey = getSetting("llm.apiKey") ?? envKey(provider);
  if (!provider || !apiKey) {
    // Fall back to environment variables so `ANTHROPIC_API_KEY=… npm run dev` just works.
    for (const p of Object.keys(PROVIDERS) as Provider[]) {
      const k = envKey(p);
      if (k) return { provider: p, model: PROVIDERS[p].defaultModel, apiKey: k };
    }
    return null;
  }
  return { provider, apiKey, model: getSetting("llm.model") || PROVIDERS[provider].defaultModel };
}

function envKey(p?: Provider) {
  const env: Record<Provider, string | undefined> = {
    anthropic: process.env.ANTHROPIC_API_KEY,
    openai: process.env.OPENAI_API_KEY,
    google: process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? process.env.GEMINI_API_KEY,
    groq: process.env.GROQ_API_KEY,
    openrouter: process.env.OPENROUTER_API_KEY,
  };
  return p ? env[p] : undefined;
}

export function saveLlmSettings(s: Partial<LlmSettings>) {
  if (s.provider) setSetting("llm.provider", s.provider);
  if (s.model !== undefined) setSetting("llm.model", s.model);
  if (s.apiKey) setSetting("llm.apiKey", s.apiKey);
}

export function getModel(): LanguageModel | null {
  const s = getLlmSettings();
  if (!s) return null;
  switch (s.provider) {
    case "anthropic": return createAnthropic({ apiKey: s.apiKey })(s.model);
    case "openai": return createOpenAI({ apiKey: s.apiKey })(s.model);
    case "google": return createGoogleGenerativeAI({ apiKey: s.apiKey })(s.model);
    case "groq": return createOpenAI({ apiKey: s.apiKey, baseURL: "https://api.groq.com/openai/v1" }).chat(s.model);
    case "openrouter": return createOpenAI({ apiKey: s.apiKey, baseURL: "https://openrouter.ai/api/v1" }).chat(s.model);
  }
}
