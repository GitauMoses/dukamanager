import * as React from "react";
import { cn } from "@/lib/cn";

/**
 * Surfaces in this app are not flat cards. They're hairline-bounded panels
 * sitting on the warm bg, optionally elevated. Resist drop shadows.
 */
export function Surface({
  className,
  elevated,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { elevated?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-2xl border hairline p-6",
        elevated && "surface",
        className
      )}
      {...props}
    />
  );
}

// Backwards-compat aliases — old code can still import { Card }.
export const Card = Surface;

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mb-4", className)} {...props} />;
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        "text-[11px] font-medium uppercase tracking-[0.18em] text-muted",
        className
      )}
      {...props}
    />
  );
}

export function CardValue({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "display num text-4xl tracking-tightest text-[var(--fg)]",
        className
      )}
      {...props}
    />
  );
}
