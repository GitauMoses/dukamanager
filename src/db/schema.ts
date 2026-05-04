import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  date,
  jsonb,
  pgEnum,
  primaryKey,
  check,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// ────────────────────────────────────────────────────────────────────────────
// Enums
// ────────────────────────────────────────────────────────────────────────────

export const unitTypeEnum = pgEnum("unit_type", ["each", "repack", "loose_pack"]);

export const stockReasonEnum = pgEnum("stock_reason", [
  "purchase",
  "sale",
  "family_consumption",
  "repack_in",
  "repack_out",
  "adjustment",
  "expiry_writeoff",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "paid",
  "partial",
  "credit_unpaid",
]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "cash",
  "mpesa_pochi",
  "credit",
]);

export const confirmationSourceEnum = pgEnum("confirmation_source", [
  "manual",
  "sms_listener",
  "cash",
]);

export const agentTxTypeEnum = pgEnum("agent_tx_type", ["deposit", "withdrawal"]);

export const syncStatusEnum = pgEnum("sync_status", ["success", "conflict", "error"]);

// ────────────────────────────────────────────────────────────────────────────
// Users
// ────────────────────────────────────────────────────────────────────────────

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ────────────────────────────────────────────────────────────────────────────
// Products
// ────────────────────────────────────────────────────────────────────────────

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sku: text("sku").notNull().unique(),
    name: text("name").notNull(),
    barcode: text("barcode").unique(),
    category: text("category").notNull(),
    unitType: unitTypeEnum("unit_type").notNull(),
    costCents: integer("cost_cents").notNull().default(0),
    priceCents: integer("price_cents").notNull().default(0),
    stockQty: integer("stock_qty").notNull().default(0),
    lowStockThreshold: integer("low_stock_threshold"),
    expiryTracking: boolean("expiry_tracking").notNull().default(false),
    isArchived: boolean("is_archived").notNull().default(false),
    parentProductId: uuid("parent_product_id"),
    repackWeightGrams: integer("repack_weight_grams"),
    piecesPerPack: integer("pieces_per_pack"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    nameIdx: index("products_name_idx").on(t.name),
    categoryIdx: index("products_category_idx").on(t.category),
    parentIdx: index("products_parent_idx").on(t.parentProductId),
  })
);

export const productBatches = pgTable("product_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  qtyReceived: integer("qty_received").notNull(),
  qtyRemaining: integer("qty_remaining").notNull(),
  expiryDate: date("expiry_date").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
});

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    delta: integer("delta").notNull(),
    reason: stockReasonEnum("reason").notNull(),
    referenceId: uuid("reference_id"),
    costCentsAtTime: integer("cost_cents_at_time").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    productIdx: index("stock_movements_product_idx").on(t.productId),
    createdAtIdx: index("stock_movements_created_at_idx").on(t.createdAt),
  })
);

// ────────────────────────────────────────────────────────────────────────────
// Purchases
// ────────────────────────────────────────────────────────────────────────────

export const purchases = pgTable("purchases", {
  id: uuid("id").primaryKey().defaultRandom(),
  supplierName: text("supplier_name"),
  totalCostCents: integer("total_cost_cents").notNull(),
  paidAt: timestamp("paid_at", { withTimezone: true }).notNull().defaultNow(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const purchaseItems = pgTable("purchase_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  purchaseId: uuid("purchase_id")
    .notNull()
    .references(() => purchases.id, { onDelete: "cascade" }),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "restrict" }),
  qty: integer("qty").notNull(),
  unitCostCents: integer("unit_cost_cents").notNull(),
  expiryDate: date("expiry_date"),
});

// ────────────────────────────────────────────────────────────────────────────
// Repacks
// ────────────────────────────────────────────────────────────────────────────

