import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getAppSettings } from "@/lib/settings";
import { Sidebar } from "@/components/sidebar";
import { BottomNav } from "@/components/bottom-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { SyncPill } from "@/components/sync-pill";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [session, settings] = await Promise.all([auth(), getAppSettings()]);
  if (!session?.user) redirect("/login");
  const shopName = settings.shopName;

  return (
    <div className="md:pl-60">
      <Sidebar shopName={shopName} />

      {/* Top bar */}
      <header className="sticky top-0 z-20 flex h-13 items-center justify-between px-4 md:px-10 border-b hairline"
              style={{ background: "var(--bg-elev)", height: "52px" }}>
        <Link href="/" className="md:hidden flex items-center gap-2">
          <span className="h-7 w-7 rounded-xl accent-bg flex items-center justify-center text-xs font-bold select-none">
            {shopName.charAt(0).toUpperCase()}
          </span>
          <span className="font-bold text-base tracking-tight">{shopName}</span>
        </Link>
        <span className="hidden md:block" />
        <div className="flex items-center gap-3">
          <SyncPill />
          <ThemeToggle />
        </div>
      </header>

      <main className="px-4 md:px-10 pb-24 pt-3 md:pb-12">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
