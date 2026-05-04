import { CustomerForm } from "../customer-form";

export default function NewCustomerPage() {
  return (
    <div className="pt-6 md:pt-12 max-w-2xl">
      <p className="text-[11px] uppercase tracking-[0.22em] text-muted mb-2">Customers</p>
      <h1 className="display text-5xl tracking-tightest mb-10">New customer.</h1>
      <CustomerForm />
    </div>
  );
}
