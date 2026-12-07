import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { Manifest } from "@agentify/core";
import { getSite, saveDraft } from "@/lib/repo";

/** Fallback for live demos: load the known-good Arch Store manifest without scanning. */
export async function POST(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const s = getSite(id);
  if (!s) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const raw = JSON.parse(fs.readFileSync(path.join(process.cwd(), "seed/arch-store.manifest.json"), "utf8"));
  saveDraft(id, Manifest.parse({ ...raw, site: { ...raw.site, id, origin: s.origin } }));
  return NextResponse.json({ ok: true });
}
