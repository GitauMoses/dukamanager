import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { listCustomers } from "@/lib/customers";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const customers = await listCustomers();
  return NextResponse.json(customers, {
    headers: { "Cache-Control": "no-store" },
  });
}
