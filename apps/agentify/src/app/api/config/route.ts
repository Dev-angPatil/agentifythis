import { NextResponse } from "next/server";
import { allowedOrigins } from "@/lib/demo";

export const dynamic = "force-dynamic";

/** Public config for the dashboard: the URL to prefill (the demo store on a hosted instance). */
export function GET() {
  return NextResponse.json({ demoUrl: allowedOrigins()[0] ?? null });
}
