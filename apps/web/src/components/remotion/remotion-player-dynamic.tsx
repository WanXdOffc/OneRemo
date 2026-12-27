"use client";

import dynamic from "next/dynamic";
import type { RemotionPlayerClientProps } from "./remotion-player-client";

export const DynamicRemotionPlayer = dynamic<RemotionPlayerClientProps>(
  () =>
    import("./remotion-player-client").then((mod) => mod.RemotionPlayerClient),
  {
    ssr: false,
    loading: () => (
      <div className="flex aspect-[9/16] w-full flex-col items-center justify-center border border-white/[0.08] bg-[#0B0D11] text-xs text-[#8A909E]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/15 border-t-[#E6FF2A]" />
        <span className="mt-2 font-mono text-[10px] uppercase tracking-[0.1em]">
          LOADING ENGINE 60FPS...
        </span>
      </div>
    ),
  }
);
