import { NextResponse } from "next/server";
import { Safety } from "@agentify/core";
import { z } from "zod";
import { createKey, listKeys } from "@/lib/repo";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, ctx: Ctx) {
  return NextResponse.json(listKeys((await ctx.params).id).map((k) => ({ ...k, scopes: JSON.parse(k.scopes) })));
}

const Body = z.object({
  agentName: z.string().min(1),
  onBehalfOf: z.string().min(1),
  scopes: z.array(Safety).min(1),
  spendLimit: z.number().min(0).default(0),
});

export async function POST(req: Request, ctx: Ctx) {
  const b = Body.safeParse(await req.json());
  if (!b.success) return NextResponse.json({ error: "agentName, onBehalfOf and at least one scope are required" }, { status: 400 });
  return NextResponse.json(createKey((await ctx.params).id, b.data.agentName, b.data.onBehalfOf, b.data.scopes, b.data.spendLimit));
}
