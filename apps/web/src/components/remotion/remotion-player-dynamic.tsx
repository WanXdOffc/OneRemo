"use client";

import dynamic from "next/dynamic";
import type { RemotionPlayerClientProps } from "./remotion-player-client";

export const DynamicRemotionPlayer = dynamic<RemotionPlayerClientProps>(
  () =>
    import("./remotion-player-client").then((mod) => mod.RemotionPlayerClient),
  {
    ssr: false,
    loading: () => (
      <div className="flex aspect-[9/16] w-full flex-col items-center justify-center rounded-xl border border-border/50 bg-[#111318] text-xs text-[#9499A6]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#262932] border-t-[#FF4D2D]" />
        <span className="mt-2 font-mono text-[11px]">Memuat Remotion Engine 60fps...</span>
      </div>
    ),
  }
);
