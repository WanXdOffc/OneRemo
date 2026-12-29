"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import {
  MasterComposition,
  type MasterCompositionProps,
} from "@oneremo/remotion/master";
import type { MotionTemplateBlueprint } from "@oneremo/remotion/schema";
import type { CustomBlueprintProps } from "@oneremo/remotion/slots";
import {
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatTimecode } from "@/lib/format";
import { useCustomModulesJs } from "@/lib/use-custom-modules-bundle";
import { cn } from "@/lib/utils";

class PlayerErrorBoundary extends React.Component<
  { children: React.ReactNode; dark?: boolean },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode; dark?: boolean }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || "Preview error" };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className={cn(
            "flex h-full w-full flex-col items-center justify-center p-6 text-center text-xs",
            this.props.dark
              ? "bg-[#111318] text-[#9499A6]"
              : "bg-muted text-muted-foreground"
          )}
        >
          <p className="font-semibold text-accent">Gagal memuat preview</p>
          <p className="mt-1 max-w-xs opacity-80">{this.state.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

export interface RemotionPlayerClientProps {
  blueprint: MotionTemplateBlueprint;
  customProps?: CustomBlueprintProps;
  customModulesJs?: Record<string, string>;
  autoPlay?: boolean;
  loop?: boolean;
  initiallyMuted?: boolean;
  clickToPlay?: boolean;
  showStudioControls?: boolean;
  showMinimalOverlay?: boolean;
  className?: string;
  stageClassName?: string;
}

export function RemotionPlayerClient({
  blueprint,
  customProps,
  customModulesJs,
  autoPlay = false,
  loop = true,
  initiallyMuted = true,
  clickToPlay = true,
  showStudioControls = false,
  showMinimalOverlay = true,
  className,
  stageClassName,
}: RemotionPlayerClientProps) {
  const playerRef = useRef<PlayerRef>(null);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isMuted, setIsMuted] = useState(initiallyMuted);
  const [isLooping, setIsLooping] = useState(loop);
  const [currentFrame, setCurrentFrame] = useState(0);

  const { width, height, fps, durationInFrames } = blueprint.meta;
  const aspectRatio = `${width} / ${height}`;

  const resolvedCustomModulesJs = useCustomModulesJs(blueprint, customModulesJs);

  const inputProps = useMemo<MasterCompositionProps>(
    () => ({
      blueprint,
      customProps,
      customModulesJs: resolvedCustomModulesJs,
    }),
    [blueprint, customProps, resolvedCustomModulesJs]
  );

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const onFrameUpdate = (e: { detail: { frame: number } }) => {
      setCurrentFrame(e.detail.frame);
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      if (!isLooping) setIsPlaying(false);
    };

    player.addEventListener("frameupdate", onFrameUpdate);
    player.addEventListener("play", onPlay);
    player.addEventListener("pause", onPause);
    player.addEventListener("ended", onEnded);

    return () => {
      player.removeEventListener("frameupdate", onFrameUpdate);
      player.removeEventListener("play", onPlay);
      player.removeEventListener("pause", onPause);
      player.removeEventListener("ended", onEnded);
    };
  }, [isLooping, blueprint]);

  const activeScene = useMemo(() => {
    return (
      blueprint.scenes.find(
        (s) =>
          currentFrame >= s.startFrame &&
          currentFrame < s.startFrame + s.durationInFrames
      ) ?? blueprint.scenes[0]
    );
  }, [blueprint.scenes, currentFrame]);

  const togglePlay = (e?: React.SyntheticEvent) => {
    const player = playerRef.current;
    if (!player) return;
    if (isPlaying) {
      player.pause();
    } else {
      if (!isMuted) {
        player.unmute();
        player.setVolume(1);
      }
      player.play(e);
    }
  };

  const toggleMute = () => {
    const player = playerRef.current;
    if (!player) return;
    if (isMuted) {
      player.unmute();
      setIsMuted(false);
    } else {
      player.mute();
      setIsMuted(true);
    }
  };

  const seekTo = (frame: number) => {
    const clamped = Math.max(0, Math.min(durationInFrames - 1, Math.round(frame)));
    playerRef.current?.seekTo(clamped);
    setCurrentFrame(clamped);
  };

  return (
    <div className={cn("flex flex-col", className)}>
      <div
        className={cn(
          "relative overflow-hidden bg-[#0A0B0E]",
          stageClassName
        )}
        style={{ aspectRatio }}
      >
        <PlayerErrorBoundary dark={showStudioControls}>
          <Player
            ref={playerRef}
            component={MasterComposition}
            inputProps={inputProps}
            compositionWidth={width}
            compositionHeight={height}
            fps={fps}
            durationInFrames={durationInFrames}
            loop={isLooping}
            autoPlay={autoPlay}
            initiallyMuted={initiallyMuted}
            numberOfSharedAudioTags={0}
            clickToPlay={clickToPlay}
            controls={false}
            acknowledgeRemotionLicense
            style={{
              width: "100%",
              height: "100%",
            }}
          />
        </PlayerErrorBoundary>

        {/* Minimal floating controls for Public Showcase / Store Detail */}
        {!showStudioControls && showMinimalOverlay && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/75 via-black/25 to-transparent p-3">
            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlay(e);
                }}
                aria-label={isPlaying ? "Pause preview" : "Play preview"}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#141413] shadow-sm transition hover:bg-white"
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5 fill-current" />
                ) : (
                  <Play className="h-3.5 w-3.5 translate-x-[1px] fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleMute();
                }}
                aria-label={isMuted ? "Unmute audio" : "Mute audio"}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/75"
              >
                {isMuted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <div className="font-mono-tabular rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
              {formatTimecode(currentFrame, fps)}
            </div>
          </div>
        )}
      </div>

      {/* Full Dark Studio Transport & Scene Timeline Scrubber */}
      {showStudioControls && (
        <div className="mt-3 w-full rounded-xl border border-[#262932] bg-[#16181D] p-3 text-[#F4F5F7]">
          {/* Interactive Timeline Scrubber + Scene Segments */}
          <div className="mb-2.5">
            <div className="relative flex h-2.5 w-full items-center">
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#262932]">
                {blueprint.scenes.map((scene, i) => {
                  const pct = (scene.durationInFrames / durationInFrames) * 100;
                  const isCurrent = activeScene?.id === scene.id;
                  return (
                    <div
                      key={scene.id}
                      style={{ width: `${pct}%` }}
                      className={cn(
                        "h-full border-r border-[#0D0E11] last:border-r-0 transition-colors",
                        isCurrent
                          ? "bg-[#E6FF2A]/40"
                          : i % 2 === 0
                            ? "bg-[#2C303C]"
                            : "bg-[#232630]"
                      )}
                    />
                  );
                })}
              </div>

              <div
                className="pointer-events-none absolute left-0 top-1/2 h-1.5 -translate-y-1/2 bg-[#E6FF2A]"
                style={{
                  width: `${(currentFrame / Math.max(1, durationInFrames - 1)) * 100}%`,
                }}
              />

              <input
                type="range"
                min={0}
                max={Math.max(0, durationInFrames - 1)}
                value={currentFrame}
                onChange={(e) => seekTo(Number(e.target.value))}
                aria-label="Timeline scrubber"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
          </div>

          {/* Transport buttons + Timecode */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => seekTo(0)}
                title="Kembali ke awal"
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#9499A6] hover:bg-[#1E2129] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => seekTo(currentFrame - 1)}
                title="Mundur 1 frame"
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#9499A6] hover:bg-[#1E2129] hover:text-white"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => togglePlay(e)}
                title={isPlaying ? "Pause" : "Play"}
                className="flex h-8 w-9 items-center justify-center bg-[#E6FF2A] text-[#07080A] transition hover:bg-[#D4F018]"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 translate-x-[1px] fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={() => seekTo(currentFrame + 1)}
                title="Maju 1 frame"
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#9499A6] hover:bg-[#1E2129] hover:text-white"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="font-mono-tabular flex items-center gap-2 text-xs">
              <span className="text-[#F4F5F7]">
                {formatTimecode(currentFrame, fps)}
              </span>
              <span className="text-[#595E6D]">/</span>
              <span className="text-[#9499A6]">
                {formatTimecode(durationInFrames, fps)}
              </span>
              <span className="hidden rounded bg-[#1E2129] px-1.5 py-0.5 text-[10px] text-[#9499A6] sm:inline">
                F{currentFrame}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleMute}
                title={isMuted ? "Aktifkan audio" : "Bisukan audio"}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-md transition",
                  isMuted
                    ? "text-[#9499A6] hover:bg-[#1E2129] hover:text-white"
                    : "bg-[#1F6FEB]/20 text-[#60A5FA]"
                )}
              >
                {isMuted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsLooping((prev) => !prev)}
                title="Loop playback"
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-md transition",
                  isLooping
                    ? "bg-[#1E2129] text-[#E6FF2A]"
                    : "text-[#9499A6] hover:bg-[#1E2129] hover:text-white"
                )}
              >
                <Repeat className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Quick Scene Jump Chips */}
          {blueprint.scenes.length > 1 && (
            <div className="studio-scroll mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {blueprint.scenes.map((scene, idx) => {
                const isCurrent = activeScene?.id === scene.id;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => seekTo(scene.startFrame + 2)}
                    className={cn(
                      "shrink-0 rounded-md border px-2 py-1 text-[10px] font-medium transition",
                      isCurrent
                        ? "border-[#E6FF2A]/60 bg-[#E6FF2A]/15 text-[#E6FF2A]"
                        : "border-[#262932] bg-[#0D0E11] text-[#9499A6] hover:border-[#3A3F4E] hover:text-[#F4F5F7]"
                    )}
                  >
                    <span className="font-mono-tabular mr-1 opacity-60">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    {scene.module.replaceAll("_", " ")}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
