import type { NextRequest } from "next/server";
import { addToCart, getCart, removeFromCart } from "@/lib/store";
import { cartIdFrom, fail, readBody, withCart } from "@/lib/http";

export function GET(req: NextRequest) {
  return withCart(getCart(cartIdFrom(req)));
}

export async function POST(req: NextRequest) {
  try {
    const body = await readBody(req);
    return withCart(addToCart(cartIdFrom(req, body), body.productId, Number(body.quantity || 1)));
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req: NextRequest) {
  const id = cartIdFrom(req);
  const productId = req.nextUrl.searchParams.get("productId");
  if (!id || !productId) return fail(new Error("cartId and productId required"));
  return withCart(removeFromCart(id, productId));
}
