import { listCategories, listProducts } from "@/lib/catalog";
import { NewProductForm } from "./form";

export default async function NewProductPage() {
  const [categories, parents] = await Promise.all([
    listCategories(),
    listProducts().then((ps) => ps.filter((p) => p.unitType === "repack")),
  ]);

  return (
    <div className="pt-6 md:pt-12 max-w-2xl">
      <p className="text-[11px] uppercase tracking-[0.22em] text-muted mb-2">Catalog</p>
      <h1 className="display text-5xl tracking-tightest mb-10">New product.</h1>
      <NewProductForm categories={categories} repackParents={parents} />
    </div>
  );
}
