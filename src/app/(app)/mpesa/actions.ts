"use server";

import { revalidateTag } from "next/cache";
import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { mpesaAgentTransactions, customers } from "@/db/schema";
import { CACHE_TAGS } from "@/lib/cache-tags";

const txSchema = z.object({
  type: z.enum(["deposit", "withdrawal"]),
  customerPhone: z.string().min(1),
  customerName: z.string().min(1),
  customerId: z.string().uuid().optional().nullable(),
  amountCents: z.coerce.number().int().positive(),
  mpesaCode: z.string().optional().transform((v) => v || null),
  note: z.string().optional().transform((v) => v || null),
});

export async function recordAgentTransaction(payload: unknown) {
  const data = txSchema.parse(payload);
  await db.insert(mpesaAgentTransactions).values({
    type: data.type,
    customerId: data.customerId ?? null,
    customerPhone: data.customerPhone,
    customerNameSnapshot: data.customerName,
    amountCents: data.amountCents,
    mpesaCode: data.mpesaCode,
    note: data.note,
  });
  revalidateTag(CACHE_TAGS.agentTx);
}
