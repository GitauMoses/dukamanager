/**
 * Background sync — flushes pending_sales to /api/sales/sync.
 * Call `syncPendingSales()` on app mount and on `online` event.
 * Emits a custom DOM event "duka:sync-change" so UI can react.
 */
import { getPendingSales, removeSale, incrementAttempts } from "./queue";

const MAX_ATTEMPTS = 5;
const BACKOFF_BASE_MS = 2000; // 2s, 4s, 8s, 16s, 32s

function backoffMs(attempt: number) {
  return Math.min(BACKOFF_BASE_MS * 2 ** attempt, 60_000);
}

function emitSyncChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("duka:sync-change"));
  }
}

let syncing = false;

export async function syncPendingSales(): Promise<void> {
  if (syncing || !navigator.onLine) return;
  syncing = true;

  try {
    const sales = await getPendingSales();
    for (const sale of sales) {
      if (sale.attempts >= MAX_ATTEMPTS) continue; // give up after 5 tries

      // exponential back-off: skip if not enough time has passed
      if (sale.attempts > 0) {
        const wait = backoffMs(sale.attempts - 1);
        if (Date.now() - sale.createdAt < wait) continue;
      }

      try {
        const res = await fetch("/api/sales/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sale.payload),
        });
        if (res.ok) {
          await removeSale(sale.clientId);
          emitSyncChange();
        } else {
          const text = await res.text().catch(() => res.status.toString());
          await incrementAttempts(sale.clientId, text);
          emitSyncChange();
        }
      } catch (err) {
        await incrementAttempts(sale.clientId, String(err));
        emitSyncChange();
      }
    }
  } finally {
    syncing = false;
  }
}

/** Call once at app shell mount to register online listener. */
export function registerSyncListener() {
  if (typeof window === "undefined") return;
  window.addEventListener("online", () => {
    syncPendingSales().catch(console.error);
  });
  // Also attempt immediately (handles page reload while back online)
  syncPendingSales().catch(console.error);
}
