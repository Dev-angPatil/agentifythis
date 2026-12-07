import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";
import { getSetting } from "./repo";

export { PROVIDERS, type Provider } from "./providers";
import { PROVIDERS, type Provider } from "./providers";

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

/** The model for a scan: the key sent with the request, else one configured on the server (env vars, for local dev). */
export function getModel(s: LlmSettings | null = getLlmSettings()): LanguageModel | null {
  if (!s) return null;
  switch (s.provider) {
    case "anthropic": return createAnthropic({ apiKey: s.apiKey })(s.model);
    case "openai": return createOpenAI({ apiKey: s.apiKey })(s.model);
    case "google": return createGoogleGenerativeAI({ apiKey: s.apiKey })(s.model);
    case "groq": return createOpenAI({ apiKey: s.apiKey, baseURL: "https://api.groq.com/openai/v1" }).chat(s.model);
    case "openrouter": return createOpenAI({ apiKey: s.apiKey, baseURL: "https://openrouter.ai/api/v1" }).chat(s.model);
  }
}
