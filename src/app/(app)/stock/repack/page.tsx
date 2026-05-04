export const dynamic = "force-dynamic";

import { listProducts } from "@/lib/catalog";
import { RepackForm } from "./form";

export default async function RepackPage() {
  const products = await listProducts();
  const parents = products.filter((p) => p.unitType === "repack" && !p.parentProductId);
  const children = products.filter((p) => p.unitType === "repack" && p.parentProductId);
  return (
    <div className="pt-6 md:pt-12 max-w-3xl">
      <p className="text-[11px] uppercase tracking-[0.22em] text-muted mb-2">Stock</p>
      <h1 className="display text-5xl tracking-tightest mb-10">Repack.</h1>
      <RepackForm parents={parents} children={children} />
    </div>
  );
}
