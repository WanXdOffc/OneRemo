import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { ActiveWordsRenderer, AutoFitText, computeAutoFitFontSize } from "../effects/KineticText";
import { TreatedPhoto } from "../effects/TreatedPhoto";
import type { SceneSocialUiMultiappStory } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface SocialUiMultiappStoryProps {
  props: SceneSocialUiMultiappStory["props"];
  context: SceneRenderContext;
}

/**
 * `SOCIAL_UI_MULTIAPP_STORY` — 3D Macro Multi-App Social UI Stage (Batch 01 Videos 2, 3, 5, 6).
 * Covers authentic high-craft mockups for:
 * `ig_profile_follow`, `ig_notes_search`, `ios_reminder_dialog`, `ig_story_carousel`,
 * `ig_feed_post`, `tiktok_comment_reply`, `ios_calendar_scroll`, `spotify_green_lyrics`,
 * and `spotify_now_playing`.
 */
export const SocialUiMultiappStory: React.FC<SocialUiMultiappStoryProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const {
    uiMode = "ig_profile_follow",
    themeMode = "dark",
    primaryPhotoSlot,
    secondaryPhotoSlots = [],
    titleSlot,
    titleText = "@username",
    subtitleSlot,
    subtitleText = "Just now",
    bodySlot,
    bodyText = "Remember this moment?",
    actionLabel = "Follow",
    triggerActionAtFrame = 45,
    accentColor = "#0095F6",
    enable3DTilt = true,
    words = [],
  } = props;

  const t = frame / Math.max(1, fps);
  const minSide = Math.min(width, height);
  const isDark = themeMode === "dark";

  const primaryUrl = primaryPhotoSlot ? context.slots.photos[primaryPhotoSlot] : undefined;
  const extraUrls = secondaryPhotoSlots
    .map((s) => context.slots.photos[s])
    .filter((u): u is string => Boolean(u));

  const resolvedTitle = (titleSlot ? context.slots.texts[titleSlot] : undefined) ?? titleText;
  const resolvedSubtitle =
    (subtitleSlot ? context.slots.texts[subtitleSlot] : undefined) ?? subtitleText;
  const resolvedBody = (bodySlot ? context.slots.texts[bodySlot] : undefined) ?? bodyText;

  const enterSpring = spring({
    frame,
    fps,
    config: { damping: 15, stiffness: 150 },
  });
  const triggered = frame >= triggerActionAtFrame;
  const actionSpring = triggered
    ? spring({
        frame: frame - triggerActionAtFrame,
        fps,
        config: { damping: 11, stiffness: 260 },
      })
    : 0;

  const rotX = enable3DTilt ? 5.5 + Math.sin(t * 1.1) * 2.2 : 0;
  const rotY = enable3DTilt ? -7.5 + Math.cos(t * 0.9) * 3.5 : 0;
  const camZoom = 1.0 + Math.sin(t * 0.8) * 0.025 + actionSpring * 0.04;

  const cardBg = isDark ? "#121318" : "#FFFFFF";
  const surfaceBg = isDark ? "#1E2028" : "#F3F4F6";
  const textMain = isDark ? "#F5F7FA" : "#111318";
  const textSub = isDark ? "#9CA3AF" : "#6B7280";
  const borderCol = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.09)";

  const stageW = Math.min(Math.round(width * 0.86), 880);

  const renderUiBody = () => {
    switch (uiMode) {
      case "spotify_green_lyrics": {
        const spotifyGreen = "#1DB954";
        return (
          <div
            style={{
              width: stageW,
              borderRadius: 32,
              backgroundColor: spotifyGreen,
              padding: "44px 40px",
              boxShadow: "0 36px 90px rgba(0,0,0,0.55)",
              display: "flex",
              flexDirection: "column",
              gap: 28,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <div
                style={{
                  width: 78,
                  height: 78,
                  borderRadius: 14,
                  overflow: "hidden",
                  backgroundColor: "#0E1117",
                  flexShrink: 0,
                }}
              >
                {primaryUrl && (
                  <TreatedPhoto
                    src={primaryUrl}
                    treatment="clean"
                    objectFit="cover"
                  />
                )}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <AutoFitText
                  text={resolvedTitle}
                  maxWidth={stageW - 180}
                  maxFontSize={32}
                  minFontSize={20}
                  maxLines={1}
                  font="Plus Jakarta Sans"
                  textColor="#09120D"
                  accentColor="#09120D"
                  align="left"
                  fontWeight={800}
                />
                <span
                  style={{
                    fontFamily: '"Inter", sans-serif',
                    fontSize: 22,
                    fontWeight: 600,
                    color: "rgba(9,18,13,0.72)",
                  }}
                >
                  {resolvedSubtitle}
                </span>
              </div>
            </div>

            <div style={{ padding: "12px 0" }}>
              <AutoFitText
                text={resolvedBody}
                maxWidth={stageW - 80}
                maxFontSize={54}
                minFontSize={28}
                maxLines={4}
                font="Plus Jakarta Sans"
                textColor="#FFFFFF"
                accentColor="#09120D"
                align="left"
                fontWeight={800}
                animation="word_highlight"
                atFrame={6}
              />
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                borderTop: "2px solid rgba(9,18,13,0.16)",
                paddingTop: 18,
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: 18,
                fontWeight: 700,
                color: "#09120D",
              }}
            >
              <span>● SPOTIFY LYRICS</span>
              <span>01:24 / 03:42</span>
            </div>
          </div>
        );
      }

      case "spotify_now_playing": {
        const progressPct = interpolate(frame, [0, 180], [28, 78], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <div
            style={{
              width: stageW,
              borderRadius: 36,
              background: "linear-gradient(165deg, #242A36 0%, #101216 100%)",
              border: "1.5px solid rgba(255,255,255,0.14)",
              padding: "38px 36px",
              boxShadow: "0 40px 96px rgba(0,0,0,0.72)",
              display: "flex",
              flexDirection: "column",
              gap: 26,
            }}
          >
            <div
              style={{
                width: "100%",
                aspectRatio: "1 / 1",
                borderRadius: 22,
                overflow: "hidden",
                boxShadow: "0 20px 54px rgba(0,0,0,0.55)",
                backgroundColor: "#1B1F2A",
              }}
            >
              {primaryUrl && (
                <TreatedPhoto
                  src={primaryUrl}
                  treatment="clean"
                  objectFit="cover"
                />
              )}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <AutoFitText
                  text={resolvedTitle}
                  maxWidth={stageW - 140}
                  maxFontSize={36}
                  minFontSize={22}
                  maxLines={1}
                  font="Plus Jakarta Sans"
                  textColor="#FFFFFF"
                  accentColor="#1DB954"
                  align="left"
                  fontWeight={800}
                />
                <span style={{ fontFamily: '"Inter", sans-serif', fontSize: 22, color: "#9CA3AF" }}>
                  {resolvedSubtitle}
                </span>
              </div>
              <div
                style={{
                  fontSize: 34,
                  transform: `scale(${(1 + actionSpring * 0.25).toFixed(3)})`,
                  color: triggered ? "#1DB954" : "#9CA3AF",
                }}
              >
                ♥
              </div>
            </div>
            {/* Scrubber */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div
                style={{
                  height: 8,
                  borderRadius: 999,
                  backgroundColor: "rgba(255,255,255,0.18)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${progressPct.toFixed(1)}%`,
                    height: "100%",
                    backgroundColor: "#FFFFFF",
                    borderRadius: 999,
                  }}
                />
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontFamily: '"JetBrains Mono", monospace',
                  fontSize: 16,
                  color: "#9CA3AF",
                }}
              >
                <span>1:12</span>
                <span>3:28</span>
              </div>
            </div>
          </div>
        );
      }

      case "ios_reminder_dialog": {
        return (
          <div
            style={{
              width: Math.min(stageW, 760),
              borderRadius: 32,
              backgroundColor: isDark ? "rgba(32,33,38,0.94)" : "rgba(255,255,255,0.96)",
              border: `1.5px solid ${borderCol}`,
              boxShadow: "0 36px 90px rgba(0,0,0,0.48)",
              overflow: "hidden",
              textAlign: "center",
            }}
          >
            <div style={{ padding: "40px 36px 32px", display: "flex", flexDirection: "column", gap: 14, alignItems: "center" }}>
              <div
                style={{
                  padding: "6px 16px",
                  borderRadius: 999,
                  backgroundColor: `${accentColor}22`,
                  color: accentColor,
                  fontFamily: '"Inter", sans-serif',
                  fontSize: 17,
                  fontWeight: 700,
                }}
              >
                {resolvedSubtitle}
              </div>
              <AutoFitText
                text={resolvedTitle}
                maxWidth={680}
                maxFontSize={38}
                minFontSize={22}
                maxLines={2}
                font="Inter"
                textColor={textMain}
                accentColor={accentColor}
                fontWeight={800}
                animation="spring_pop"
              />
              <AutoFitText
                text={resolvedBody}
                maxWidth={660}
                maxFontSize={28}
                minFontSize={18}
                maxLines={3}
                font="Inter"
                textColor={textSub}
                accentColor={accentColor}
                fontWeight={500}
                animation="spring_pop"
              />
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                borderTop: `1.5px solid ${borderCol}`,
              }}
            >
              <div
                style={{
                  padding: "24px 16px",
                  borderRight: `1.5px solid ${borderCol}`,
                  fontFamily: '"Inter", sans-serif',
                  fontSize: 24,
                  fontWeight: 500,
                  color: textSub,
                }}
              >
                Later
              </div>
              <div
                style={{
                  padding: "24px 16px",
                  fontFamily: '"Inter", sans-serif',
                  fontSize: 24,
                  fontWeight: 800,
                  color: accentColor,
                  backgroundColor: triggered ? `${accentColor}24` : "transparent",
                  transform: `scale(${(1 - Math.sin(actionSpring * Math.PI) * 0.08).toFixed(3)})`,
                }}
              >
                {actionLabel}
              </div>
            </div>
          </div>
        );
      }

      case "tiktok_comment_reply": {
        return (
          <div
            style={{
              width: stageW,
              borderRadius: 28,
              backgroundColor: "#FFFFFF",
              padding: "28px 30px",
              boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
              display: "flex",
              flexDirection: "column",
              gap: 18,
              color: "#111318",
            }}
          >
            <span
              style={{
                fontFamily: '"Inter", sans-serif',
                fontSize: 20,
                fontWeight: 600,
                color: "#6B7280",
              }}
            >
              Reply to {resolvedTitle}&apos;s comment
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <div
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: "50%",
                  overflow: "hidden",
                  backgroundColor: "#E5E7EB",
                  flexShrink: 0,
                }}
              >
                {primaryUrl && (
                  <TreatedPhoto
                    src={primaryUrl}
                    treatment="clean"
                    objectFit="cover"
                  />
                )}
              </div>
              <AutoFitText
                text={resolvedBody}
                maxWidth={stageW - 150}
                maxFontSize={36}
                minFontSize={22}
                maxLines={3}
                font="Inter"
                textColor="#111318"
                accentColor="#FE2C55"
                align="left"
                fontWeight={700}
              />
            </div>
          </div>
        );
      }

      case "ios_calendar_scroll": {
        const scrollShift = interpolate(frame, [0, 140], [0, -160], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <div
            style={{
              width: stageW,
              borderRadius: 34,
              backgroundColor: cardBg,
              border: `1.5px solid ${borderCol}`,
              padding: "32px 30px",
              boxShadow: "0 36px 90px rgba(0,0,0,0.5)",
              overflow: "hidden",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 22 }}>
              <AutoFitText
                text={resolvedTitle}
                maxWidth={stageW - 220}
                maxFontSize={40}
                minFontSize={24}
                maxLines={1}
                font="Inter"
                textColor="#EF4444"
                accentColor="#EF4444"
                align="left"
                fontWeight={800}
              />
              <span style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: 20, color: textSub }}>
                {resolvedSubtitle}
              </span>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(7, 1fr)",
                gap: 12,
                transform: `translate3d(0px, ${(scrollShift * 0.2).toFixed(1)}px, 0px)`,
              }}
            >
              {Array.from({ length: 28 }).map((_, d) => {
                const day = d + 1;
                const isSelected = day === 14 || (triggered && day === 28);
                return (
                  <div
                    key={day}
                    style={{
                      height: 68,
                      borderRadius: 16,
                      backgroundColor: isSelected ? "#EF4444" : surfaceBg,
                      color: isSelected ? "#FFFFFF" : textMain,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontFamily: '"Inter", sans-serif',
                      fontSize: 24,
                      fontWeight: isSelected ? 800 : 600,
                    }}
                  >
                    {day}
                  </div>
                );
              })}
            </div>
          </div>
        );
      }

      case "ig_notes_search":
      case "ig_story_carousel":
      case "ig_feed_post":
      case "ig_profile_follow":
      default: {
        const isFollowed = triggered;
        return (
          <div
            style={{
              width: stageW,
              borderRadius: 34,
              backgroundColor: cardBg,
              border: `1.5px solid ${borderCol}`,
              padding: "34px 32px",
              boxShadow: "0 40px 100px rgba(0,0,0,0.62)",
              display: "flex",
              flexDirection: "column",
              gap: 24,
            }}
          >
            {/* Header / Profile Row */}
            <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
              <div
                style={{
                  width: 112,
                  height: 112,
                  borderRadius: "50%",
                  padding: 4,
                  background: "linear-gradient(135deg, #F58529, #DD2A7B, #8134AF)",
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    borderRadius: "50%",
                    overflow: "hidden",
                    border: `4px solid ${cardBg}`,
                    backgroundColor: surfaceBg,
                  }}
                >
                  {primaryUrl && (
                    <TreatedPhoto
                      src={primaryUrl}
                      treatment="clean"
                      objectFit="cover"
                    />
                  )}
                </div>
              </div>

              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                <AutoFitText
                  text={resolvedTitle}
                  maxWidth={stageW - 210}
                  maxFontSize={36}
                  minFontSize={22}
                  maxLines={1}
                  font="Inter"
                  textColor={textMain}
                  accentColor={accentColor}
                  align="left"
                  fontWeight={800}
                  animation="spring_pop"
                />
                <span style={{ fontFamily: '"Inter", sans-serif', fontSize: 21, color: textSub }}>
                  {resolvedSubtitle}
                </span>
                <div style={{ display: "flex", gap: 24, marginTop: 4, fontFamily: '"Inter", sans-serif', fontSize: 19, color: textMain }}>
                  <span><strong>128</strong> posts</span>
                  <span><strong>24.8K</strong> followers</span>
                </div>
              </div>
            </div>

            {/* Bio / Note / Feed Caption */}
            <AutoFitText
              text={resolvedBody}
              maxWidth={stageW - 64}
              maxFontSize={28}
              minFontSize={19}
              maxLines={3}
              font="Inter"
              textColor={textMain}
              accentColor={accentColor}
              align="left"
              fontWeight={500}
              animation="spring_pop"
            />

            {/* Follow / Following Button with spring press animation */}
            <div style={{ display: "flex", gap: 14 }}>
              <div
                style={{
                  flex: 1,
                  padding: "16px 24px",
                  borderRadius: 14,
                  textAlign: "center",
                  backgroundColor: isFollowed ? surfaceBg : accentColor,
                  color: isFollowed ? textMain : "#FFFFFF",
                  fontFamily: '"Inter", sans-serif',
                  fontSize: 23,
                  fontWeight: 700,
                  transform: `scale(${(1 - Math.sin(actionSpring * Math.PI) * 0.08).toFixed(3)})`,
                }}
              >
                {isFollowed ? "Following ✓" : actionLabel}
              </div>
              <div
                style={{
                  flex: 1,
                  padding: "16px 24px",
                  borderRadius: 14,
                  textAlign: "center",
                  backgroundColor: surfaceBg,
                  color: textMain,
                  fontFamily: '"Inter", sans-serif',
                  fontSize: 23,
                  fontWeight: 700,
                }}
              >
                Message
              </div>
            </div>

            {/* 3-Column Mini Photo Grid / Story Strip */}
            {(extraUrls.length > 0 || primaryUrl) && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
                {[0, 1, 2].map((i) => {
                  const u = extraUrls[i] ?? primaryUrl;
                  return (
                    <div
                      key={i}
                      style={{
                        aspectRatio: "1 / 1",
                        borderRadius: 12,
                        overflow: "hidden",
                        backgroundColor: surfaceBg,
                      }}
                    >
                      {u && (
                        <TreatedPhoto
                          src={u}
                          treatment="clean"
                          objectFit="cover"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      }
    }
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: isDark ? "#06070B" : "#ECEFF4",
        justifyContent: "center",
        alignItems: "center",
        perspective: "1300px",
        overflow: "hidden",
      }}
    >
      {/* Subtle Ambient Aura */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 42%, ${accentColor}2A 0%, transparent 62%)`,
          pointerEvents: "none",
        }}
      />

      {/* 3D Macro Card Container */}
      <div
        style={{
          transformStyle: "preserve-3d",
          transform: `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(
            2
          )}deg) scale(${(
            interpolate(enterSpring, [0, 1], [0.88, 1]) * camZoom
          ).toFixed(4)})`,
          opacity: interpolate(enterSpring, [0, 0.5], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        {renderUiBody()}
      </div>

      {/* Optional Timed Lyrics Overlay */}
      {words.length > 0 && (
        <AbsoluteFill
          style={{
            justifyContent: "flex-end",
            alignItems: "center",
            paddingBottom: Math.round(height * 0.08),
            pointerEvents: "none",
          }}
        >
          <ActiveWordsRenderer
            words={words}
            font={context.theme.fontHeading}
            fontSize={computeAutoFitFontSize(
              words[0]?.text ?? "STORY",
              Math.round(width * 0.86),
              Math.round(minSide * 0.072),
              30,
              2
            )}
            textColor={isDark ? "#FFFFFF" : "#111318"}
            accentColor={accentColor}
            highlightStyle="pill"
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
