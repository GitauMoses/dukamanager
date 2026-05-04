import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { createSale } from "@/app/(app)/sell/actions";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const payload = await req.json();
    const result = await createSale(payload);
    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (err: unknown) {
    const e = err as Error;
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
