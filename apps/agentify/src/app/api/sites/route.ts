import { NextResponse } from "next/server";
import { listSites, upsertSite } from "@/lib/repo";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(listSites().map(({ draft, manifest, ...s }) => ({ ...s, hasDraft: !!draft, published: !!manifest })));
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Register a site: { origin, name? }. The id (used in the install snippet) comes from the name, else the host. */
export async function POST(req: Request) {
  const { origin, name } = (await req.json()) as { origin?: string; name?: string };
  let url: URL;
  try { url = new URL(origin ?? ""); } catch { return NextResponse.json({ error: "Enter a full URL, e.g. http://localhost:3001" }, { status: 400 }); }
  const id = slug(name ?? "") || slug(`${url.hostname.replace(/^www\./, "")}-${url.port}`);
  upsertSite(id, name || url.hostname, url.origin);
  return NextResponse.json({ id });
}
