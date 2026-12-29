"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import {
  MasterComposition,
  type MasterCompositionProps,
} from "@oneremo/remotion/master";
import type { MotionTemplateBlueprint } from "@oneremo/remotion/schema";
import type { CustomBlueprintProps } from "@oneremo/remotion/slots";
import { useCustomModulesJs } from "@/lib/use-custom-modules-bundle";

interface StageErrorBoundaryProps {
  resetKey: string;
  children: React.ReactNode;
}

interface StageErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class StageErrorBoundary extends React.Component<
  StageErrorBoundaryProps,
  StageErrorBoundaryState
> {
  constructor(props: StageErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): StageErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Terjadi error saat merender preview Remotion.",
    };
  }

  componentDidUpdate(prevProps: StageErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: "" });
    }
  }

  componentDidCatch(error: Error) {
    console.error("[Studio Player ErrorBoundary]", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#0B0C0F] p-6 text-center font-mono text-xs text-[#ECEEF2]">
          <p className="font-bold tracking-wider text-red-400">
            PLAYER_PREVIEW_ERROR
          </p>
          <p className="mt-2 max-w-sm break-words text-[11px] text-[#7C8394]">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: "" })}
            className="mt-4 border border-[#232732] bg-[#161920] px-3 py-1.5 text-[10px] uppercase tracking-wider text-[#E6FF2A] hover:border-[#E6FF2A]"
          >
            Muat Ulang Preview
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export interface NlePlayerStageProps {
  playerRef: React.RefObject<PlayerRef | null>;
  blueprint: MotionTemplateBlueprint;
  customProps: CustomBlueprintProps;
  customModulesJs?: Record<string, string>;
  loop: boolean;
  onFrameUpdate: (frame: number) => void;
  onPlayStateChange: (playing: boolean) => void;
  onMuteStateChange?: (muted: boolean) => void;
}

export function NlePlayerStage({
  playerRef,
  blueprint,
  customProps,
  customModulesJs,
  loop,
  onFrameUpdate,
  onPlayStateChange,
  onMuteStateChange,
}: NlePlayerStageProps) {
  const { width, height, fps, durationInFrames } = blueprint.meta;
  const resolvedCustomModulesJs = useCustomModulesJs(blueprint, customModulesJs);

  const inputProps = useMemo<MasterCompositionProps>(
    () => ({
      blueprint,
      customProps,
      customModulesJs: resolvedCustomModulesJs,
    }),
    [blueprint, customProps, resolvedCustomModulesJs]
  );

  // Store latest callbacks & frame in refs to prevent listener churn and infinite update loops
  const onFrameUpdateRef = useRef(onFrameUpdate);
  onFrameUpdateRef.current = onFrameUpdate;

  const onPlayStateChangeRef = useRef(onPlayStateChange);
  onPlayStateChangeRef.current = onPlayStateChange;

  const onMuteStateChangeRef = useRef(onMuteStateChange);
  onMuteStateChangeRef.current = onMuteStateChange;

  const loopRef = useRef(loop);
  loopRef.current = loop;

  const lastReportedFrameRef = useRef<number>(-1);
  const lastReportedPlayingRef = useRef<boolean | null>(null);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    // Ensure Player starts unmuted with full volume unless user explicitly muted
    if (player.isMuted()) {
      player.unmute();
    }
    if (player.getVolume() <= 0) {
      player.setVolume(1);
    }

    const handleFrame = (e: { detail: { frame: number } }) => {
      const nextFrame = Math.round(e.detail.frame);
      if (nextFrame !== lastReportedFrameRef.current) {
        lastReportedFrameRef.current = nextFrame;
        onFrameUpdateRef.current(nextFrame);
      }
    };
    const handlePlay = () => {
      if (lastReportedPlayingRef.current !== true) {
        lastReportedPlayingRef.current = true;
        onPlayStateChangeRef.current(true);
      }
    };
    const handlePause = () => {
      if (lastReportedPlayingRef.current !== false) {
        lastReportedPlayingRef.current = false;
        onPlayStateChangeRef.current(false);
      }
    };
    const handleEnded = () => {
      if (!loopRef.current && lastReportedPlayingRef.current !== false) {
        lastReportedPlayingRef.current = false;
        onPlayStateChangeRef.current(false);
      }
    };
    const handleMuteChange = (e: { detail: { isMuted: boolean } }) => {
      onMuteStateChangeRef.current?.(e.detail.isMuted);
    };
    const handleError = (e: { detail: { error: Error } }) => {
      console.error("[STUDIO AUDIO] Remotion Player error:", e.detail.error);
    };

    player.addEventListener("frameupdate", handleFrame);
    player.addEventListener("play", handlePlay);
    player.addEventListener("pause", handlePause);
    player.addEventListener("ended", handleEnded);
    player.addEventListener("mutechange", handleMuteChange);
    player.addEventListener("error", handleError);

    return () => {
      player.removeEventListener("frameupdate", handleFrame);
      player.removeEventListener("play", handlePlay);
      player.removeEventListener("pause", handlePause);
      player.removeEventListener("ended", handleEnded);
      player.removeEventListener("mutechange", handleMuteChange);
      player.removeEventListener("error", handleError);
    };
  }, [playerRef, width, height, durationInFrames]);

  const boundaryResetKey = `${blueprint.meta.title}-${width}x${height}-${durationInFrames}-${blueprint.scenes.length}`;

  return (
    <StageErrorBoundary resetKey={boundaryResetKey}>
      <Player
        ref={playerRef}
        component={MasterComposition}
        inputProps={inputProps}
        compositionWidth={width}
        compositionHeight={height}
        fps={fps}
        durationInFrames={durationInFrames}
        loop={loop}
        autoPlay={false}
        initiallyMuted={false}
        numberOfSharedAudioTags={0}
        clickToPlay
        controls={false}
        acknowledgeRemotionLicense
        style={{
          width: "100%",
          height: "100%",
          display: "block",
        }}
      />
    </StageErrorBoundary>
  );
}
