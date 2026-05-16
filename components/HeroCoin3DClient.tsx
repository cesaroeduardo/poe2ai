"use client";

import dynamic from "next/dynamic";

type HeroCoin3DClientProps = {
  className?: string;
  displacementScale?: number;
  metalness?: number;
  roughness?: number;
  rotationSpeed?: number;
  bloomIntensity?: number;
  cameraPosition?: [number, number, number];
};

const HeroCoin3D = dynamic(
  () => import("@/components/HeroCoin3D").then((module) => module.HeroCoin3D),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-full w-full animate-pulse rounded-full bg-[radial-gradient(circle_at_center,rgba(255,90,46,0.18),transparent_62%)]"
        aria-hidden="true"
      />
    ),
  },
);

export function HeroCoin3DClient(props: HeroCoin3DClientProps) {
  return <HeroCoin3D {...props} />;
}

