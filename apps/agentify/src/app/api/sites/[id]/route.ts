import { NextResponse } from "next/server";
import { Manifest } from "@agentify/core";
import { draftManifest, getSite, publishedManifest, saveDraft } from "@/lib/repo";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const s = getSite(id);
  if (!s) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ id: s.id, name: s.name, origin: s.origin, publishedAt: s.published_at, draft: draftManifest(id), published: publishedManifest(id) });
}

/** Save an edited draft manifest (from the review UI). Validated with Zod. */
export async function PUT(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const parsed = Manifest.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, { status: 400 });
  saveDraft(id, parsed.data);
  return NextResponse.json({ ok: true });
}
