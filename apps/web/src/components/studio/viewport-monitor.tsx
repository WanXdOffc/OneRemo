"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import type { MotionTemplateBlueprint } from "@oneremo/remotion/schema";
import type { CustomBlueprintProps } from "@oneremo/remotion/slots";
import {
  Pause,
  Play,
  Repeat,
  Scan,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatTimecode } from "@/lib/format";
import { DynamicNlePlayerStage } from "./nle-player-dynamic";
import { cn } from "@/lib/utils";

type ZoomMode = "fit" | "50" | "75" | "100";

export interface ViewportMonitorProps {
  playerRef: React.RefObject<PlayerRef | null>;
  blueprint: MotionTemplateBlueprint;
  customProps: CustomBlueprintProps;
  currentFrame: number;
  isPlaying: boolean;
  isLooping: boolean;
  isMuted: boolean;
  onFrameUpdate: (frame: number) => void;
  onPlayStateChange: (playing: boolean) => void;
  onMuteStateChange?: (muted: boolean) => void;
  onTogglePlay: (e?: React.SyntheticEvent | Event) => void;
  onStepFrame: (delta: number) => void;
  onToggleLoop: () => void;
  onToggleMute: () => void;
}

export function ViewportMonitor({
  playerRef,
  blueprint,
  customProps,
  currentFrame,
  isPlaying,
  isLooping,
  isMuted,
  onFrameUpdate,
  onPlayStateChange,
  onMuteStateChange,
  onTogglePlay,
  onStepFrame,
  onToggleLoop,
  onToggleMute,
}: ViewportMonitorProps) {
  const [zoom, setZoom] = useState<ZoomMode>("fit");
  const [showSafeZone, setShowSafeZone] = useState(false);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({
    w: 0,
    h: 0,
  });

  const { width, height, fps, durationInFrames } = blueprint.meta;

  useEffect(() => {
    const el = stageContainerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const nextW = Math.max(0, Math.floor(rect.width - 32));
      const nextH = Math.max(0, Math.floor(rect.height - 32));
      setStageSize((prev) =>
        prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }
      );
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scaleFactor =
    zoom === "50" ? 0.58 : zoom === "75" ? 0.8 : zoom === "100" ? 1.0 : 1.0;

  // Deterministic pixel box supporting 1080x1920 (9:16), 1080x1080 (1:1), and 1920x1080 (16:9) without ever collapsing to 0px
  const frameBox = useMemo(() => {
    const ratio = Math.max(0.25, width / Math.max(1, height));
    const availW = stageSize.w > 80 ? stageSize.w : 520;
    const availH = stageSize.h > 80 ? stageSize.h : 460;

    let boxW = availW;
    let boxH = boxW / ratio;
    if (boxH > availH) {
      boxH = availH;
      boxW = boxH * ratio;
    }

    return {
      width: Math.max(180, Math.floor(boxW)),
      height: Math.max(180, Math.floor(boxH)),
    };
  }, [width, height, stageSize.w, stageSize.h]);

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#08090C] text-[#ECEEF2]">
      {/* Mini Top Monitor Toolbar */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[#232732] bg-[#12141A] px-3 select-none">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7C8394]">
            MONITOR
          </span>
          <div className="flex items-center border border-[#232732] bg-[#0B0C0F]">
            {(
              [
                { id: "fit", label: "Fit" },
                { id: "50", label: "50%" },
                { id: "75", label: "75%" },
                { id: "100", label: "100%" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setZoom(opt.id)}
                className={cn(
                  "px-2 py-0.5 font-mono text-[10px] transition-colors",
                  zoom === opt.id
                    ? "bg-[#232732] font-bold text-[#E6FF2A]"
                    : "text-[#7C8394] hover:text-white"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowSafeZone((prev) => !prev)}
          title="Tampilkan garis Safe Zone UI TikTok / Reels"
          className={cn(
            "inline-flex h-6 items-center gap-1.5 border px-2 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors",
            showSafeZone
              ? "border-[#E6FF2A]/70 bg-[#E6FF2A]/15 text-[#E6FF2A]"
              : "border-[#232732] bg-[#0B0C0F] text-[#7C8394] hover:text-white"
          )}
        >
          <Scan className="h-3 w-3" />
          <span>Safe Zone</span>
        </button>
      </div>

      {/* Main Dot-Grid Viewport Stage */}
      <div
        ref={stageContainerRef}
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px)",
          backgroundSize: "18px 18px",
        }}
      >
        <div
          className="relative flex items-center justify-center transition-transform duration-150"
          style={{
            transform: `scale(${scaleFactor})`,
            width: frameBox.width,
            height: frameBox.height,
          }}
        >
          <div
            className="relative overflow-hidden border border-[#232732] bg-[#07080A] shadow-[0_18px_60px_rgba(0,0,0,0.8)]"
            style={{
              width: frameBox.width,
              height: frameBox.height,
            }}
          >
            <DynamicNlePlayerStage
              playerRef={playerRef}
              blueprint={blueprint}
              customProps={customProps}
              loop={isLooping}
              onFrameUpdate={onFrameUpdate}
              onPlayStateChange={onPlayStateChange}
              onMuteStateChange={onMuteStateChange}
            />

            {/* TikTok / Reels Safe Zone Guide Overlay */}
            {showSafeZone && (
              <div className="pointer-events-none absolute inset-0 z-20 select-none">
                {/* Outer 5% action safe hairline */}
                <div className="absolute inset-[5%] border border-dashed border-[#E6FF2A]/45" />
                {/* Top TikTok Following/For You zone */}
                <div className="absolute inset-x-0 top-0 flex h-[11%] items-end justify-center border-b border-red-400/45 bg-red-500/[0.08] pb-1 font-mono text-[8px] uppercase tracking-widest text-red-300/80">
                  TOP UI ZONE
                </div>
                {/* Right TikTok Likes/Comment/Share buttons column */}
                <div className="absolute bottom-[20%] right-0 top-[42%] flex w-[16%] flex-col items-center justify-center gap-3 border-l border-red-400/45 bg-red-500/[0.10]">
                  <span className="h-4 w-4 rounded-full border border-red-300/60" />
                  <span className="h-4 w-4 rounded-full border border-red-300/60" />
                  <span className="h-4 w-4 rounded-full border border-red-300/60" />
                </div>
                {/* Bottom TikTok Caption & Audio Marquee zone */}
                <div className="absolute inset-x-0 bottom-0 flex h-[20%] items-start justify-start border-t border-red-400/45 bg-red-500/[0.08] p-2 font-mono text-[8px] uppercase tracking-widest text-red-300/80">
                  CAPTION / AUDIO UI ZONE
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Precision NLE Transport Bar */}
      <div className="flex h-11 shrink-0 items-center justify-between border-t border-[#232732] bg-[#12141A] px-3 select-none">
        {/* Left: Timecode Monospace Readout */}
        <div className="font-mono-tabular flex items-center gap-2 text-[11px]">
          <span className="font-bold text-[#E6FF2A]">
            {formatTimecode(currentFrame, fps)}
          </span>
          <span className="text-[#4B5160]">/</span>
          <span className="text-[#7C8394]">
            {formatTimecode(durationInFrames, fps)}
          </span>
          <span className="hidden border border-[#232732] bg-[#0B0C0F] px-1.5 py-0.5 text-[10px] text-[#7C8394] sm:inline">
            F:{currentFrame}
          </span>
        </div>

        {/* Center: Frame-Accurate Transport Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onStepFrame(-1)}
            title="Frame Sebelumnya (, atau ArrowLeft)"
            aria-label="Frame sebelumnya"
            className="flex h-7 w-7 items-center justify-center border border-[#232732] bg-[#0B0C0F] text-[#ECEEF2] transition-colors hover:border-white/25"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={(e) => onTogglePlay(e)}
            title="Play / Pause (Space)"
            aria-label={isPlaying ? "Pause" : "Play"}
            className="flex h-7 w-9 items-center justify-center bg-[#E6FF2A] text-[#07080A] transition-colors hover:bg-[#D4F018]"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 translate-x-[1px] fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onStepFrame(1)}
            title="Frame Berikutnya (. atau ArrowRight)"
            aria-label="Frame berikutnya"
            className="flex h-7 w-7 items-center justify-center border border-[#232732] bg-[#0B0C0F] text-[#ECEEF2] transition-colors hover:border-white/25"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Right: Loop + Mute */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleLoop}
            title="Toggle Loop"
            aria-label="Toggle Loop"
            className={cn(
              "flex h-7 w-7 items-center justify-center border transition-colors",
              isLooping
                ? "border-[#E6FF2A]/60 bg-[#E6FF2A]/15 text-[#E6FF2A]"
                : "border-[#232732] bg-[#0B0C0F] text-[#7C8394] hover:text-white"
            )}
          >
            <Repeat className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={isMuted ? "Aktifkan Audio Preview" : "Bisukan Audio Preview"}
            aria-label={isMuted ? "Unmute" : "Mute"}
            className={cn(
              "flex h-7 w-7 items-center justify-center border transition-colors",
              !isMuted
                ? "border-[#232732] bg-[#0B0C0F] text-[#ECEEF2] hover:border-white/25"
                : "border-red-500/40 bg-red-500/10 text-red-300"
            )}
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
