import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";
import { payments, sales } from "@/db/schema";
import { and, eq, gte, isNull, sql } from "drizzle-orm";

function parseMpesaSms(text: string) {
  // Standard Safaricom M-PESA format:
  // "RCX1A2B3C4 Confirmed. KES 1,500 received from JOHN DOE 0712345678 on 3/5/26..."
  const codeMatch = text.match(/^([A-Z0-9]{10})\s+Confirmed/i);
  const amountMatch = text.match(/KES\s?([\d,]+(?:\.\d{2})?)\s+received/i);
  const nameMatch = text.match(/received from\s+([A-Z\s]+?)\s+\d{10,}/i);
  const phoneMatch = text.match(/from\s+[A-Z\s]+\s+(\d{10,12})/i);
  if (!codeMatch || !amountMatch) return null;
  const amountCents = Math.round(Number(amountMatch[1].replace(",", "")) * 100);
  return {
    code: codeMatch[1],
    amountCents,
    senderName: nameMatch?.[1]?.trim() ?? null,
    senderPhone: phoneMatch?.[1] ?? null,
  };
}

export async function POST(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token || token !== process.env.SMS_LISTENER_TOKEN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { smsBody } = await req.json();
  if (!smsBody) return NextResponse.json({ error: "Missing smsBody" }, { status: 400 });

  const parsed = parseMpesaSms(smsBody);
  if (!parsed) return NextResponse.json({ error: "Could not parse SMS" }, { status: 422 });

  // Find an unconfirmed mpesa_pochi payment with the exact amount in the last 30 min
  const cutoff = new Date(Date.now() - 30 * 60 * 1000);
  const candidates = await db
    .select()
    .from(payments)
    .where(
      and(
        eq(payments.method, "mpesa_pochi"),
        isNull(payments.confirmedAt),
        eq(payments.amountCents, parsed.amountCents),
        gte(payments.createdAt, cutoff)
      )
    )
    .limit(5);

  if (candidates.length === 0) {
    return NextResponse.json({ matched: false, reason: "No matching payment found" });
  }

  if (candidates.length > 1) {
    // Ambiguous — store raw SMS for manual matching (simplified: log it)
    console.warn("[sms-ingest] Ambiguous match", parsed);
    return NextResponse.json({ matched: false, reason: "Ambiguous — manual match needed", candidates: candidates.length });
  }

  const payment = candidates[0];
  await db
    .update(payments)
    .set({
      confirmedAt: new Date(),
      confirmationSource: "sms_listener",
      mpesaCode: parsed.code,
      mpesaSenderName: parsed.senderName,
      mpesaSenderPhone: parsed.senderPhone,
    })
    .where(eq(payments.id, payment.id));

  // Flip sale to paid if fully covered
  if (payment.saleId) {
    const [sale] = await db.select().from(sales).where(eq(sales.id, payment.saleId)).limit(1);
    if (sale) {
      const [{ total }] = await db
        .select({ total: sql<number>`coalesce(sum(${payments.amountCents}),0)::int` })
        .from(payments)
        .where(and(eq(payments.saleId, sale.id), sql`${payments.confirmedAt} is not null`, sql`${payments.method} != 'credit'`));
      if (total >= sale.totalCents) {
        await db.update(sales).set({ paymentStatus: "paid" }).where(eq(sales.id, sale.id));
      }
    }
  }

  return NextResponse.json({ matched: true, paymentId: payment.id, code: parsed.code });
}
