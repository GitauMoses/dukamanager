/**
 * Sale write queue — persist sales to IndexedDB when offline,
 * flush them in order when connectivity returns.
 */
import { getDB, type PendingSale } from "./idb";

export async function enqueueSale(clientId: string, payload: unknown): Promise<void> {
  const db = await getDB();
  const entry: PendingSale = {
    clientId,
    payload,
    createdAt: Date.now(),
    attempts: 0,
  };
  await db.put("pending_sales", entry);
}

export async function getPendingSales(): Promise<PendingSale[]> {
  const db = await getDB();
  return db.getAllFromIndex("pending_sales", "by_createdAt");
}

export async function getPendingCount(): Promise<number> {
  const db = await getDB();
  return db.count("pending_sales");
}

export async function removeSale(clientId: string): Promise<void> {
  const db = await getDB();
  await db.delete("pending_sales", clientId);
}

export async function incrementAttempts(clientId: string, error: string): Promise<void> {
  const db = await getDB();
  const entry = await db.get("pending_sales", clientId);
  if (!entry) return;
  await db.put("pending_sales", { ...entry, attempts: entry.attempts + 1, lastError: error });
}
