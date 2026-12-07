import { NextResponse, type NextRequest } from "next/server";
import { book } from "@/lib/store";
import { fail, readBody } from "@/lib/http";

export async function POST(req: NextRequest) {
  try {
    const b = await readBody(req);
    return NextResponse.json(book({ name: b.name, email: b.email, date: b.date, topic: b.topic }), { status: 201 });
  } catch (e) {
    return fail(e);
  }
}
