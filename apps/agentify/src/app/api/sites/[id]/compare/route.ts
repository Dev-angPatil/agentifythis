import { NextResponse } from "next/server";
import { countTokens, renderAgentsMarkdown } from "@agentify/core";
import { getSite, publishedManifest } from "@/lib/repo";

export const dynamic = "force-dynamic";

/**
 * Before/after: what an agent must read to complete "buy the cheapest black chair".
 * Before = raw HTML of each page a browsing agent loads on that journey.
 * After  = the /agents guide (read once) + the JSON tool results it needs.
 */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const s = getSite(id);
  const m = publishedManifest(id);
  if (!s || !m) return NextResponse.json({ error: "Publish first" }, { status: 400 });

  const get = (p: string) => fetch(new URL(p, s.origin)).then((r) => r.text()).catch(() => "");
  const journey = ["/", "/search?q=black+chair", "/product/nord-bar-stool", "/cart", "/checkout"];
  const pages = await Promise.all(journey.map(async (p) => ({ path: p, tokens: countTokens(await get(p)) })));
  const guide = countTokens(renderAgentsMarkdown(m, `${s.origin}/agents`));
  const results = countTokens(await get("/api/products?q=black+chair&sort=price_asc")) + countTokens(await get("/api/products/nord-bar-stool"));
  const before = pages.reduce((a, p) => a + p.tokens, 0);
  const after = guide + results;
  return NextResponse.json({
    before: { tokens: before, pages },
    after: { tokens: after, guideTokens: guide, resultTokens: results },
    ratio: Math.round((before / Math.max(after, 1)) * 10) / 10,
  });
}
