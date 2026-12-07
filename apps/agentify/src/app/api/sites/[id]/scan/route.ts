import { NextResponse } from "next/server";
import { z } from "zod";
import { getLlmSettings } from "@/lib/llm";
import { PROVIDERS, PROVIDER_IDS } from "@/lib/providers";
import { getSite } from "@/lib/repo";
import { startScan } from "@/lib/scanJobs";

/** The key comes from the browser with each scan; it is used for this scan only and never stored. */
const Body = z.object({ llm: z.object({ provider: z.enum(PROVIDER_IDS), apiKey: z.string().trim().min(8), model: z.string().trim().optional() }).optional() });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const s = getSite(id);
  if (!s) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const b = Body.safeParse(await req.json().catch(() => ({})));
  const sent = b.success ? b.data.llm : undefined;
  const llm = sent ? { provider: sent.provider, apiKey: sent.apiKey, model: sent.model || PROVIDERS[sent.provider].defaultModel } : getLlmSettings();
  if (!llm) return NextResponse.json({ error: "Add an LLM key before scanning." }, { status: 400 });
  return NextResponse.json({ jobId: startScan(id, s.origin, llm) });
}
