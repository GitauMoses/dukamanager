import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { listProducts } from "@/lib/catalog";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const products = await listProducts();
  return NextResponse.json(products, {
    headers: { "Cache-Control": "s-maxage=300, stale-while-revalidate=600" },
  });
}
