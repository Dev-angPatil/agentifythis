import { NextResponse } from "next/server";
import { getProduct } from "@/lib/store";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const p = getProduct((await ctx.params).id);
  return p ? NextResponse.json(p) : NextResponse.json({ error: "Product not found" }, { status: 404 });
}
