import { cn } from "@/lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-[var(--fg)]/5 dark:bg-[var(--fg)]/10",
        className
      )}
    />
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-12 pt-6 md:pt-12">
      <div className="space-y-4">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-20 w-3/4 max-w-xl" />
        <Skeleton className="h-12 w-40" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    </div>
  );
}
