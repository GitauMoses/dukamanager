import { auth } from "@/lib/auth";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [
    usersData, productsData, purchasesData, purchaseItemsData, repacks,
    repackOutputs, customersData, salesData, saleItemsData, paymentsData,
    familyData, familyItemsData, agentTx, reconciliations, settings, movements
  ] = await Promise.all([
    db.select().from(schema.users),
    db.select().from(schema.products),
    db.select().from(schema.purchases),
    db.select().from(schema.purchaseItems),
    db.select().from(schema.repacks),
    db.select().from(schema.repackOutputs),
    db.select().from(schema.customers),
    db.select().from(schema.sales),
    db.select().from(schema.saleItems),
    db.select().from(schema.payments),
    db.select().from(schema.familyConsumptions),
    db.select().from(schema.familyConsumptionItems),
    db.select().from(schema.mpesaAgentTransactions),
    db.select().from(schema.cashReconciliations),
    db.select().from(schema.appSettings),
    db.select().from(schema.stockMovements),
  ]);

  const backup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    tables: {
      users: usersData.map((u) => ({ ...u, passwordHash: "[REDACTED]" })),
      products: productsData,
      purchases: purchasesData,
      purchaseItems: purchaseItemsData,
      repacks,
      repackOutputs,
      customers: customersData,
      sales: salesData,
      saleItems: saleItemsData,
      payments: paymentsData,
      familyConsumptions: familyData,
      familyConsumptionItems: familyItemsData,
      mpesaAgentTransactions: agentTx,
      cashReconciliations: reconciliations,
      appSettings: settings,
      stockMovements: movements,
    },
  };

  const date = new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", "");
  return new NextResponse(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="dukamanager-backup-${date}.json"`,
    },
  });
}
