import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getCustomer,
  customerCreditBalanceCents,
  customerCreditSales,
  customerPayments,
} from "@/lib/customers";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [customer, balance, creditSales, paymentHistory] = await Promise.all([
    getCustomer(params.id),
    customerCreditBalanceCents(params.id),
    customerCreditSales(params.id),
    customerPayments(params.id),
  ]);

  if (!customer) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ customer, balance, creditSales, paymentHistory }, {
    headers: { "Cache-Control": "no-store" },
  });
}
