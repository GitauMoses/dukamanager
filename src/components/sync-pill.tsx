"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { getPendingCount } from "@/lib/offline/queue";
import { registerSyncListener } from "@/lib/offline/sync";

let listenerRegistered = false;

export function SyncPill() {
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    // Register global sync listener once across the app lifetime
    if (!listenerRegistered) {
      listenerRegistered = true;
      registerSyncListener();
    }

    const refresh = () => {
      setOnline(navigator.onLine);
      getPendingCount().then(setPending).catch(() => {});
    };

    refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    window.addEventListener("duka:sync-change", refresh);

    const interval = setInterval(refresh, 10_000);
    return () => {
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
      window.removeEventListener("duka:sync-change", refresh);
      clearInterval(interval);
    };
  }, []);

  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-muted">
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          online ? "accent-bg" : "bg-clay-500"
        )}
      />
      {online ? (pending > 0 ? `Syncing ${pending}…` : "Live") : `Offline${pending > 0 ? ` · ${pending} queued` : ""}`}
    </span>
  );
}
