import { unstable_cache, revalidateTag } from "next/cache";
import { db } from "@/db/client";
import { appSettings } from "@/db/schema";

export const SETTINGS_TAG = "app-settings";

/**
 * Singleton lookup. Cached aggressively — `app_settings` is updated only from
 * /settings, which calls `revalidateAppSettings()` after writing.
 *
 * Without this, every server-rendered page does a Neon round trip to fetch
 * the shop name, which compounds badly on free-tier cold starts.
 */
export const getAppSettings = unstable_cache(
  async () => {
    const [row] = await db.select().from(appSettings).limit(1);
    return (
      row ?? {
        id: 1,
        shopName: "Duka",
        pochiNumber: "",
        agentNumber: "",
        agentStoreNumber: "",
        lowStockAlertsEnabled: true,
        expiryAlertDaysBefore: 7,
      }
    );
  },
  ["app-settings"],
  { tags: [SETTINGS_TAG], revalidate: 3600 }
);

export function revalidateAppSettings() {
  revalidateTag(SETTINGS_TAG);
}
