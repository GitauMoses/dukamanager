/** Centralized tag list so revalidations are easy to audit. */
export const CACHE_TAGS = {
  settings: "app-settings",
  catalog: "catalog",
  catalogProduct: (id: string) => `catalog:${id}`,
  customers: "customers",
  customer: (id: string) => `customer:${id}`,
  sales: "sales",
  payments: "payments",
  agentTx: "agent-tx",
  family: "family",
} as const;
