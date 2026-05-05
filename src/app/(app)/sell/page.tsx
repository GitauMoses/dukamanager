// No server-side data fetching — sell screen loads client-side for instant navigation.
// Products + customers are fetched from /api/catalog and /api/customers on the client.
import { SellScreenShell } from "./sell-screen-shell";
import { getAppSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function SellPage() {
  // Only fetch settings server-side (fast, cached) — everything else is client
  const settings = await getAppSettings();
  return <SellScreenShell pochiNumber={settings.pochiNumber} />;
}
