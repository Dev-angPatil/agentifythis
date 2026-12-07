/** LLM providers a scan can use. Shared by the server and the browser (no secrets here). */
export const PROVIDERS = {
  anthropic: { label: "Anthropic", defaultModel: "claude-sonnet-5-5", keyHint: "sk-ant-…" },
  openai: { label: "OpenAI", defaultModel: "gpt-4.1-mini", keyHint: "sk-…" },
  google: { label: "Google Gemini", defaultModel: "gemini-2.5-flash", keyHint: "AIza…" },
  groq: { label: "Groq", defaultModel: "llama-3.3-70b-versatile", keyHint: "gsk_…" },
  openrouter: { label: "OpenRouter", defaultModel: "openai/gpt-oss-120b:free", keyHint: "sk-or-…" },
} as const;
export type Provider = keyof typeof PROVIDERS;
export const PROVIDER_IDS = Object.keys(PROVIDERS) as [Provider, ...Provider[]];
