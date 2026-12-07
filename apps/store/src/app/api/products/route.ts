import { NextResponse, type NextRequest } from "next/server";
import { searchProducts } from "@/lib/store";

export function GET(req: NextRequest) {
  const s = req.nextUrl.searchParams;
  const max = s.get("maxPrice");
  const results = searchProducts({
    q: s.get("q") ?? undefined,
    category: s.get("category") ?? undefined,
    color: s.get("color") ?? undefined,
    maxPrice: max ? Number(max) : undefined,
    sort: s.get("sort") ?? undefined,
  });
  return NextResponse.json({ count: results.length, products: results });
}
