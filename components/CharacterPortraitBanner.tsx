"use client";

import { useEffect, useState } from "react";
import { findPoe2Class, getPoe2PortraitUrl } from "@/lib/poe2-classes";

export function CharacterPortraitBanner({
  charClass,
  ascendancy,
}: {
  charClass: string | null | undefined;
  ascendancy?: string | null | undefined;
}) {
  const info = findPoe2Class(ascendancy) ?? findPoe2Class(charClass);
  const portraitUrl = getPoe2PortraitUrl(charClass, ascendancy);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [portraitUrl]);

  if (portraitUrl && !imgFailed) {
    return (
      <span
        className="relative block min-h-full w-[84px] shrink-0 overflow-hidden sm:w-[116px]"
        style={{
          WebkitMaskImage: "linear-gradient(to right, rgba(0, 0, 0, 1) 42%, rgba(0, 0, 0, 0) 100%)",
          maskImage: "linear-gradient(to right, rgba(0, 0, 0, 1) 42%, rgba(0, 0, 0, 0) 100%)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={portraitUrl}
          alt={ascendancy || info?.nameEn || charClass || "Class"}
          className="absolute inset-0 block h-full w-full object-cover object-[center_20%]"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
        />
      </span>
    );
  }

  const label = (ascendancy || info?.nameEn || charClass || "?").slice(0, 2).toUpperCase();
  return (
    <span
      className="inline-flex min-h-full w-[72px] shrink-0 items-center justify-center bg-white/[0.06] text-base font-bold text-muted-foreground sm:w-[88px]"
      aria-hidden="true"
    >
      {label}
    </span>
  );
}
