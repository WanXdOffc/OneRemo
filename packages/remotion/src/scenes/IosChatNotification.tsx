import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { EASING_EXPO_OUT, SPRING_ELASTIC_CONFIG } from "../effects/physics";
import type { SceneIosChatNotification } from "../schema";
import { useCuratedFont } from "../typography/fonts";
import type { SceneRenderContext } from "../utils/slots";

const TYPING_LEAD_FRAMES = 20;

export const IosChatNotification: React.FC<{
  props: SceneIosChatNotification["props"];
  context: SceneRenderContext;
}> = ({ props, context }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const headingFont = useCuratedFont(context.theme.fontHeading);
  const bodyFont = useCuratedFont(context.theme.fontBody);
  const monoFont = useCuratedFont("JetBrains Mono");

  const bgPhotoUrl = props.bgPhotoSlot
    ? context.slots.photos[props.bgPhotoSlot]
    : undefined;
  const headerTitle =
    context.slots.texts[props.headerTitleSlot] || "Messages";

  const isLandscape = width > height;
  const isSquare = Math.abs(width - height) < 80;
  const minSide = Math.min(width, height);
  const cardWidth = isLandscape
    ? Math.round(width * 0.48)
    : isSquare
      ? Math.round(width * 0.82)
      : Math.round(width * 0.88);

  const isLockscreen = props.style === "ios_lockscreen_notif";
  const isWhatsApp = props.style === "whatsapp_dark";

  // Count arrived messages to compute smooth upward auto-scroll offset
  const arrivedCount = props.messages.filter((m) => frame >= m.atFrame).length;
  const maxVisibleBeforeScroll = isLandscape ? 3 : isSquare ? 4 : 5;
  const overflowItems = Math.max(0, arrivedCount - maxVisibleBeforeScroll);

  const scrollTargetY = overflowItems * (isLockscreen ? 156 : 118);
  const lastArrivedFrame = props.messages
    .filter((m) => frame >= m.atFrame)
    .reduce((acc, m) => Math.max(acc, m.atFrame), 0);

  const prevOverflow = Math.max(0, overflowItems - 1);
  const prevScrollY = prevOverflow * (isLockscreen ? 156 : 118);
  const scrollSpring = spring({
    frame: Math.max(0, frame - lastArrivedFrame),
    fps,
    config: { damping: 18, stiffness: 150, mass: 0.7 },
  });
  const scrollY =
    overflowItems > 0
      ? interpolate(scrollSpring, [0, 1], [prevScrollY, scrollTargetY])
      : 0;

  // Check if any incoming message is currently in its 20-frame typing indicator window
  const typingMsg = props.messages.find(
    (m) =>
      !m.isMe &&
      frame >= Math.max(0, m.atFrame - TYPING_LEAD_FRAMES) &&
      frame < m.atFrame
  );

  const headerEnter = spring({
    frame,
    fps,
    config: SPRING_ELASTIC_CONFIG,
  });

  // Subtle ambient background drift
  const bgScale = interpolate(
    frame,
    [0, Math.max(1, context.sceneDurationInFrames)],
    [1.08, 1.15],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#090B10",
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Aesthetic Blurred Photo / Deep Atmospheric Mesh Background */}
      {bgPhotoUrl ? (
        <AbsoluteFill
          style={{
            transform: `scale(${bgScale.toFixed(4)})`,
            filter: "blur(26px) saturate(1.15)",
            opacity: 0.62,
            willChange: "transform",
          }}
        >
          <Img
            src={bgPhotoUrl}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill
          style={{
            background: isWhatsApp
              ? "radial-gradient(ellipse at 30% 25%, #11322A 0%, #0B141A 60%, #06090D 100%)"
              : "radial-gradient(ellipse at 25% 20%, #1F2B4D 0%, #0D111C 58%, #07080D 100%)",
          }}
        />
      )}

      {/* Dim Overlay + Subtle Specular Depth Vignette */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 35%, rgba(6,8,14,0.34) 0%, rgba(4,6,10,0.78) 100%)",
        }}
      />

      {/* Main Responsive Chat / Notification Stage */}
      <div
        style={{
          position: "relative",
          zIndex: 10,
          width: cardWidth,
          height: isLandscape ? "84%" : isSquare ? "84%" : "78%",
          display: "flex",
          flexDirection: "column",
          borderRadius: isLockscreen ? 0 : 38,
          backgroundColor: isLockscreen
            ? "transparent"
            : isWhatsApp
              ? "rgba(11, 20, 26, 0.86)"
              : "rgba(22, 24, 32, 0.72)",
          backdropFilter: isLockscreen ? undefined : "blur(28px)",
          WebkitBackdropFilter: isLockscreen ? undefined : "blur(28px)",
          border: isLockscreen
            ? "none"
            : "1px solid rgba(255, 255, 255, 0.14)",
          boxShadow: isLockscreen
            ? "none"
            : "0 36px 90px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.14)",
          overflow: "hidden",
        }}
      >
        {/* Top Bar (iMessage / WhatsApp Header OR Lockscreen Clock) */}
        {isLockscreen ? (
          <div
            style={{
              padding: "18px 8px 28px",
              textAlign: "center",
              opacity: headerEnter,
              transform: `translate3d(0, ${interpolate(headerEnter, [0, 1], [-18, 0]).toFixed(1)}px, 0)`,
            }}
          >
            <div
              style={{
                fontFamily: bodyFont,
                fontSize: Math.round(minSide * 0.024),
                fontWeight: 600,
                color: "rgba(255,255,255,0.8)",
                letterSpacing: "0.02em",
              }}
            >
              {headerTitle}
            </div>
            <div
              style={{
                marginTop: 4,
                fontFamily: headingFont,
                fontSize: Math.round(minSide * 0.105),
                fontWeight: 700,
                color: "#FFFFFF",
                lineHeight: 1.0,
                letterSpacing: "-0.04em",
                textShadow: "0 12px 36px rgba(0,0,0,0.45)",
              }}
            >
              09:41
            </div>
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "22px 28px",
              borderBottom: "1px solid rgba(255,255,255,0.09)",
              backgroundColor: isWhatsApp
                ? "rgba(31, 44, 52, 0.85)"
                : "rgba(255, 255, 255, 0.06)",
              opacity: headerEnter,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  background: isWhatsApp
                    ? "linear-gradient(135deg, #25D366, #128C7E)"
                    : `linear-gradient(135deg, ${context.theme.accentColor}, ${context.theme.secondaryAccent})`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: headingFont,
                  fontSize: 20,
                  fontWeight: 700,
                  color: "#FFFFFF",
                  boxShadow: "0 6px 16px rgba(0,0,0,0.28)",
                }}
              >
                {headerTitle.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <div
                  style={{
                    fontFamily: headingFont,
                    fontSize: Math.round(minSide * 0.028),
                    fontWeight: 700,
                    color: "#F8FAFC",
                    lineHeight: 1.15,
                  }}
                >
                  {headerTitle}
                </div>
                <div
                  style={{
                    marginTop: 2,
                    fontFamily: monoFont,
                    fontSize: Math.round(minSide * 0.016),
                    color: typingMsg
                      ? "#34D399"
                      : "rgba(255, 255, 255, 0.52)",
                  }}
                >
                  {typingMsg
                    ? `${typingMsg.sender} is typing...`
                    : isWhatsApp
                      ? "online"
                      : "iMessage"}
                </div>
              </div>
            </div>
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                backgroundColor: "#34D399",
                boxShadow: "0 0 12px rgba(52, 211, 153, 0.8)",
              }}
            />
          </div>
        )}

        {/* Messages / Notification Feed with Smooth Auto-Scroll */}
        <div
          style={{
            position: "relative",
            flex: 1,
            overflow: "hidden",
            padding: isLockscreen ? "4px 6px" : "26px 26px 32px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: isLockscreen ? 16 : 18,
              transform: `translate3d(0, ${(-scrollY).toFixed(1)}px, 0)`,
              willChange: "transform",
            }}
          >
            {props.messages.map((msg, idx) => {
              if (frame < msg.atFrame) return null;
              const localF = frame - msg.atFrame;
              const pop = spring({
                frame: localF,
                fps,
                config: SPRING_ELASTIC_CONFIG,
              });
              const resolvedText =
                (msg.textSlotId && context.slots.texts[msg.textSlotId]) ||
                msg.text;
              const yOffset = interpolate(pop, [0, 1], [32, 0]);
              const scale = interpolate(pop, [0, 1], [0.9, 1]);

              if (isLockscreen) {
                return (
                  <div
                    key={idx}
                    style={{
                      padding: "20px 24px",
                      borderRadius: 26,
                      backgroundColor: "rgba(255, 255, 255, 0.16)",
                      backdropFilter: "blur(26px)",
                      WebkitBackdropFilter: "blur(26px)",
                      border: "1px solid rgba(255, 255, 255, 0.24)",
                      boxShadow: "0 18px 42px rgba(0, 0, 0, 0.38)",
                      opacity: pop,
                      transform: `translate3d(0, ${yOffset.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`,
                      willChange: "transform, opacity",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: 8,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 7,
                            backgroundColor: context.theme.accentColor,
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontFamily: headingFont,
                            fontSize: 13,
                            fontWeight: 800,
                            color: "#FFFFFF",
                          }}
                        >
                          {msg.sender.slice(0, 1).toUpperCase()}
                        </span>
                        <span
                          style={{
                            fontFamily: headingFont,
                            fontSize: Math.round(minSide * 0.024),
                            fontWeight: 700,
                            color: "#FFFFFF",
                          }}
                        >
                          {msg.sender}
                        </span>
                      </div>
                      <span
                        style={{
                          fontFamily: monoFont,
                          fontSize: Math.round(minSide * 0.017),
                          color: "rgba(255,255,255,0.65)",
                        }}
                      >
                        {msg.timeLabel}
                      </span>
                    </div>
                    <p
                      style={{
                        margin: 0,
                        fontFamily: bodyFont,
                        fontSize: Math.round(minSide * 0.026),
                        fontWeight: 500,
                        lineHeight: 1.38,
                        color: "rgba(255,255,255,0.95)",
                      }}
                    >
                      {resolvedText}
                    </p>
                  </div>
                );
              }

              const bubbleBg = msg.isMe
                ? isWhatsApp
                  ? "linear-gradient(135deg, #005C4B, #02735E)"
                  : "linear-gradient(135deg, #0A84FF, #0066E0)"
                : isWhatsApp
                  ? "rgba(32, 44, 51, 0.94)"
                  : "rgba(255, 255, 255, 0.14)";

              return (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: msg.isMe ? "flex-end" : "flex-start",
                    opacity: pop,
                    transform: `translate3d(0, ${yOffset.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`,
                    transformOrigin: msg.isMe ? "right bottom" : "left bottom",
                    willChange: "transform, opacity",
                  }}
                >
                  {!msg.isMe && (
                    <span
                      style={{
                        marginBottom: 4,
                        marginLeft: 10,
                        fontFamily: bodyFont,
                        fontSize: Math.round(minSide * 0.017),
                        fontWeight: 600,
                        color: "rgba(255, 255, 255, 0.56)",
                      }}
                    >
                      {msg.sender}
                    </span>
                  )}
                  <div
                    style={{
                      maxWidth: "82%",
                      padding: "16px 22px",
                      borderRadius: msg.isMe
                        ? "24px 24px 6px 24px"
                        : "24px 24px 24px 6px",
                      background: bubbleBg,
                      border: msg.isMe
                        ? "1px solid rgba(255,255,255,0.18)"
                        : "1px solid rgba(255,255,255,0.12)",
                      boxShadow: "0 12px 28px rgba(0,0,0,0.32)",
                    }}
                  >
                    <p
                      style={{
                        margin: 0,
                        fontFamily: bodyFont,
                        fontSize: Math.round(minSide * 0.027),
                        fontWeight: 500,
                        lineHeight: 1.38,
                        color: "#FFFFFF",
                      }}
                    >
                      {resolvedText}
                    </p>
                    <div
                      style={{
                        marginTop: 6,
                        textAlign: "right",
                        fontFamily: monoFont,
                        fontSize: Math.round(minSide * 0.014),
                        color: "rgba(255,255,255,0.62)",
                      }}
                    >
                      {msg.timeLabel}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Bouncing Typing Indicator (`...`) appearing 20 frames before incoming message */}
            {typingMsg && (
              <div
                style={{
                  alignSelf: "flex-start",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "16px 22px",
                  borderRadius: "22px 22px 22px 6px",
                  backgroundColor: isWhatsApp
                    ? "rgba(32, 44, 51, 0.92)"
                    : "rgba(255, 255, 255, 0.16)",
                  backdropFilter: "blur(16px)",
                  border: "1px solid rgba(255,255,255,0.15)",
                  opacity: interpolate(
                    frame - (typingMsg.atFrame - TYPING_LEAD_FRAMES),
                    [0, 6],
                    [0, 1],
                    { easing: EASING_EXPO_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" }
                  ),
                }}
              >
                {[0, 1, 2].map((dotIdx) => {
                  const bounce =
                    Math.sin((frame / Math.max(1, fps)) * 12 - dotIdx * 1.1) * 5;
                  return (
                    <span
                      key={dotIdx}
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: "50%",
                        backgroundColor: "rgba(255,255,255,0.85)",
                        transform: `translate3d(0, ${bounce.toFixed(1)}px, 0)`,
                        willChange: "transform",
                      }}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
