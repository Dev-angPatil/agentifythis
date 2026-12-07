import { NextResponse } from "next/server";
import { publish } from "@/lib/repo";

export async function POST(_: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const m = publish((await ctx.params).id);
    return NextResponse.json({ ok: true, version: m.version });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}
