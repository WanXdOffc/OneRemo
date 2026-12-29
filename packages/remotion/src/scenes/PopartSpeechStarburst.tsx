import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { StarburstBadge } from "../effects/DoodleProps";
import { KineticText, useCuratedFont } from "../effects/KineticText";
import { ProceduralBackground } from "../effects/ProceduralBackground";
import { StickerCutout } from "../effects/StickerCutout";
import type { ScenePopartSpeechStarburst } from "../schema";
import { ComicBubbleText } from "../typography/CollageTextStyles";
import { resolvePhotoOrCutout, type SceneRenderContext } from "../utils/slots";

export interface PopartSpeechStarburstProps {
  props: ScenePopartSpeechStarburst["props"];
  context: SceneRenderContext;
}

const VectorMegaphone: React.FC<{
  size: number;
  color: string;
  flipX?: boolean;
  pulse: number;
}> = ({ size, color, flipX = false, pulse }) => {
  const scale = 1 + pulse * 0.16;
  const tilt = (flipX ? -1 : 1) * (-12 - pulse * 10);
  return (
    <div
      style={{
        transform: `scaleX(${flipX ? -1 : 1}) scale(${scale.toFixed(4)}) rotate(${tilt.toFixed(1)}deg)`,
        filter: "drop-shadow(0 8px 0px #121318)",
        willChange: "transform",
      }}
    >
      <svg
        width={size}
        height={size * 0.85}
        viewBox="0 0 180 150"
        style={{ overflow: "visible", display: "block" }}
      >
        {/* Outer white comic sticker rim */}
        <g stroke="#FFFFFF" strokeWidth={16} strokeLinejoin="round" fill="#FFFFFF">
          <path d="M 38 62 L 134 22 L 134 114 L 38 86 Z" />
          <rect x={20} y={56} width={26} height={36} rx={8} />
          <path d="M 48 86 L 62 128 L 40 132 L 28 90 Z" />
        </g>

        {/* Handle */}
        <path
          d="M 48 86 L 62 128 L 40 132 L 28 90 Z"
          fill="#1F242D"
          stroke="#121318"
          strokeWidth={4.5}
          strokeLinejoin="round"
        />
        {/* Back housing */}
        <rect
          x={20}
          y={56}
          width={26}
          height={36}
          rx={8}
          fill="#FFD447"
          stroke="#121318"
          strokeWidth={4.5}
        />
        {/* Cone body */}
        <path
          d="M 42 60 L 132 22 L 132 114 L 42 88 Z"
          fill={color}
          stroke="#121318"
          strokeWidth={4.5}
          strokeLinejoin="round"
        />
        {/* Cone rim */}
        <ellipse
          cx={132}
          cy={68}
          rx={13}
          ry={46}
          fill="#FFF8EC"
          stroke="#121318"
          strokeWidth={4.5}
        />
        <ellipse cx={130} cy={68} rx={5} ry={22} fill="#121318" />

        {/* Soundwave arcs pulsing out on bubble pop */}
        <g opacity={(0.45 + pulse * 0.55).toFixed(2)}>
          <path
            d="M 152 44 Q 168 68 152 92"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={6}
            strokeLinecap="round"
          />
          <path
            d="M 164 28 Q 186 68 164 108"
            fill="none"
            stroke="#121318"
            strokeWidth={5}
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
};

export const PopartSpeechStarburst: React.FC<PopartSpeechStarburstProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const headingFont = useCuratedFont(context.theme.fontHeading);

  const minDim = Math.min(width, height);
  const isLandscape = width > height;
  const t = frame / Math.max(1, fps);

  const { src: photoUrl, isCutout } = resolvePhotoOrCutout(
    context.slots,
    props.photoSlot
  );
  const customMegaphoneUrl = props.megaphoneAssetSlot
    ? context.slots.assets[props.megaphoneAssetSlot]
    : undefined;

  // Compute deterministic megaphone pulse from active speech bubbles on each side
  const getSidePulse = (side: "left" | "right"): number => {
    let peak = 0;
    for (const b of props.bubbles) {
      if (b.side !== side) continue;
      const dt = frame - b.atFrame;
      if (dt >= 0 && dt < 24) {
        peak = Math.max(peak, Math.exp(-dt / 4.5));
      }
    }
    return peak;
  };
  const leftPulse = getSidePulse("left");
  const rightPulse = getSidePulse("right");

  // Megaphones enter from left/right edges at start and pull slightly back on peak reveal
  const megaEnter = spring({
    frame,
    fps,
    config: { damping: 13, stiffness: 175, mass: 0.6 },
  });
  const revealSpring = spring({
    frame: Math.max(0, frame - props.revealAtFrame),
    fps,
    config: { damping: 11, stiffness: 185, mass: 0.58 },
  });
  const isRevealed = frame >= props.revealAtFrame;

  const starburstSize = Math.round(minDim * (isLandscape ? 0.72 : 0.86));
  const megaphoneSize = Math.round(minDim * (isLandscape ? 0.22 : 0.24));
  const bubbleFontSize = Math.round(minDim * (isLandscape ? 0.044 : 0.05));
  const wordFontSize = Math.round(minDim * (isLandscape ? 0.068 : 0.078));
  const photoW = Math.round(minDim * (isLandscape ? 0.36 : 0.48));
  const photoH = Math.round(photoW * 1.2);

  // Subtle screen punch at peak revealAtFrame
  const revealDt = frame - props.revealAtFrame;
  const revealPunch =
    revealDt >= 0 && revealDt <= 12 ? Math.exp(-revealDt / 3.0) : 0;
  const punchShakeX = revealPunch * Math.sin(revealDt * 3.4) * 9;
  const punchShakeY = revealPunch * Math.cos(revealDt * 2.9) * 7;

  const subjectScale = interpolate(revealSpring, [0, 1], [0.22, 1.0]);
  const subjectOpacity = isRevealed
    ? interpolate(revealSpring, [0, 0.35], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;
  const subjectFloatY = Math.sin(t * 2.3) * 8;

  const activeWords = props.words.filter(
    (w) => frame >= w.atFrame && (w.endFrame === undefined || frame <= w.endFrame)
  );

  return (
    <AbsoluteFill
      style={{
        transform: `translate3d(${punchShakeX.toFixed(1)}px, ${punchShakeY.toFixed(1)}px, 0)`,
        willChange: "transform",
      }}
    >
      <ProceduralBackground
        bgStyle="comic_sunburst"
        primaryColor={props.sunburstPrimaryColor}
        secondaryColor={props.sunburstSecondaryColor}
        accentColor="rgba(18, 12, 10, 0.26)"
        rayCount={18}
        spinDegPerSec={9}
      />

      {/* Left & Right Megaphones facing center */}
      <div
        style={{
          position: "absolute",
          left: Math.round(width * 0.03),
          top: isLandscape ? "50%" : "22%",
          transform: `translate3d(${interpolate(megaEnter, [0, 1], [-180, 0]).toFixed(1)}px, -50%, 0) scale(${interpolate(revealSpring, [0, 1], [1, 0.82]).toFixed(3)})`,
          zIndex: 5,
        }}
      >
        {customMegaphoneUrl ? (
          <Img
            src={customMegaphoneUrl}
            style={{
              width: megaphoneSize,
              height: "auto",
              transform: `scale(${(1 + leftPulse * 0.16).toFixed(3)})`,
            }}
          />
        ) : (
          <VectorMegaphone
            size={megaphoneSize}
            color={props.megaphoneColor}
            pulse={leftPulse}
          />
        )}
      </div>

      <div
        style={{
          position: "absolute",
          right: Math.round(width * 0.03),
          top: isLandscape ? "50%" : "22%",
          transform: `translate3d(${interpolate(megaEnter, [0, 1], [180, 0]).toFixed(1)}px, -50%, 0) scale(${interpolate(revealSpring, [0, 1], [1, 0.82]).toFixed(3)})`,
          zIndex: 5,
        }}
      >
        {customMegaphoneUrl ? (
          <Img
            src={customMegaphoneUrl}
            style={{
              width: megaphoneSize,
              height: "auto",
              transform: `scaleX(-1) scale(${(1 + rightPulse * 0.16).toFixed(3)})`,
            }}
          />
        ) : (
          <VectorMegaphone
            size={megaphoneSize}
            color={props.megaphoneColor}
            flipX
            pulse={rightPulse}
          />
        )}
      </div>

      {/* Sequential Comic Speech Bubbles around screen */}
      <AbsoluteFill style={{ pointerEvents: "none", zIndex: 6 }}>
        {props.bubbles.map((b, idx) => {
          if (frame < b.atFrame) return null;
          if (b.endFrame !== undefined && frame > b.endFrame) return null;
          const resolvedText =
            (b.textSlotId && context.slots.texts[b.textSlotId]) || b.text;
          const localFrame = frame - b.atFrame;
          // Dim bubbles gracefully slightly once the central starburst reveal pops
          const bubbleDim = isRevealed
            ? interpolate(revealSpring, [0, 1], [1, 0.82])
            : 1;
          const rowIdx = Math.floor(idx / 2);
          const topPct = isLandscape
            ? 14 + (rowIdx % 3) * 28
            : 11 + (idx % 4) * 16;
          const isLeft = b.side === "left";

          return (
            <div
              key={`${idx}-${b.text}`}
              style={{
                position: "absolute",
                top: `${topPct}%`,
                left: isLeft ? `${isLandscape ? 8 : 6}%` : undefined,
                right: !isLeft ? `${isLandscape ? 8 : 6}%` : undefined,
                opacity: bubbleDim,
              }}
            >
              <ComicBubbleText
                text={resolvedText}
                localFrame={localFrame}
                fps={fps}
                fontFamily={headingFont}
                fontSize={bubbleFontSize}
                fillColor={b.fillColor ?? (isLeft ? "#FFF9D6" : "#E0FBFC")}
                textColor="#121318"
                inkColor="#121318"
                tailDirection={isLeft ? "left" : "right"}
                tiltDeg={isLeft ? -3 : 3}
              />
            </div>
          );
        })}
      </AbsoluteFill>

      {/* Peak Reveal: Exploding Central StarburstBadge + Subject StickerCutout */}
      {isRevealed && (
        <AbsoluteFill
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 7,
          }}
        >
          <div style={{ position: "absolute" }}>
            <StarburstBadge
              size={starburstSize}
              points={18}
              innerRatio={0.6}
              fillColor={props.starburstColor}
              outerOutlineColor="#FFFFFF"
              inkOutlineColor="#121318"
              startFrame={props.revealAtFrame}
              spinDegPerSec={16}
            />
          </div>

          {photoUrl && (
            <div
              style={{
                position: "relative",
                zIndex: 8,
                opacity: subjectOpacity,
                transform: `translate3d(0, ${subjectFloatY.toFixed(1)}px, 0) scale(${subjectScale.toFixed(4)})`,
                willChange: "transform, opacity",
              }}
            >
              <StickerCutout
                borderWidth={13}
                borderColor="#FFFFFF"
                dropShadow
                paperCrumpleOverlay={0.18}
              >
                {isCutout ? (
                  <Img
                    src={photoUrl}
                    style={{
                      width: photoW,
                      height: photoH,
                      objectFit: "contain",
                      display: "block",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: photoW,
                      height: photoH,
                      borderRadius: "46% 46% 42% 42%",
                      overflow: "hidden",
                      border: "5px solid #121318",
                      backgroundColor: "#FFF8EC",
                    }}
                  >
                    <Img
                      src={photoUrl}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                      }}
                    />
                  </div>
                )}
              </StickerCutout>
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* Mixed Collage Typography Stack (ransom_tape + rubber_stamp + sticker_outline) */}
      {activeWords.length > 0 && (
        <div
          style={{
            position: "absolute",
            left: "6%",
            right: "6%",
            bottom: isLandscape ? "6%" : "8%",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            zIndex: 10,
          }}
        >
          {activeWords.map((w, idx) => {
            const fallbackStyle =
              idx % 3 === 0
                ? "ransom_tape"
                : idx % 3 === 1
                  ? "rubber_stamp"
                  : "sticker_outline";
            return (
              <KineticText
                key={`word-${idx}-${w.text}`}
                word={{
                  ...w,
                  textStyle:
                    w.textStyle === "solid" ? fallbackStyle : w.textStyle,
                }}
                font={context.theme.fontHeading}
                fontSize={wordFontSize}
                textColor="#121318"
                accentColor={context.theme.accentColor}
              />
            );
          })}
        </div>
      )}
    </AbsoluteFill>
  );
};
