import { NextResponse } from "next/server";
import { getSite } from "@/lib/repo";
import { startScan } from "@/lib/scanJobs";

export async function POST(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const s = getSite(id);
  if (!s) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ jobId: startScan(id, s.origin) });
}
