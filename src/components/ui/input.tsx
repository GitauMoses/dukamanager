import * as React from "react";
import { cn } from "@/lib/cn";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "h-12 w-full bg-transparent border-0 border-b hairline px-0 text-base placeholder:text-muted focus-visible:outline-none focus:border-[var(--fg)] transition-colors disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";
