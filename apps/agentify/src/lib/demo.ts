/** ALLOWED_ORIGINS="https://store.example.com,…" locks a hosted instance to the demo site(s). Empty = no restriction. */
export function allowedOrigins(): string[] {
  return (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .flatMap((s) => { try { return [new URL(s).origin]; } catch { return []; } });
}
