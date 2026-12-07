import { NextResponse, type NextRequest } from "next/server";
import { StoreError } from "./store";

/** Accepts JSON or classic form posts (progressive enhancement). */
export async function readBody(req: NextRequest): Promise<Record<string, string>> {
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const j = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(j).map(([k, v]) => [k, v == null ? "" : String(v)]));
  }
  const f = await req.formData().catch(() => null);
  return f ? Object.fromEntries([...f.entries()].map(([k, v]) => [k, String(v)])) : {};
}

export function cartIdFrom(req: NextRequest, body?: Record<string, string>) {
  return body?.cartId || req.nextUrl.searchParams.get("cartId") || req.cookies.get("cartId")?.value || undefined;
}

export function fail(e: unknown) {
  if (e instanceof StoreError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error(e);
  return NextResponse.json({ error: "Internal error" }, { status: 500 });
}

export function withCart<T extends { cartId: string }>(data: T, status = 200) {
  const res = NextResponse.json(data, { status });
  res.cookies.set("cartId", data.cartId, { path: "/", sameSite: "lax" });
  return res;
}
