import { getAppSettings } from "@/lib/settings";
import { SettingsForm } from "./settings-form";
import { ThemeToggleSection } from "./theme-toggle-section";
import { signOut } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default async function SettingsPage() {
  const settings = await getAppSettings();

  async function doSignOut() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <div className="pt-6 md:pt-12 max-w-2xl space-y-14">
      <div>
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted mb-2">Config</p>
        <h1 className="display text-5xl tracking-tightest">Settings.</h1>
      </div>

      <section className="space-y-6">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Shop details</p>
        <SettingsForm settings={settings} />
      </section>

      <section className="space-y-4">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Appearance</p>
        <ThemeToggleSection />
      </section>

      <section className="space-y-4">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Data</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/api/backup" className="inline-flex h-10 items-center gap-2 rounded-full border hairline px-5 text-sm hover:surface transition-colors">
            Download backup
          </Link>
        </div>
        <p className="text-xs text-muted">JSON export of all data. Restore via the API or contact support.</p>
      </section>

      <section className="space-y-4">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">SMS listener</p>
        <div className="rounded-2xl border hairline p-5 space-y-2 text-sm">
          <p>Token: <code className="font-mono text-xs bg-[var(--bg)] px-2 py-1 rounded">{process.env.SMS_LISTENER_TOKEN ? "***configured***" : "not set"}</code></p>
          <p className="text-muted">Configure <code>SMS_LISTENER_TOKEN</code> in your env vars, then install the Android companion app to auto-confirm M-PESA payments.</p>
        </div>
      </section>

      <section className="space-y-4">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Account</p>
        <form action={doSignOut}>
          <Button variant="outline" type="submit">Sign out</Button>
        </form>
      </section>
    </div>
  );
}
