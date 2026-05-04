import { cn } from "@/lib/cn";

export function EmptyState({
  title,
  hint,
  action,
  className,
}: {
  title: string;
  hint?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-3 rounded-2xl border hairline p-10 text-left",
        className
      )}
    >
      <p className="display text-3xl tracking-tightest">{title}</p>
      {hint && <p className="text-sm text-muted max-w-md">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
