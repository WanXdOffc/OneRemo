"use client";

import dynamic from "next/dynamic";
import type { NlePlayerStageProps } from "./nle-player-stage";

export const DynamicNlePlayerStage = dynamic<NlePlayerStageProps>(
  () =>
    import("./nle-player-stage").then((mod) => mod.NlePlayerStage),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#0B0C0F] text-[#7C8394]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#232732] border-t-[#E6FF2A]" />
        <span className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em]">
          INIT ENGINE 60FPS
        </span>
      </div>
    ),
  }
);
