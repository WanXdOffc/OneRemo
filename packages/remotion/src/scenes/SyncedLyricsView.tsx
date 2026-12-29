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
import type { SceneSyncedLyricsView } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface SyncedLyricsViewProps {
  props: SceneSyncedLyricsView["props"];
  context: SceneRenderContext;
}

export const SyncedLyricsView: React.FC<SyncedLyricsViewProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { theme, slots, backgroundColor, foregroundColor } = context;

  const headingFont = useCuratedFont(theme.fontHeading);
  const coverSrc = slots.photos[props.coverPhotoSlot];
  const songTitle = slots.texts[props.songTitleSlot] ?? props.songTitleSlot;

  let activeIndex = props.lines.findIndex(
    (line) => frame >= line.startFrame && frame < line.endFrame
  );
  if (activeIndex === -1) {
    activeIndex = props.lines.findIndex((line) => line.isFocusLine);
    if (activeIndex === -1) activeIndex = 0;
  }

  const activeStartFrame = props.lines[activeIndex]?.startFrame ?? 0;
  const scrollTransition = spring({
    frame: Math.max(0, frame - activeStartFrame),
    fps,
    config: { damping: 16, stiffness: 180 },
  });
  const introGlide = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 180 },
  });
  const prevIndex = Math.max(0, activeIndex - 1);
  const lineStepPx = 280;
  const smoothIndex = interpolate(scrollTransition, [0, 1], [prevIndex, activeIndex]);
  const introOffsetY = interpolate(introGlide, [0, 1], [110, 0]);
  const listOffsetY = -smoothIndex * lineStepPx + introOffsetY;

  return (
    <AbsoluteFill
      style={{
        backgroundColor,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Deep Plum Ambient Vignette */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 75% 25%, ${theme.secondaryAccent}44 0%, transparent 60%), linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.34) 100%)`,
          pointerEvents: "none",
        }}
      />

      {/* Tilted Silver Phone Screen Frame (left edge visible like reference) */}
      <div
        style={{
          width: 1020,
          height: 1860,
          borderRadius: 96,
          padding: 18,
          background:
            "linear-gradient(180deg, #E7E9F0 0%, #989DA9 50%, #D3D6DF 100%)",
          boxShadow: "0 40px 100px rgba(0,0,0,0.55)",
          transform: `translate3d(44px, 30px, 0) rotate(${props.tiltDeg.toFixed(2)}deg)`,
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            borderRadius: 80,
            backgroundColor,
            border: "12px solid #0B0B0E",
            padding: "96px 68px",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          {/* Dynamic Island */}
          <div
            style={{
              width: 210,
              height: 44,
              borderRadius: 999,
              backgroundColor: "#060608",
              alignSelf: "center",
              marginBottom: 56,
            }}
          />

          {/* Top Track Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
              <div
                style={{
                  width: 112,
                  height: 112,
                  borderRadius: 20,
                  overflow: "hidden",
                  backgroundColor: "rgba(255,255,255,0.12)",
                  boxShadow: "0 12px 30px rgba(0,0,0,0.32)",
                }}
              >
                {coverSrc ? (
                  <Img
                    src={coverSrc}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  <div
                    style={{
                      width: "100%",
                      height: "100%",
                      background: `linear-gradient(135deg, ${theme.accentColor}CC, ${theme.secondaryAccent}CC)`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <AudioWaveform
                      color="#FFFFFF"
                      barCount={5}
                      height={54}
                      width={66}
                      barWidth={6}
                      gap={6}
                    />
                  </div>
                )}
              </div>
              <div
                style={{
                  fontFamily: headingFont,
                  fontSize: 42,
                  fontWeight: 700,
                  color: foregroundColor,
                  letterSpacing: "-0.02em",
                }}
              >
                {songTitle}
              </div>
            </div>
            <AudioWaveform
              color="rgba(255,255,255,0.8)"
              barCount={7}
              height={42}
              width={74}
              barWidth={4.5}
              gap={5}
            />
          </div>

          {/* Scrolling Word-by-Word Lyrics Viewport */}
          <div
            style={{
              flex: 1,
              position: "relative",
              marginTop: 110,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 260,
                left: 0,
                right: 0,
                transform: `translate3d(0, ${listOffsetY.toFixed(1)}px, 0)`,
                willChange: "transform",
                display: "flex",
                flexDirection: "column",
                gap: 72,
              }}
            >
              {props.lines.map((line, idx) => {
                const isActive = idx === activeIndex;
                const words = line.text.split(" ");
                const lineDur = Math.max(1, line.endFrame - line.startFrame);
                const lineProgress = isActive
                  ? Math.max(0, Math.min(1, (frame - line.startFrame) / (lineDur * 0.72)))
                  : 0;
                const litWordCount = isActive
                  ? Math.max(1, Math.ceil(lineProgress * words.length))
                  : 0;

                return (
                  <div
                    key={`${line.text}-${idx}`}
                    style={{
                      minHeight: 208,
                      fontFamily: headingFont,
                      fontSize: isActive ? 104 : 88,
                      fontWeight: 800,
                      lineHeight: 1.08,
                      letterSpacing: "-0.03em",
                      display: "flex",
                      flexWrap: "wrap",
                      columnGap: 24,
                      rowGap: 6,
                      filter: isActive ? "none" : "blur(1.6px)",
                    }}
                  >
                    {words.map((w, wIdx) => {
                      const wordLit = isActive && wIdx < litWordCount;
                      return (
                        <span
                          key={`${w}-${wIdx}`}
                          style={{
                            color: wordLit ? "#FFFFFF" : foregroundColor,
                            opacity: wordLit ? 1 : isActive ? 0.38 : 0.34,
                            textShadow: wordLit
                              ? "0 0 28px rgba(255,255,255,0.55)"
                              : "none",
                          }}
                        >
                          {w}
                        </span>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
