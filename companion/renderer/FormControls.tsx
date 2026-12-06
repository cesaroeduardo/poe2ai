// Adapted from TUFFUI (https://tuffui.com): Text Field, Select Field, Choice Controls and Range Slider.
// MIT License · Copyright (c) 2026 TUFFUI contributors
import React, { useRef } from "react";
import "./form-controls.css";

const fieldClass = (name?: string) => name ? `tuff-field ${name}` : "tuff-field";

export function TuffTextField({ className, ...props }: React.ComponentProps<"input">) {
  return <input {...props} className={fieldClass(className)} />;
}

export function TuffTextArea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea rows={3} {...props} className={fieldClass(className)} />;
}

export function TuffSearchField({
  className, style, inputRef, onClear, clearLabel = "Limpar busca", compact, hideClear, value, ...props
}: Omit<React.ComponentPropsWithoutRef<"input">, "type"> & {
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onClear: () => void;
  clearLabel?: string;
  compact?: boolean;
  hideClear?: boolean;
}) {
  const localRef = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? localRef;
  return (
    <div className={`tuff-search${compact ? " tuff-field-sm" : ""}${className ? ` ${className}` : ""}`} style={style}>
      <svg className="tuff-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" />
      </svg>
      <TuffTextField ref={ref} type="search" value={value} {...props} />
      {!hideClear && value && !props.disabled && !props.readOnly && (
        <button type="button" className="tuff-search-action" aria-label={clearLabel} title={clearLabel}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onClear();
            ref.current?.focus();
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      )}
    </div>
  );
}

export function TuffSelect({ className, ...props }: React.ComponentProps<"select">) {
  return <select {...props} className={fieldClass(`tuff-select${className ? ` ${className}` : ""}`)} />;
}

export function TuffNumberField({
  label, suffix, compact, ...props
}: Omit<React.ComponentPropsWithoutRef<"input">, "type"> & {
  label: string;
  suffix?: string;
  compact?: boolean;
}) {
  return (
    <label className={`tuff-field tuff-number${compact ? " tuff-field-sm" : ""}`}>
      <span>{label}</span>
      <input {...props} type="number" />
      {suffix && <span aria-hidden="true">{suffix}</span>}
    </label>
  );
}

export function TuffCheckbox({ label, className, title, ...props }: Omit<React.ComponentPropsWithoutRef<"input">, "type"> & { label: string }) {
  return (
    <label className={`tuff-check${className ? ` ${className}` : ""}`} title={title}>
      <input {...props} type="checkbox" />
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
      <span>{label}</span>
    </label>
  );
}

export function TuffSwitch({ checked, onCheckedChange, ...props }: Omit<React.ComponentPropsWithoutRef<"button">, "onClick" | "type" | "role" | "className"> & {
  checked: boolean;
  onCheckedChange: (value: boolean) => void;
}) {
  return (
    <button {...props} type="button" role="switch" aria-checked={checked} className="tuff-switch" onClick={() => onCheckedChange(!checked)}>
      <span className="tuff-switch-on" aria-hidden="true" />
      <span className="tuff-switch-off" aria-hidden="true" />
      <span className="tuff-switch-thumb" aria-hidden="true" />
    </button>
  );
}

export function TuffRange({ min, max, value, ...props }: Omit<React.ComponentPropsWithoutRef<"input">, "type" | "min" | "max" | "value" | "style" | "className"> & { min: number; max: number; value: number }) {
  const fill = max > min ? 100 * Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  return (
    <input {...props} type="range" min={min} max={max} value={value} className="tuff-range"
      style={{ "--tuff-range-fill": `${fill}%` } as React.CSSProperties}
    />
  );
}
