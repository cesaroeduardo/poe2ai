"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * TUFFUI Action Button (https://tuffui.com/components/action-button)
 * Silver primary, dark surface secondary, quiet, and danger variants
 * with exact TUFFUI press animation (`active:scale-[0.97]`) and easing.
 */
const primaryStyles =
  "border border-[color:var(--button-edge)] bg-[image:var(--button)] bg-origin-border text-[color:var(--button-foreground)] shadow-[var(--button-shadow)] hover:bg-[image:var(--button-hover)]";

const secondaryStyles =
  "bg-[image:var(--button-secondary)] text-foreground hover:bg-[image:var(--button-secondary-hover)]";

const quietStyles =
  "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground";

const dangerStyles =
  "bg-negative/15 text-negative hover:bg-negative/25";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-full font-medium whitespace-nowrap transition-[background-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: primaryStyles,
        secondary: secondaryStyles,
        quiet: quietStyles,
        danger: dangerStyles,
        /* Compatibility aliases mapped to TUFFUI variants */
        default: primaryStyles,
        ghost: secondaryStyles,
        outline: secondaryStyles,
        destructive: dangerStyles,
        link: "text-foreground underline-offset-4 hover:underline active:scale-100",
      },
      size: {
        sm: "h-8 gap-1.5 px-3.5 text-[0.8125rem] [&_svg]:size-3.5",
        md: "h-9 gap-2 px-4 text-sm [&_svg]:size-4",
        default: "h-9 gap-2 px-4 text-sm [&_svg]:size-4",
        lg: "h-11 gap-2 px-6 text-sm [&_svg]:size-4",
        icon: "size-9 [&_svg]:size-4",
        "icon-sm": "size-8 [&_svg]:size-3.5",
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
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading,
      loadingLabel = "Working...",
      disabled,
      children,
      ...props
    },
    ref
  ) => {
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
              className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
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
