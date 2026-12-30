import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AutoFitText } from "../effects/KineticText";
import { TreatedPhoto } from "../effects/TreatedPhoto";
import { EASING_EXPO_OUT } from "../effects/physics";
import type { SceneIgChatStory } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface IgChatStoryProps {
  props: SceneIgChatStory["props"];
  context: SceneRenderContext;
}

/**
 * `IG_CHAT_STORY` — Authentic Instagram DM / Chat Scene (Batch 01 Videos 2 & 5).
 * Supports both `dark` and `light` IG UI themes:
 * - Authentic top nav bar (back chevron, profile avatar w/ online dot, username + status, phone & video call icons)
 * - IG gradient sender bubbles (`#6B5BFF -> #C837AB` or custom) vs crisp dark/light receiver bubbles
 * - Spring pop-in emoji reactions (❤️ / custom)
 * - Animated 3-dot typing indicator (`...`) before incoming receiver messages
 * - Optional mini photo / Reel card inside chat
 * - Smooth 3D Camera Focus/Zoom following the active message bubble
 */
export const IgChatStory: React.FC<IgChatStoryProps> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const {
    mode = "dark",
    avatarPhotoSlot,
    headerTitleSlot,
    headerTitle = "katarinabluu",
    subtitleSlot,
    subtitle = "Active now",
    senderBubbleFrom = "#6B5BFF",
    senderBubbleTo = "#C837AB",
    enable3DCameraFocus = true,
    showKeyboardBar = true,
    showTypingBeforeIncoming = true,
    messages = [],
  } = props;

  const isDark = mode === "dark";
  const bgPage = isDark ? "#000000" : "#FFFFFF";
  const bgSurface = isDark ? "#121215" : "#F8F9FB";
  const borderCol = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.09)";
  const textPrimary = isDark ? "#F5F5F7" : "#111114";
  const textMuted = isDark ? "#8E8E93" : "#737378";
  const receiverBg = isDark ? "#262629" : "#EFEFEF";
  const receiverText = isDark ? "#F5F5F7" : "#111114";

  const avatarUrl = avatarPhotoSlot ? context.slots.photos[avatarPhotoSlot] : undefined;
  const resolvedHeader =
    (headerTitleSlot ? context.slots.texts[headerTitleSlot] : undefined) ?? headerTitle;
  const resolvedSubtitle =
    (subtitleSlot ? context.slots.texts[subtitleSlot] : undefined) ?? subtitle;

  const sortedMessages = [...messages].sort((a, b) => a.atFrame - b.atFrame);

  // Determine active/latest visible message index for 3D camera focus & vertical scroll
  let latestVisibleIdx = -1;
  for (let i = 0; i < sortedMessages.length; i++) {
    if (frame >= sortedMessages[i].atFrame) {
      latestVisibleIdx = i;
    }
  }

  // Check if an incoming (non-sender) message is about to arrive within next 24 frames -> show typing indicator
  const upcomingIncoming = showTypingBeforeIncoming
    ? sortedMessages.find(
        (m) => !m.isSender && frame >= m.atFrame - 24 && frame < m.atFrame
      )
    : undefined;

  const t = frame / Math.max(1, fps);
  const activeMsg = latestVisibleIdx >= 0 ? sortedMessages[latestVisibleIdx] : sortedMessages[0];

  // Smooth 3D camera focus tracking the active bubble (sender = lean right, receiver = lean left)
  const focusProgress = activeMsg
    ? spring({
        frame: Math.max(0, frame - activeMsg.atFrame),
        fps,
        config: { damping: 18, stiffness: 90, mass: 1.0 },
      })
    : 0;

  const camRotateY = enable3DCameraFocus
    ? (activeMsg?.isSender ? -6.5 : 6.5) * focusProgress + Math.sin(t * 0.9) * 1.4
    : 0;
  const camRotateX = enable3DCameraFocus
    ? 3.2 - Math.min(5, Math.max(0, latestVisibleIdx) * 0.9) + Math.cos(t * 0.7) * 0.9
    : 0;
  const camZoom = enable3DCameraFocus
    ? 1.03 + Math.min(0.11, Math.max(0, latestVisibleIdx) * 0.024) + focusProgress * 0.025
    : 1;
  const camPanX = enable3DCameraFocus
    ? (activeMsg?.isSender ? -26 : 26) * focusProgress
    : 0;
  const camScrollY = Math.max(0, latestVisibleIdx - 2) * -82 * focusProgress;

  const minSide = Math.min(width, height);
  const phoneW = Math.min(Math.round(width * 0.9), 920);
  const phoneH = Math.min(Math.round(height * 0.88), 1680);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: isDark ? "#050608" : "#EAECEF",
        justifyContent: "center",
        alignItems: "center",
        perspective: "1250px",
        overflow: "hidden",
      }}
    >
      {/* Ambient subtle IG radial glow behind phone stage */}
      <AbsoluteFill
        style={{
          background: isDark
            ? `radial-gradient(circle at 75% 28%, ${senderBubbleTo}28 0%, transparent 52%), radial-gradient(circle at 22% 76%, ${senderBubbleFrom}26 0%, transparent 55%)`
            : `radial-gradient(circle at 75% 28%, ${senderBubbleTo}18 0%, transparent 52%), radial-gradient(circle at 22% 76%, ${senderBubbleFrom}16 0%, transparent 55%)`,
          pointerEvents: "none",
        }}
      />

      {/* 3D IG Chat Device Stage */}
      <div
        style={{
          width: phoneW,
          height: phoneH,
          borderRadius: 44,
          backgroundColor: bgPage,
          border: `2px solid ${borderCol}`,
          boxShadow: isDark
            ? "0 40px 100px rgba(0,0,0,0.85), 0 0 0 1px rgba(255,255,255,0.06)"
            : "0 36px 90px rgba(15,23,42,0.18), 0 0 0 1px rgba(0,0,0,0.05)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          transformStyle: "preserve-3d",
          transform: `translate3d(${camPanX.toFixed(2)}px, 0px, 0px) rotateX(${camRotateX.toFixed(
            2
          )}deg) rotateY(${camRotateY.toFixed(2)}deg) scale(${camZoom.toFixed(4)})`,
          willChange: "transform",
        }}
      >
        {/* iOS Status Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "20px 34px 10px",
            fontFamily: '"Inter", sans-serif',
            fontSize: 20,
            fontWeight: 600,
            color: textPrimary,
          }}
        >
          <span>9:41</span>
          <div
            style={{
              width: 132,
              height: 30,
              borderRadius: 999,
              backgroundColor: isDark ? "#151518" : "#111114",
            }}
          />
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 16 }}>5G</span>
            <div
              style={{
                width: 32,
                height: 16,
                borderRadius: 4,
                border: `1.8px solid ${textPrimary}`,
                padding: 2,
                display: "flex",
              }}
            >
              <div
                style={{
                  width: "82%",
                  height: "100%",
                  borderRadius: 1.5,
                  backgroundColor: textPrimary,
                }}
              />
            </div>
          </div>
        </div>

        {/* Authentic Instagram DM Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 28px 18px",
            borderBottom: `1px solid ${borderCol}`,
            backgroundColor: bgPage,
            zIndex: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18, minWidth: 0 }}>
            {/* Back Chevron */}
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
              <path
                d="M15 19L8 12L15 5"
                stroke={textPrimary}
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            {/* Profile Avatar with IG Active Green Dot */}
            <div style={{ position: "relative", width: 58, height: 58, flexShrink: 0 }}>
              <div
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: "50%",
                  overflow: "hidden",
                  background: `linear-gradient(135deg, ${senderBubbleFrom}, ${senderBubbleTo})`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {avatarUrl ? (
                  <TreatedPhoto
                    src={avatarUrl}
                    treatment="clean"
                    objectFit="cover"
                  />
                ) : (
                  <span
                    style={{
                      fontFamily: '"Inter", sans-serif',
                      fontSize: 24,
                      fontWeight: 800,
                      color: "#FFFFFF",
                    }}
                  >
                    {resolvedHeader.slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>
              <div
                style={{
                  position: "absolute",
                  right: 0,
                  bottom: 0,
                  width: 17,
                  height: 17,
                  borderRadius: "50%",
                  backgroundColor: "#22C55E",
                  border: `3px solid ${bgPage}`,
                }}
              />
            </div>

            {/* Username + Active Status */}
            <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
              <AutoFitText
                text={resolvedHeader}
                maxWidth={Math.round(phoneW * 0.44)}
                maxFontSize={26}
                minFontSize={18}
                maxLines={1}
                font="Inter"
                textColor={textPrimary}
                accentColor={senderBubbleFrom}
                align="left"
                fontWeight={700}
                atFrame={0}
                animation="spring_pop"
              />
              <span
                style={{
                  fontFamily: '"Inter", sans-serif',
                  fontSize: 18,
                  color: textMuted,
                  fontWeight: 500,
                }}
              >
                {resolvedSubtitle}
              </span>
            </div>
          </div>

          {/* Phone Call & Video Call Icons */}
          <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
            <svg width="29" height="29" viewBox="0 0 24 24" fill="none">
              <path
                d="M22 16.92V19.92C22 20.47 21.56 20.93 21.01 20.98C20.57 21.01 20.22 21.02 19.96 21.02C10.97 21.02 3.68 13.73 3.68 4.74C3.68 4.48 3.69 4.13 3.72 3.69C3.77 3.14 4.23 2.7 4.78 2.7H7.78C8.27 2.7 8.69 3.05 8.77 3.53C8.85 4.02 8.99 4.5 9.18 4.96C9.32 5.29 9.24 5.68 8.98 5.93L7.56 7.35C8.92 9.93 11.03 12.04 13.61 13.4L15.03 11.98C15.28 11.72 15.67 11.64 16 11.78C16.46 11.97 16.94 12.11 17.43 12.19C17.91 12.27 18.26 12.69 18.26 13.18V16.18"
                stroke={textPrimary}
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
              <rect
                x="2"
                y="6"
                width="14"
                height="12"
                rx="3"
                stroke={textPrimary}
                strokeWidth="2.1"
              />
              <path
                d="M16 10L22 7V17L16 14V10Z"
                stroke={textPrimary}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* Scrollable Chat Messages Canvas */}
        <div
          style={{
            flex: 1,
            position: "relative",
            padding: "32px 26px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-start",
            gap: 24,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 22,
              transform: `translate3d(0px, ${camScrollY.toFixed(2)}px, 0px)`,
            }}
          >
            {/* Timestamp Divider */}
            <div
              style={{
                textAlign: "center",
                fontFamily: '"Inter", sans-serif',
                fontSize: 17,
                fontWeight: 500,
                color: textMuted,
                marginBottom: 4,
              }}
            >
              TODAY 9:41 PM
            </div>

            {sortedMessages.map((msg, idx) => {
              if (frame < msg.atFrame) return null;
              const localF = frame - msg.atFrame;
              const pop = spring({
                frame: localF,
                fps,
                config: { damping: 14, stiffness: 210, mass: 0.72 },
              });
              const resolvedMsg =
                (msg.textSlotId ? context.slots.texts[msg.textSlotId] : undefined) ?? msg.text;
              const photoUrl = msg.photoSlotId ? context.slots.photos[msg.photoSlotId] : undefined;

              const reactionFrame = msg.reactionAtFrame ?? msg.atFrame + 24;
              const showReaction = Boolean(msg.reactionEmoji && frame >= reactionFrame);
              const reactionPop = showReaction
                ? spring({
                    frame: Math.max(0, frame - reactionFrame),
                    fps,
                    config: { damping: 10, stiffness: 260, mass: 0.6 },
                  })
                : 0;

              const bubbleMaxW = Math.round(phoneW * 0.7);
              const isHighlighted = idx === latestVisibleIdx;

              return (
                <div
                  key={msg.id ?? idx}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: msg.isSender ? "flex-end" : "flex-start",
                    opacity: interpolate(pop, [0, 0.4], [0, 1], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    }),
                    transform: `translate3d(0px, ${interpolate(
                      pop,
                      [0, 1],
                      [36, 0]
                    ).toFixed(2)}px, 0px) scale(${interpolate(
                      pop,
                      [0, 1],
                      [0.86, isHighlighted ? 1.02 : 0.98]
                    ).toFixed(4)})`,
                    transformOrigin: msg.isSender ? "right bottom" : "left bottom",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-end",
                      gap: 12,
                      flexDirection: msg.isSender ? "row-reverse" : "row",
                    }}
                  >
                    {/* Small avatar next to receiver bubble */}
                    {!msg.isSender && (
                      <div
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: "50%",
                          overflow: "hidden",
                          background: `linear-gradient(135deg, ${senderBubbleFrom}, ${senderBubbleTo})`,
                          flexShrink: 0,
                        }}
                      >
                        {avatarUrl && (
                          <TreatedPhoto
                            src={avatarUrl}
                            treatment="clean"
                            objectFit="cover"
                          />
                        )}
                      </div>
                    )}

                    {/* Bubble Container */}
                    <div
                      style={{
                        position: "relative",
                        maxWidth: bubbleMaxW,
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      {/* Optional Mini Photo / Reel Preview Card inside Chat */}
                      {photoUrl && (
                        <div
                          style={{
                            position: "relative",
                            width: Math.min(Math.round(phoneW * 0.44), Math.round(phoneH * 0.36)),
                            height: Math.min(
                              Math.round(phoneW * (msg.isReelPreview ? 0.58 : 0.44)),
                              Math.round(phoneH * (msg.isReelPreview ? 0.42 : 0.32))
                            ),
                            borderRadius: 24,
                            overflow: "hidden",
                            border: `1.5px solid ${borderCol}`,
                            boxShadow: "0 14px 32px rgba(0,0,0,0.34)",
                          }}
                        >
                          <TreatedPhoto
                            src={photoUrl}
                            treatment="clean"
                            objectFit="cover"
                          />
                          {msg.isReelPreview && (
                            <div
                              style={{
                                position: "absolute",
                                inset: 0,
                                background:
                                  "linear-gradient(180deg, rgba(0,0,0,0.35) 0%, transparent 35%, rgba(0,0,0,0.65) 100%)",
                                display: "flex",
                                flexDirection: "column",
                                justifyContent: "space-between",
                                padding: 14,
                              }}
                            >
                              <div
                                style={{
                                  alignSelf: "flex-end",
                                  padding: "4px 10px",
                                  borderRadius: 999,
                                  backgroundColor: "rgba(0,0,0,0.55)",
                                  fontFamily: '"Inter", sans-serif',
                                  fontSize: 13,
                                  fontWeight: 700,
                                  color: "#FFFFFF",
                                }}
                              >
                                REEL
                              </div>
                              {msg.reelCaption && (
                                <span
                                  style={{
                                    fontFamily: '"Inter", sans-serif',
                                    fontSize: 16,
                                    fontWeight: 600,
                                    color: "#FFFFFF",
                                  }}
                                >
                                  {msg.reelCaption}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Text Message Bubble */}
                      <div
                        style={{
                          padding: "18px 26px",
                          borderRadius: msg.isSender
                            ? "28px 28px 8px 28px"
                            : "28px 28px 28px 8px",
                          background: msg.isSender
                            ? `linear-gradient(135deg, ${senderBubbleFrom} 0%, ${senderBubbleTo} 100%)`
                            : receiverBg,
                          boxShadow: msg.isSender
                            ? `0 10px 26px ${senderBubbleFrom}44`
                            : "none",
                        }}
                      >
                        <AutoFitText
                          text={resolvedMsg}
                          maxWidth={bubbleMaxW - 52}
                          maxFontSize={Math.round(minSide * 0.032)}
                          minFontSize={20}
                          maxLines={4}
                          font="Inter"
                          textColor={msg.isSender ? "#FFFFFF" : receiverText}
                          accentColor={senderBubbleTo}
                          align="left"
                          fontWeight={500}
                          atFrame={msg.atFrame}
                          animation="spring_pop"
                        />
                      </div>

                      {/* Spring Pop-In Emoji Reaction Pill */}
                      {showReaction && (
                        <div
                          style={{
                            position: "absolute",
                            bottom: -18,
                            [msg.isSender ? "left" : "right"]: 16,
                            padding: "4px 12px",
                            borderRadius: 999,
                            backgroundColor: isDark ? "#26262A" : "#FFFFFF",
                            border: `2px solid ${bgPage}`,
                            boxShadow: "0 6px 18px rgba(0,0,0,0.28)",
                            fontSize: 22,
                            transform: `scale(${interpolate(
                              reactionPop,
                              [0, 1],
                              [0.2, 1]
                            ).toFixed(3)})`,
                          }}
                        >
                          {msg.reactionEmoji}
                        </div>
                      )}
                    </div>
                  </div>

                  {msg.timeLabel && (
                    <span
                      style={{
                        marginTop: showReaction ? 22 : 6,
                        marginLeft: msg.isSender ? 0 : 56,
                        fontFamily: '"Inter", sans-serif',
                        fontSize: 15,
                        color: textMuted,
                      }}
                    >
                      {msg.timeLabel}
                    </span>
                  )}
                </div>
              );
            })}

            {/* Animated 3-Dot Typing Indicator right before incoming receiver message */}
            {upcomingIncoming && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: "50%",
                    overflow: "hidden",
                    background: `linear-gradient(135deg, ${senderBubbleFrom}, ${senderBubbleTo})`,
                  }}
                >
                  {avatarUrl && (
                    <TreatedPhoto
                      src={avatarUrl}
                      treatment="clean"
                      objectFit="cover"
                    />
                  )}
                </div>
                <div
                  style={{
                    padding: "16px 22px",
                    borderRadius: "24px 24px 24px 8px",
                    backgroundColor: receiverBg,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  {[0, 1, 2].map((dotIdx) => {
                    const bounce = Math.sin(t * 10 - dotIdx * 1.1) * 5;
                    return (
                      <div
                        key={dotIdx}
                        style={{
                          width: 11,
                          height: 11,
                          borderRadius: "50%",
                          backgroundColor: textMuted,
                          transform: `translate3d(0px, ${bounce.toFixed(1)}px, 0px)`,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Authentic Instagram Bottom Input Bar */}
        {showKeyboardBar && (
          <div
            style={{
              padding: "16px 24px 28px",
              backgroundColor: bgPage,
              borderTop: `1px solid ${borderCol}`,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 16,
                padding: "12px 18px",
                borderRadius: 999,
                backgroundColor: bgSurface,
                border: `1px solid ${borderCol}`,
              }}
            >
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: "50%",
                  background: `linear-gradient(135deg, ${senderBubbleFrom}, ${senderBubbleTo})`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <circle cx="12" cy="13" r="4" stroke="#FFFFFF" strokeWidth="2" />
                </svg>
              </div>
              <span
                style={{
                  flex: 1,
                  fontFamily: '"Inter", sans-serif',
                  fontSize: 21,
                  color: textMuted,
                }}
              >
                Message...
              </span>
              <span
                style={{
                  fontFamily: '"Inter", sans-serif',
                  fontSize: 19,
                  fontWeight: 700,
                  color: senderBubbleFrom,
                  opacity: interpolate(
                    Math.sin(t * 2.5),
                    [-1, 1],
                    [0.7, 1],
                    { easing: EASING_EXPO_OUT }
                  ),
                }}
              >
                Send
              </span>
            </div>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
