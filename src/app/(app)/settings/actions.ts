"use server";

import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appSettings } from "@/db/schema";
import { revalidateAppSettings } from "@/lib/settings";

const settingsSchema = z.object({
  shopName: z.string().min(1),
  pochiNumber: z.string().optional().transform((v) => v || ""),
  agentNumber: z.string().optional().transform((v) => v || ""),
  agentStoreNumber: z.string().optional().transform((v) => v || ""),
  lowStockAlertsEnabled: z.coerce.boolean().optional().default(true),
  expiryAlertDaysBefore: z.coerce.number().int().min(1).max(90).optional().default(7),
});

export async function saveSettings(formData: FormData) {
  const data = settingsSchema.parse(Object.fromEntries(formData.entries()));
  await db.update(appSettings).set(data).where(eq(appSettings.id, 1));
  revalidateAppSettings();
}
