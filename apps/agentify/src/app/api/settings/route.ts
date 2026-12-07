import { NextResponse } from "next/server";
import { z } from "zod";
import { PROVIDERS, getLlmSettings, saveLlmSettings, type Provider } from "@/lib/llm";

export const dynamic = "force-dynamic";

export function GET() {
  const s = getLlmSettings();
  return NextResponse.json({
    providers: PROVIDERS,
    current: s ? { provider: s.provider, model: s.model, keyPreview: `${s.apiKey.slice(0, 6)}…${s.apiKey.slice(-4)}` } : null,
  });
}

export async function PUT(req: Request) {
  const b = z
    .object({ provider: z.enum(Object.keys(PROVIDERS) as [Provider, ...Provider[]]), model: z.string().optional(), apiKey: z.string().optional() })
    .safeParse(await req.json());
  if (!b.success) return NextResponse.json({ error: "Invalid settings" }, { status: 400 });
  saveLlmSettings(b.data);
  return NextResponse.json({ ok: true });
}
