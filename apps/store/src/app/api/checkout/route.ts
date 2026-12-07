import { NextResponse, type NextRequest } from "next/server";
import { checkout } from "@/lib/store";
import { cartIdFrom, fail, readBody } from "@/lib/http";

export async function POST(req: NextRequest) {
  try {
    const body = await readBody(req);
    const order = checkout({
      cartId: cartIdFrom(req, body) ?? "",
      name: body.name,
      email: body.email,
      address: body.address,
      placedBy: req.headers.get("x-agent-name") ?? "human",
    });
    const res = NextResponse.json(order, { status: 201 });
    res.cookies.delete("cartId");
    return res;
  } catch (e) {
    return fail(e);
  }
}
