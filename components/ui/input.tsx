import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded border border-poe-border bg-poe-raised px-4 py-3 text-sm text-poe-text placeholder:text-poe-muted transition-colors",
          "focus-visible:outline-none focus-visible:border-poe-gold focus-visible:ring-2 focus-visible:ring-poe-gold/20",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-poe-text",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
