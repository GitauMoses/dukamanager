export const dynamic = "force-dynamic";

import Link from "next/link";
import { Plus } from "lucide-react";
import { listCustomers } from "@/lib/customers";
import { formatKES } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";
import { CustomerSearch } from "./customer-search";

export default async function CustomersPage() {
  const customers = await listCustomers();
  return (
    <div className="pt-6 md:pt-12 space-y-10">
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted mb-2">Registry</p>
          <h1 className="display text-5xl md:text-6xl tracking-tightest">Customers.</h1>
        </div>
        <Link href="/customers/new" className="inline-flex h-10 items-center gap-2 rounded-full accent-bg px-5 text-sm font-medium">
          <Plus className="h-4 w-4" /> New
        </Link>
      </header>

      <CustomerSearch customers={customers} />

      {customers.length === 0 && (
        <EmptyState
          title="No customers yet."
          hint="Add credit customers, M-PESA agent regulars, or anyone you want to track."
          action={<Link href="/customers/new" className="inline-flex items-center gap-2 rounded-full accent-bg px-5 py-2 text-sm font-medium">Add customer</Link>}
        />
      )}
    </div>
  );
}
