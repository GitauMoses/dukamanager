import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

const buttonVariants = cva(
  "group relative inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] disabled:pointer-events-none disabled:opacity-40 active:scale-[0.98]",
  {
    variants: {
      variant: {
        // Terracotta accent — warm, Kenyan
        default: "accent-bg hover:bg-terra-400 rounded-full",
        // Inverse — used on lime surfaces
        ink: "bg-ink-900 text-bone-100 hover:bg-ink-800 dark:bg-bone-50 dark:text-ink-900 dark:hover:bg-bone-100 rounded-full",
        // Quiet — hairline border, no fill
        outline:
          "border hairline bg-transparent text-[var(--fg)] hover:surface rounded-full",
        // Bare — just text
        ghost: "bg-transparent text-[var(--fg)] hover:surface rounded-full",
        // Destructive
        destructive:
          "bg-clay-500 text-bone-50 hover:bg-clay-600 rounded-full",
      },
      size: {
        default: "h-10 px-5 text-sm",
        sm: "h-8 px-3 text-xs",
        lg: "h-12 px-7 text-base",
        xl: "h-16 px-10 text-lg",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
);
Button.displayName = "Button";
