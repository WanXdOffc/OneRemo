"use client";

import dynamic from "next/dynamic";
import type { HeroThreeCanvasProps } from "./hero-three-canvas";

export const DynamicHeroThreeCanvas = dynamic<HeroThreeCanvasProps>(
  () =>
    import("./hero-three-canvas").then((mod) => mod.HeroThreeCanvas),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden
        className="absolute inset-0 bg-[#07080A]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
    ),
  }
);