export const repacks = pgTable("repacks", {
  id: uuid("id").primaryKey().defaultRandom(),
  parentProductId: uuid("parent_product_id")
    .notNull()
    .references(() => products.id, { onDelete: "restrict" }),
  parentQtyConsumed: integer("parent_qty_consumed").notNull(),
  parentCostCents: integer("parent_cost_cents").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const repackOutputs = pgTable("repack_outputs", {
  id: uuid("id").primaryKey().defaultRandom(),
  repackId: uuid("repack_id")
    .notNull()
    .references(() => repacks.id, { onDelete: "cascade" }),
  childProductId: uuid("child_product_id")
    .notNull()
    .references(() => products.id, { onDelete: "restrict" }),
  qtyProduced: integer("qty_produced").notNull(),
  costCentsPerUnit: integer("cost_cents_per_unit").notNull(),
});

// ────────────────────────────────────────────────────────────────────────────
// Customers
// ────────────────────────────────────────────────────────────────────────────

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    alias: text("alias"),
    nationalId: text("national_id"),
    phones: jsonb("phones").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    isCreditCustomer: boolean("is_credit_customer").notNull().default(false),
    isMpesaCustomer: boolean("is_mpesa_customer").notNull().default(false),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    nameTrgmIdx: index("customers_name_trgm_idx")
      .using("gin", sql`${t.name} gin_trgm_ops`),
    aliasTrgmIdx: index("customers_alias_trgm_idx")
      .using("gin", sql`${t.alias} gin_trgm_ops`),
    nationalIdIdx: index("customers_national_id_idx").on(t.nationalId),
  })
);

// ────────────────────────────────────────────────────────────────────────────
// Sales
// ────────────────────────────────────────────────────────────────────────────

export const sales = pgTable(
  "sales",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id").notNull().unique(),
    customerId: uuid("customer_id").references(() => customers.id, {
      onDelete: "set null",
    }),
    subtotalCents: integer("subtotal_cents").notNull(),
    totalCents: integer("total_cents").notNull(),
    costBasisCents: integer("cost_basis_cents").notNull(),
    expectedProfitCents: integer("expected_profit_cents").notNull(),
    paymentStatus: paymentStatusEnum("payment_status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    syncedAt: timestamp("synced_at", { withTimezone: true }),
    createdByDevice: text("created_by_device"),
  },
  (t) => ({
    customerIdx: index("sales_customer_idx").on(t.customerId),
    createdAtIdx: index("sales_created_at_idx").on(t.createdAt),
    statusIdx: index("sales_status_idx").on(t.paymentStatus),
  })
);

export const saleItems = pgTable(
  "sale_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    saleId: uuid("sale_id")
      .notNull()
      .references(() => sales.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    qty: integer("qty").notNull(),
    unitPriceCents: integer("unit_price_cents").notNull(),
    unitCostCents: integer("unit_cost_cents").notNull(),
    lineTotalCents: integer("line_total_cents").notNull(),
  },
  (t) => ({
    saleIdx: index("sale_items_sale_idx").on(t.saleId),
    productIdx: index("sale_items_product_idx").on(t.productId),
  })
);

// ────────────────────────────────────────────────────────────────────────────
// Payments
// ────────────────────────────────────────────────────────────────────────────

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    saleId: uuid("sale_id").references(() => sales.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id").references(() => customers.id, {
      onDelete: "set null",
    }),
    method: paymentMethodEnum("method").notNull(),
    amountCents: integer("amount_cents").notNull(),
    mpesaCode: text("mpesa_code"),
    mpesaSenderPhone: text("mpesa_sender_phone"),
    mpesaSenderName: text("mpesa_sender_name"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    confirmationSource: confirmationSourceEnum("confirmation_source"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    saleIdx: index("payments_sale_idx").on(t.saleId),
    customerIdx: index("payments_customer_idx").on(t.customerId),
    mpesaCodeIdx: index("payments_mpesa_code_idx").on(t.mpesaCode),
  })
);

// ────────────────────────────────────────────────────────────────────────────
// Family consumption
// ────────────────────────────────────────────────────────────────────────────

