/**
 * IndexedDB schema for Duka Manager offline mode.
 * Uses the `idb` typed wrapper.
 */
import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export interface PendingSale {
  clientId: string;       // UUID — idempotency key
  payload: unknown;       // the raw POST body sent to /api/sales/sync
  createdAt: number;      // Date.now()
  attempts: number;       // retry counter
  lastError?: string;
}

export interface CatalogCache {
  id: "catalog";
  products: unknown[];
  syncedAt: number;
}

interface DukaDB extends DBSchema {
  pending_sales: {
    key: string;         // clientId
    value: PendingSale;
    indexes: { by_createdAt: number };
  };
  catalog: {
    key: "catalog";
    value: CatalogCache;
  };
}

let _db: IDBPDatabase<DukaDB> | null = null;

export async function getDB(): Promise<IDBPDatabase<DukaDB>> {
  if (_db) return _db;
  _db = await openDB<DukaDB>("duka-manager", 1, {
    upgrade(db) {
      const salesStore = db.createObjectStore("pending_sales", { keyPath: "clientId" });
      salesStore.createIndex("by_createdAt", "createdAt");
      db.createObjectStore("catalog", { keyPath: "id" });
    },
  });
  return _db;
}
