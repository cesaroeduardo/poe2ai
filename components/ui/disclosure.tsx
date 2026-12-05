"use client";

import * as React from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * TUFFUI Disclosure / Accordion (https://tuffui.com/components/disclosure)
 * Collapsible sections separated by subtle spacing instead of dividers,
 * with smooth height transition and active press feedback.
 */

type SectionProps = {
  title: React.ReactNode;
  icon?: LucideIcon | React.ReactNode;
  meta?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
};

function Section({
  title,
  icon,
  meta,
  open,
  onToggle,
  disabled,
  className,
  children,
}: SectionProps) {
  const id = React.useId();
  const IconComponent =
    icon && !React.isValidElement(icon) ? (icon as LucideIcon) : null;

  return (
    <div
      className={cn(
        "rounded-xl transition-colors duration-150",
        open && "bg-foreground/[0.04]",
        className
      )}
    >
      <h3>
        <button
          type="button"
          id={`${id}-trigger`}
          aria-expanded={open}
          aria-controls={`${id}-body`}
          disabled={disabled}
          onClick={onToggle}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm font-medium text-foreground transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-foreground/[0.04] active:scale-[0.99] disabled:opacity-40"
        >
          {React.isValidElement(icon) ? (
            <span className="inline-flex shrink-0 items-center justify-center" aria-hidden="true">
              {icon}
            </span>
          ) : IconComponent ? (
            <IconComponent
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
          ) : null}
          <span className="min-w-0 flex-1 truncate">{title}</span>
          {meta && (
            <span className="shrink-0 text-[0.8125rem] font-normal text-muted-foreground">
              {meta}
            </span>
          )}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ease-[cubic-bezier(0.77,0,0.175,1)]",
              open && "rotate-180"
            )}
          />
        </button>
      </h3>
      <div
        id={`${id}-body`}
        role="region"
        aria-labelledby={`${id}-trigger`}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="overflow-hidden">
          <div className="px-3 pt-0.5 pb-3 text-[0.8125rem] text-muted-foreground">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export type AccordionItem = {
  id: string;
  title: React.ReactNode;
  icon?: LucideIcon | React.ReactNode;
  meta?: React.ReactNode;
  content: React.ReactNode;
  disabled?: boolean;
};

export type AccordionProps = {
  items: AccordionItem[];
  type?: "single" | "multiple";
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (open: string[]) => void;
  className?: string;
};

export function Accordion({
  items,
  type = "single",
  value: valueProp,
  defaultValue = [],
  onValueChange,
  className,
}: AccordionProps) {
  const [inner, setInner] = React.useState<string[]>(defaultValue);
  const open = valueProp ?? inner;

  const toggle = (id: string) => {
    const isOpen = open.includes(id);
    const next = isOpen
      ? open.filter((o) => o !== id)
      : type === "single"
        ? [id]
        : [...open, id];
    if (valueProp === undefined) setInner(next);
    onValueChange?.(next);
  };

  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      {items.map((item) => (
        <Section
          key={item.id}
          title={item.title}
          icon={item.icon}
          meta={item.meta}
          disabled={item.disabled}
          open={open.includes(item.id)}
          onToggle={() => toggle(item.id)}
        >
          {item.content}
        </Section>
      ))}
    </div>
  );
}