export const familyConsumptions = pgTable("family_consumptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  consumedBy: text("consumed_by").notNull(),
  subtotalCents: integer("subtotal_cents").notNull(),
  costBasisCents: integer("cost_basis_cents").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const familyConsumptionItems = pgTable("family_consumption_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  consumptionId: uuid("consumption_id")
    .notNull()
    .references(() => familyConsumptions.id, { onDelete: "cascade" }),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "restrict" }),
  qty: integer("qty").notNull(),
  unitPriceCents: integer("unit_price_cents").notNull(),
  unitCostCents: integer("unit_cost_cents").notNull(),
  lineTotalCents: integer("line_total_cents").notNull(),
});

// ────────────────────────────────────────────────────────────────────────────
// M-PESA agent
// ────────────────────────────────────────────────────────────────────────────

export const mpesaAgentTransactions = pgTable(
  "mpesa_agent_transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: agentTxTypeEnum("type").notNull(),
    customerId: uuid("customer_id").references(() => customers.id, {
      onDelete: "set null",
    }),
    customerPhone: text("customer_phone").notNull(),
    customerNameSnapshot: text("customer_name_snapshot").notNull(),
    amountCents: integer("amount_cents").notNull(),
    mpesaCode: text("mpesa_code"),
    commissionCents: integer("commission_cents").notNull().default(0),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    customerIdx: index("agent_tx_customer_idx").on(t.customerId),
    createdAtIdx: index("agent_tx_created_at_idx").on(t.createdAt),
  })
);

// ────────────────────────────────────────────────────────────────────────────
// Cash reconciliations
// ────────────────────────────────────────────────────────────────────────────

export const cashReconciliations = pgTable("cash_reconciliations", {
  id: uuid("id").primaryKey().defaultRandom(),
  businessDate: date("business_date").notNull().unique(),
  expectedTillCashCents: integer("expected_till_cash_cents").notNull(),
  actualTillCashCents: integer("actual_till_cash_cents").notNull(),
  expectedPochiCents: integer("expected_pochi_cents").notNull(),
  actualPochiCents: integer("actual_pochi_cents").notNull(),
  expectedAgentFloatCents: integer("expected_agent_float_cents").notNull(),
  actualAgentFloatCents: integer("actual_agent_float_cents").notNull(),
  expectedAgentTillCents: integer("expected_agent_till_cents").notNull(),
  actualAgentTillCents: integer("actual_agent_till_cents").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ────────────────────────────────────────────────────────────────────────────
// App settings (singleton)
// ────────────────────────────────────────────────────────────────────────────

export const appSettings = pgTable(
  "app_settings",
  {
    id: integer("id").primaryKey().default(1),
    shopName: text("shop_name").notNull().default("Duka"),
    pochiNumber: text("pochi_number").notNull().default(""),
    agentNumber: text("agent_number").notNull().default(""),
    agentStoreNumber: text("agent_store_number").notNull().default(""),
    lowStockAlertsEnabled: boolean("low_stock_alerts_enabled").notNull().default(true),
    expiryAlertDaysBefore: integer("expiry_alert_days_before").notNull().default(7),
  },
  (t) => ({
    singletonCheck: check("app_settings_singleton", sql`${t.id} = 1`),
  })
);

// ────────────────────────────────────────────────────────────────────────────
// Sync log
// ────────────────────────────────────────────────────────────────────────────

export const syncLog = pgTable("sync_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  deviceLabel: text("device_label").notNull(),
  clientId: uuid("client_id").notNull(),
  action: text("action").notNull(),
  status: syncStatusEnum("status").notNull(),
  payload: jsonb("payload"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ────────────────────────────────────────────────────────────────────────────
// Backup log
// ────────────────────────────────────────────────────────────────────────────

export const backupLog = pgTable("backup_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  destination: text("destination").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  status: text("status").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
