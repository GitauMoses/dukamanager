import { cn } from "@/lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn("animate-pulse rounded-xl bg-[var(--bg-elev)]", className)} />
  );
}

/** Generic full-page pulse skeleton */
export function PageSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-3 pt-2">
      <div className="h-8 w-36 rounded-xl bg-[var(--bg-elev)]" />
      <div className="h-px bg-[var(--hairline)] my-3" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-14 rounded-2xl bg-[var(--bg-elev)]" />
      ))}
    </div>
  );
}
