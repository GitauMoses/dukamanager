export const dynamic = "force-dynamic";

import { desc } from "drizzle-orm";
import { db } from "@/db/client";
import { familyConsumptions } from "@/db/schema";
import { listProducts } from "@/lib/catalog";
import { formatKES } from "@/lib/money";
import { fmtNairobi } from "@/lib/dates";
import { FamilyForm } from "./family-form";

export default async function FamilyPage() {
  const [products, recent] = await Promise.all([
    listProducts(),
    db.select().from(familyConsumptions).orderBy(desc(familyConsumptions.createdAt)).limit(20),
  ]);

  return (
    <div className="pt-6 md:pt-12 space-y-12 max-w-3xl">
      <div>
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted mb-2">Household</p>
        <h1 className="display text-5xl tracking-tightest">Family use.</h1>
        <p className="text-sm text-muted mt-2">Records stock deduction and cost. No revenue tracked.</p>
      </div>

      <FamilyForm products={products} />

      {/* Recent */}
      {recent.length > 0 && (
        <section className="space-y-4">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Recent</p>
          <div className="hairline-t">
            {recent.map((fc) => (
              <div key={fc.id} className="flex items-center justify-between hairline-b py-4">
                <div>
                  <p className="text-sm font-medium">{fc.consumedBy}</p>
                  {fc.note && <p className="text-xs text-muted">{fc.note}</p>}
                  <p className="text-xs text-muted">{fmtNairobi(fc.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className="num text-sm">{formatKES(fc.subtotalCents)}</p>
                  <p className="num text-xs text-muted">cost: {formatKES(fc.costBasisCents)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
