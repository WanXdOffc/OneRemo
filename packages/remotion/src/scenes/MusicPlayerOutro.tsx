import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { AudioWaveform, useCuratedFont } from "../effects/KineticText";
import { SPRING_ELASTIC_CONFIG } from "../effects/physics";
import type { SceneMusicPlayerOutro } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface MusicPlayerOutroProps {
  props: SceneMusicPlayerOutro["props"];
  context: SceneRenderContext;
}

export const MusicPlayerOutro: React.FC<MusicPlayerOutroProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { theme, slots, sceneDurationInFrames, backgroundColor, foregroundColor } =
    context;

  const headingFont = useCuratedFont(theme.fontHeading);
  const bodyFont = useCuratedFont(theme.fontBody);
  const monoFont = useCuratedFont("JetBrains Mono");

  const coverSrc = slots.photos[props.coverPhotoSlot];
  const songTitle = slots.texts[props.songTitleSlot] ?? props.songTitleSlot;
  const subtitle = slots.texts[props.subtitleSlot] ?? props.subtitleSlot;
  const cardBg = props.playerTintColor ?? theme.darkBackground;

  const enterSpring = spring({
    frame,
    fps,
    config: SPRING_ELASTIC_CONFIG,
  });

  const phoneY = interpolate(enterSpring, [0, 1], [220, 0]);
  const progressPct = interpolate(
    frame,
    [0, Math.max(1, sceneDurationInFrames - 1)],
    [82, 98],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );

  const visibleSubChars = Math.min(
    subtitle.length,
    Math.max(1, Math.floor((frame / Math.max(1, fps)) * 22))
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "flex-start",
      }}
    >
      {/* Editorial Title & Typing Subtitle ABOVE Phone (matching Negoro Angin 00:24) */}
      <div
        style={{
          marginTop: 220,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 16,
          zIndex: 10,
          transform: `rotate(${(props.tiltDeg * 0.7).toFixed(2)}deg)`,
        }}
      >
        <div
          style={{
            fontFamily: headingFont,
            fontSize: 92,
            fontWeight: 800,
            color: foregroundColor,
            letterSpacing: "-0.03em",
            lineHeight: 1.05,
          }}
        >
          {songTitle}
        </div>
        <div
          style={{
            fontFamily: bodyFont,
            fontSize: 40,
            fontWeight: 500,
            color: foregroundColor,
            opacity: 0.72,
          }}
        >
          {subtitle.slice(0, visibleSubChars)}
        </div>
      </div>

      {/* Tilted Titanium iPhone Music Player Mockup */}
      <div
        style={{
          marginTop: 72,
          transform: `translate3d(0, ${phoneY.toFixed(1)}px, 0) rotate(${props.tiltDeg.toFixed(2)}deg)`,
          willChange: "transform",
        }}
      >
        <div
          style={{
            width: 720,
            height: 1320,
            borderRadius: 96,
            padding: 16,
            background:
              "linear-gradient(135deg, #E8EAF0 0%, #9FA4B2 45%, #D5D8E2 85%, #848996 100%)",
            boxShadow: "0 48px 110px rgba(0,0,0,0.34)",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              borderRadius: 82,
              border: "12px solid #0B0B0E",
              background: `linear-gradient(180deg, ${cardBg} 0%, #1B100E 100%)`,
              color: "#FFFFFF",
              padding: "28px 44px 48px 44px",
              display: "flex",
              flexDirection: "column",
              gap: 32,
            }}
          >
            {/* Dynamic Island */}
            <div
              style={{
                width: 196,
                height: 44,
                borderRadius: 999,
                backgroundColor: "#060608",
                alignSelf: "center",
              }}
            />

            {/* Square Cover Photo */}
            <div
              style={{
                width: "100%",
                aspectRatio: "1 / 1",
                borderRadius: 30,
                overflow: "hidden",
                backgroundColor: "rgba(255,255,255,0.08)",
                boxShadow: "0 22px 54px rgba(0,0,0,0.45)",
              }}
            >
              {coverSrc ? (
                <Img
                  src={coverSrc}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : null}
            </div>

            {/* Song Title + Waveform */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div
                style={{
                  fontFamily: headingFont,
                  fontSize: 40,
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                }}
              >
                {songTitle}
              </div>
              <AudioWaveform
                color="rgba(255,255,255,0.8)"
                barCount={7}
                height={34}
                width={68}
                barWidth={4}
                gap={4}
              />
            </div>

            {/* Progress Scrubber */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div
                style={{
                  width: "100%",
                  height: 8,
                  borderRadius: 999,
                  backgroundColor: "rgba(255,255,255,0.22)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${progressPct.toFixed(1)}%`,
                    height: "100%",
                    borderRadius: 999,
                    backgroundColor: "#FFFFFF",
                  }}
                />
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontFamily: monoFont,
                  fontSize: 20,
                  opacity: 0.65,
                }}
              >
                <span>{props.displayElapsed}</span>
                <span>{props.displayRemaining}</span>
              </div>
            </div>

            {/* Playback Controls */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 68,
              }}
            >
              <svg width={44} height={44} viewBox="0 0 24 24" fill="#FFFFFF" opacity={0.9}>
                <path d="M11 18V6l-8.5 6 8.5 6zm.5-6l8.5 6V6l-8.5 6z" />
              </svg>
              <svg width={56} height={56} viewBox="0 0 24 24" fill="#FFFFFF">
                <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
              </svg>
              <svg width={44} height={44} viewBox="0 0 24 24" fill="#FFFFFF" opacity={0.9}>
                <path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z" />
              </svg>
            </div>

            {/* Volume Slider */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 16,
                opacity: 0.72,
              }}
            >
              <svg width={24} height={24} viewBox="0 0 24 24" fill="#FFFFFF">
                <path d="M7 9v6h4l5 5V4l-5 5H7z" />
              </svg>
              <div
                style={{
                  flex: 1,
                  height: 7,
                  borderRadius: 999,
                  backgroundColor: "rgba(255,255,255,0.22)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: "70%",
                    height: "100%",
                    borderRadius: 999,
                    backgroundColor: "#FFFFFF",
                  }}
                />
              </div>
              <svg width={24} height={24} viewBox="0 0 24 24" fill="#FFFFFF">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
