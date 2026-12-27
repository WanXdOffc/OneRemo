"use client";

import React, { useEffect, useMemo } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import {
  MasterComposition,
  type MasterCompositionProps,
} from "@oneremo/remotion/master";
import type { MotionTemplateBlueprint } from "@oneremo/remotion/schema";
import type { CustomBlueprintProps } from "@oneremo/remotion/slots";

class StageErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || "Preview error" };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#08090C] p-6 text-center font-mono text-xs text-[#7C8394]">
          <p className="font-semibold text-red-400">RENDER_PREVIEW_ERROR</p>
          <p className="mt-1 max-w-xs opacity-80">{this.state.message}</p>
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
  loop: boolean;
  onFrameUpdate: (frame: number) => void;
  onPlayStateChange: (playing: boolean) => void;
}

export function NlePlayerStage({
  playerRef,
  blueprint,
  customProps,
  loop,
  onFrameUpdate,
  onPlayStateChange,
}: NlePlayerStageProps) {
  const { width, height, fps, durationInFrames } = blueprint.meta;

  const inputProps = useMemo<MasterCompositionProps>(
    () => ({
      blueprint,
      customProps,
    }),
    [blueprint, customProps]
  );

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const handleFrame = (e: { detail: { frame: number } }) => {
      onFrameUpdate(e.detail.frame);
    };
    const handlePlay = () => onPlayStateChange(true);
    const handlePause = () => onPlayStateChange(false);
    const handleEnded = () => {
      if (!loop) onPlayStateChange(false);
    };

    player.addEventListener("frameupdate", handleFrame);
    player.addEventListener("play", handlePlay);
    player.addEventListener("pause", handlePause);
    player.addEventListener("ended", handleEnded);

    return () => {
      player.removeEventListener("frameupdate", handleFrame);
      player.removeEventListener("play", handlePlay);
      player.removeEventListener("pause", handlePause);
      player.removeEventListener("ended", handleEnded);
    };
  }, [playerRef, loop, onFrameUpdate, onPlayStateChange, blueprint]);

  return (
    <StageErrorBoundary>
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
        clickToPlay
        controls={false}
        acknowledgeRemotionLicense
        style={{
          width: "100%",
          height: "100%",
        }}
      />
    </StageErrorBoundary>
  );
}
