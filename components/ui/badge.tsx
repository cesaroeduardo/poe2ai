import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-semibold tracking-poe-widest uppercase transition-colors",
  {
    variants: {
      variant: {
        default: "border-poe-border bg-poe-border text-poe-muted",
        gold: "border-transparent bg-poe-gold-surface text-poe-gold",
        danger: "border-transparent bg-poe-crimson-surface text-poe-crimson-bright",
        success: "border-transparent bg-poe-teal-surface text-poe-teal",
        // shadcn compat aliases
        secondary: "border-poe-border bg-poe-border text-poe-muted",
        destructive: "border-transparent bg-poe-crimson-surface text-poe-crimson-bright",
        outline: "border-poe-border text-poe-text",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
