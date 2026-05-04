import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getAppSettings } from "@/lib/settings";
import { Sidebar } from "@/components/sidebar";
import { BottomNav } from "@/components/bottom-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { SyncPill } from "@/components/sync-pill";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Auth + settings in parallel — never serial
  const [session, settings] = await Promise.all([auth(), getAppSettings()]);
  if (!session?.user) redirect("/login");
  const shopName = settings.shopName;

  return (
    <div className="md:pl-60">
      <Sidebar shopName={shopName} />

      {/* Top bar — minimal, hairline only */}
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between px-5 md:px-10">
        <Link href="/" className="md:hidden flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full accent-bg" />
          <span className="text-sm font-medium tracking-tight">
            {shopName.toLowerCase()}
          </span>
        </Link>
        <span className="hidden md:block" />
        <div className="flex items-center gap-4">
          <SyncPill />
          <ThemeToggle />
        </div>
      </header>

      <main className="px-5 md:px-10 pb-32 pt-2 md:pb-16">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
