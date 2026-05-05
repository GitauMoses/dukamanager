/** Full-page loading skeleton — shown by loading.tsx files for instant feedback */
export function PageSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-3 pt-2">
      <div className="h-8 w-40 rounded-xl bg-[var(--bg-elev)]" />
      <div className="h-px bg-[var(--hairline)] my-3" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-14 rounded-2xl bg-[var(--bg-elev)]" />
      ))}
    </div>
  );
}
