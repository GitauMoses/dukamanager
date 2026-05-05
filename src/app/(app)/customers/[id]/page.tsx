export const dynamic = "force-dynamic";
import { CustomerShell } from "./customer-shell";

export default function CustomerPage({ params }: { params: { id: string } }) {
  return <CustomerShell customerId={params.id} />;
}
