import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { desc } from "drizzle-orm";
import { db } from "@/db/client";
import { familyConsumptions } from "@/db/schema";
import { listProducts } from "@/lib/catalog";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [products, recent] = await Promise.all([
    listProducts(),
    db.select().from(familyConsumptions).orderBy(desc(familyConsumptions.createdAt)).limit(20),
  ]);
  return NextResponse.json({ products, recent }, { headers: { "Cache-Control": "no-store" } });
}
