import { NextResponse } from "next/server";
import { Safety } from "@agentify/core";
import { z } from "zod";
import { revokeKey, updateKey } from "@/lib/repo";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const b = z.object({ scopes: z.array(Safety), spendLimit: z.number().min(0) }).safeParse(await req.json());
  if (!b.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  updateKey((await ctx.params).id, b.data.scopes, b.data.spendLimit);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_: Request, ctx: Ctx) {
  revokeKey((await ctx.params).id);
  return NextResponse.json({ ok: true });
}
