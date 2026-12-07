import { NextResponse } from "next/server";
import { listOrders } from "@/lib/store";

export function GET() {
  return NextResponse.json({ orders: listOrders() });
}
