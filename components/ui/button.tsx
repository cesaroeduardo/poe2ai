"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-bold uppercase tracking-poe-wider rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-poe-gold focus-visible:ring-offset-2 focus-visible:ring-offset-poe-base disabled:pointer-events-none disabled:opacity-35 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-poe-gold text-poe-base hover:bg-poe-gold-bright active:bg-poe-gold-dim",
        ghost:
          "border border-poe-border bg-transparent text-poe-text hover:border-poe-gold hover:text-poe-gold",
        danger:
          "bg-poe-crimson text-poe-text hover:bg-poe-crimson-bright",
        default:
          "bg-poe-gold text-poe-base hover:bg-poe-gold-bright active:bg-poe-gold-dim",
        destructive:
          "bg-poe-crimson text-poe-text hover:bg-poe-crimson-bright",
        outline:
          "border border-poe-border bg-transparent text-poe-text hover:border-poe-gold hover:text-poe-gold",
        secondary:
          "bg-poe-border text-poe-text hover:bg-poe-border/80",
        link:
          "text-poe-gold underline-offset-4 hover:underline",
      },
      size: {
        default: "px-5 py-2.5 text-sm",
        sm: "px-3 py-1.5 text-xs",
        lg: "px-8 py-3 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  loadingLabel?: string;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading, loadingLabel = "Working...", disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? (
          <>
            <span
              className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
              aria-hidden="true"
            />
            {loadingLabel}
          </>
        ) : (
          children
        )}
      </Comp>
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
