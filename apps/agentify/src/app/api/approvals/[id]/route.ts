import { NextResponse } from "next/server";
import { decideApproval } from "@/lib/repo";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { decision } = (await req.json()) as { decision?: string };
  if (decision !== "approved" && decision !== "denied") return NextResponse.json({ error: "decision must be approved|denied" }, { status: 400 });
  decideApproval((await ctx.params).id, decision);
  return NextResponse.json({ ok: true });
}
