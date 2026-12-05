import React, { useEffect, useState } from "react";
import { findPoe2Class, getPoe2PortraitUrl } from "../shared/poe2-classes";

export function ClassCrest({
  className,
  ascendancy,
  size = 28,
  variant = "square"
}: {
  className: string | null | undefined;
  ascendancy?: string | null | undefined;
  size?: number;
  variant?: "square" | "banner";
}) {
  const info = findPoe2Class(ascendancy) ?? findPoe2Class(className);
  const portraitUrl = getPoe2PortraitUrl(className, ascendancy);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [portraitUrl]);

  if (portraitUrl && !imgFailed) {
    if (variant === "banner") {
      return (
        <span className="class-portrait-banner-wrap">
          <img
            src={portraitUrl}
            alt={ascendancy || info?.nameEn || className || "Class"}
            className="class-portrait-banner"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
          />
        </span>
      );
    }
    return (
      <img
        src={portraitUrl}
        alt={ascendancy || info?.nameEn || className || "Class"}
        width={size}
        height={size}
        className="class-portrait-img"
        style={{ width: size, height: size }}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
      />
    );
  }

  const label = (ascendancy || info?.nameEn || className || "?").slice(0, 2).toUpperCase();
  return (
    <span
      className={variant === "banner" ? "class-portrait-banner-fallback" : "class-portrait-fallback"}
      style={variant === "banner" ? undefined : { width: size, height: size }}
      aria-hidden="true"
    >
      {label}
    </span>
  );
}
