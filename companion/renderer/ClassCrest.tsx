import React from "react";
import { findPoe2Class } from "../shared/poe2-classes";

export function ClassCrest({
  className,
  size = 24
}: {
  className: string | null | undefined;
  size?: number;
}) {
  const info = findPoe2Class(className);
  const color = info?.accent ?? "#ff5a2e";
  const id = info?.id ?? "Default";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {id === "Warrior" && (
        <>
          <path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" />
          <path d="M9 12h6M12 9v6" />
        </>
      )}
      {id === "Monk" && (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 4v16M7 8l10 8M17 8L7 16" />
        </>
      )}
      {id === "Mercenary" && (
        <>
          <path d="M4 12h16M12 4v16" />
          <path d="M7 7l10 10M17 7L7 17" />
        </>
      )}
      {id === "Ranger" && (
        <>
          <path d="M19 5L5 19" />
          <path d="M7 5c5 2 10 7 12 12" />
          <path d="M15 5h4v4" />
        </>
      )}
      {id === "Sorceress" && (
        <>
          <path d="M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5L12 3z" />
        </>
      )}
      {id === "Witch" && (
        <>
          <path d="M12 3a6 6 0 0 0 0 12 8 8 0 1 1 0-12z" />
          <circle cx="15" cy="8" r="1.5" />
          <path d="M8 19l4-4 4 4" />
        </>
      )}
      {id === "Huntress" && (
        <>
          <path d="M4 20L20 4" />
          <path d="M14 4h6v6" />
          <path d="M8 12l4 4" />
        </>
      )}
      {id === "Druid" && (
        <>
          <path d="M12 20V8" />
          <path d="M12 12c-4 0-6-3-6-7 4 0 6 3 6 7z" />
          <path d="M12 10c4 0 6-3 6-7-4 0-6 3-6 7z" />
        </>
      )}
      {id === "Default" && (
        <>
          <circle cx="12" cy="12" r="7" />
          <circle cx="12" cy="12" r="2" />
        </>
      )}
    </svg>
  );
}
