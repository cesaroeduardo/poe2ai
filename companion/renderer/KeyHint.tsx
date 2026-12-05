import React from "react";

/**
 * Compact raised keycap & shortcut combo adapted from TUFFUI KeyHint (MIT License).
 */
export function Kbd({
  children,
  size = "sm",
  tone = "default"
}: {
  children: React.ReactNode;
  size?: "xs" | "sm";
  tone?: "default" | "on-primary";
}) {
  return <kbd className={`key-cap key-cap-${size} ${tone === "on-primary" ? "key-cap-on-primary" : ""}`}>{children}</kbd>;
}

export function KeyCombo({
  keys,
  size = "sm",
  tone = "default"
}: {
  keys: string | string[];
  size?: "xs" | "sm";
  tone?: "default" | "on-primary";
}) {
  const parts = Array.isArray(keys)
    ? keys
    : keys
        .split("+")
        .map((k) => k.trim())
        .filter(Boolean);

  return (
    <span className="key-combo">
      {parts.map((part, idx) => (
        <Kbd key={`${part}-${idx}`} size={size} tone={tone}>
          {part}
        </Kbd>
      ))}
    </span>
  );
}
