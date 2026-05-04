export const dynamic = "force-dynamic";

import { listProducts } from "@/lib/catalog";
import { RestockForm } from "./form";

export default async function RestockPage() {
  const products = await listProducts();
  return (
    <div className="pt-6 md:pt-12 max-w-3xl">
      <p className="text-[11px] uppercase tracking-[0.22em] text-muted mb-2">Stock</p>
      <h1 className="display text-5xl tracking-tightest mb-10">Restock.</h1>
      <RestockForm products={products} />
    </div>
  );
}
