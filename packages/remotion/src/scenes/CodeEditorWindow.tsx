import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { useCuratedFont } from "../effects/KineticText";
import { EASING_EXPO_OUT, SPRING_ELASTIC_CONFIG } from "../effects/physics";
import type { CodeEditorTheme, SceneCodeEditorWindow } from "../schema";
import type { SceneRenderContext } from "../utils/slots";

export interface CodeEditorWindowProps {
  props: SceneCodeEditorWindow["props"];
  context: SceneRenderContext;
}

interface EditorPalette {
  windowBg: string;
  titleBarBg: string;
  tabBg: string;
  border: string;
  gutterText: string;
  plainText: string;
  keyword: string;
  cyan: string;
  orange: string;
  yellow: string;
  comment: string;
  errorColor: string;
  highlightRowBg: string;
  highlightBar: string;
  terminalBg: string;
  terminalPrompt: string;
}

const EDITOR_THEMES: Record<CodeEditorTheme, EditorPalette> = {
  dark: {
    windowBg: "#030407",
    titleBarBg: "#0A0C12",
    tabBg: "#030407",
    border: "#1C202E",
    gutterText: "#4A5268",
    plainText: "#E6ECF5",
    keyword: "#C678DD", // Neon purple
    cyan: "#56B6C2", // Neon cyan
    orange: "#E5A04C", // Neon orange
    yellow: "#E5C07B", // Neon yellow
    comment: "#5C6370",
    errorColor: "#E05252", // Emotional error crimson
    highlightRowBg: "rgba(255, 255, 255, 0.05)",
    highlightBar: "#56B6C2",
    terminalBg: "#06070B",
    terminalPrompt: "#E05252",
  },
  monokai: {
    windowBg: "#272822",
    titleBarBg: "#1E1F1C",
    tabBg: "#272822",
    border: "#3E3D32",
    gutterText: "#75715E",
    plainText: "#F8F8F2",
    keyword: "#F92672",
    cyan: "#66D9EF",
    orange: "#FD971F",
    yellow: "#E6DB74",
    comment: "#75715E",
    errorColor: "#E05252",
    highlightRowBg: "rgba(255, 255, 255, 0.06)",
    highlightBar: "#F92672",
    terminalBg: "#1B1C18",
    terminalPrompt: "#A6E22E",
  },
  dracula: {
    windowBg: "#282A36",
    titleBarBg: "#21222C",
    tabBg: "#282A36",
    border: "#44475A",
    gutterText: "#6272A4",
    plainText: "#F8F8F2",
    keyword: "#FF79C6",
    cyan: "#8BE9FD",
    orange: "#FFB86C",
    yellow: "#F1FA8C",
    comment: "#6272A4",
    errorColor: "#FF5555",
    highlightRowBg: "rgba(255, 255, 255, 0.06)",
    highlightBar: "#BD93F9",
    terminalBg: "#191A21",
    terminalPrompt: "#50FA7B",
  },
};

const PURPLE_KEYWORDS = new Set([
  "fn",
  "let",
  "mut",
  "pub",
  "struct",
  "impl",
  "match",
  "import",
  "from",
  "export",
  "default",
  "const",
  "var",
  "function",
  "return",
  "async",
  "await",
  "type",
  "interface",
  "class",
  "extends",
  "new",
  "if",
  "else",
  "for",
  "while",
  "true",
  "false",
  "null",
  "undefined",
  "def",
  "but",
  "that",
  "its_been",
  "thats",
  "im",
  "with",
  "in",
  "as",
]);

const CYAN_IDENTIFIERS = new Set([
  "december",
  "is_never",
  "permanent",
  "lonely",
  "the_last_thing",
  "on",
  "hope",
  "wish",
  "get",
  "doors",
]);

const YELLOW_IDENTIFIERS = new Set([
  "remember",
  "ballroom_floor",
  "less",
  "more",
  "tonight",
  "the_floor",
]);

const ORANGE_IDENTIFIERS = new Set([
  "pain",
  "i",
  "you",
  "your",
  "house",
  "a",
  "long",
  "id_known",
  "was",
  "me",
]);

interface Token {
  text: string;
  kind: "plain" | "keyword" | "cyan" | "orange" | "yellow" | "comment" | "error" | "punct";
}

/**
 * Tokenizes `visibleLine` while looking up each token's semantic color against
 * `fullLine` (if provided) so partially typed words NEVER flicker white while
 * being typed (e.g., `(perma|` is cyan immediately, `its_kill|` is red immediately).
 */
function tokenizeLine(
  line: string,
  errorTokens: string[],
  fullLine?: string
): Token[] {
  const fullTokens =
    fullLine && fullLine !== line ? tokenizeLine(fullLine, errorTokens) : null;

  if (fullTokens) {
    const sliced: Token[] = [];
    let remaining = line.length;
    for (const tok of fullTokens) {
      if (remaining <= 0) break;
      if (tok.text.length <= remaining) {
        sliced.push(tok);
        remaining -= tok.text.length;
      } else {
        sliced.push({ text: tok.text.slice(0, remaining), kind: tok.kind });
        remaining = 0;
      }
    }
    return sliced;
  }

  const tokens: Token[] = [];
  let i = 0;

  while (i < line.length) {
    // Line comments
    if ((line[i] === "/" && line[i + 1] === "/") || line[i] === "#") {
      tokens.push({ text: line.slice(i), kind: "comment" });
      break;
    }

    // Strings -> cyan
    if (line[i] === '"' || line[i] === "'" || line[i] === "`") {
      const quote = line[i];
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === "\\" && j + 1 < line.length) {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j++;
          break;
        }
        j++;
      }
      tokens.push({ text: line.slice(i, j), kind: "cyan" });
      i = j;
      continue;
    }

    // Operators / Braces / Parens -> yellow accent
    if (
      (line[i] === "-" && line[i + 1] === ">") ||
      (line[i] === ">" && line[i + 1] === "=") ||
      (line[i] === ":" && line[i + 1] === ":")
    ) {
      tokens.push({ text: line.slice(i, i + 2), kind: "cyan" });
      i += 2;
      continue;
    }

    if ("{}()".includes(line[i])) {
      tokens.push({ text: line[i], kind: "yellow" });
      i += 1;
      continue;
    }

    // Numbers -> orange
    if (/[0-9]/.test(line[i]) && (i === 0 || !/[A-Za-z_]/.test(line[i - 1]))) {
      let j = i;
      while (j < line.length && /[0-9._]/.test(line[j])) j++;
      tokens.push({ text: line.slice(i, j), kind: "orange" });
      i = j;
      continue;
    }

    // Identifiers & keywords
    if (/[A-Za-z_$]/.test(line[i])) {
      let j = i;
      while (j < line.length && /[A-Za-z0-9_$]/.test(line[j])) j++;
      const word = line.slice(i, j);
      const isErr = errorTokens.some((err) => word.includes(err));

      if (isErr) {
        tokens.push({ text: word, kind: "error" });
      } else if (PURPLE_KEYWORDS.has(word)) {
        tokens.push({ text: word, kind: "keyword" });
      } else if (/^[A-Z]/.test(word) || CYAN_IDENTIFIERS.has(word)) {
        tokens.push({ text: word, kind: "cyan" });
      } else if (YELLOW_IDENTIFIERS.has(word)) {
        tokens.push({ text: word, kind: "yellow" });
      } else if (ORANGE_IDENTIFIERS.has(word)) {
        tokens.push({ text: word, kind: "orange" });
      } else if (line[j] === "(") {
        tokens.push({ text: word, kind: "cyan" });
      } else if (line[j] === ".") {
        tokens.push({ text: word, kind: "orange" });
      } else {
        tokens.push({ text: word, kind: "plain" });
      }
      i = j;
      continue;
    }

    // Punctuation / Whitespace
    let j = i + 1;
    while (j < line.length && !/[A-Za-z0-9_$"'\`/#{}():>-]/.test(line[j])) {
      j++;
    }
    tokens.push({ text: line.slice(i, j), kind: "punct" });
    i = j;
  }

  return tokens;
}

function tokenColor(kind: Token["kind"], palette: EditorPalette): string {
  switch (kind) {
    case "keyword":
      return palette.keyword;
    case "cyan":
      return palette.cyan;
    case "orange":
      return palette.orange;
    case "yellow":
      return palette.yellow;
    case "comment":
      return palette.comment;
    case "error":
      return palette.errorColor;
    case "punct":
    case "plain":
      return palette.plainText;
  }
}

interface MacroTypingState {
  allLines: string[];
  visibleLines: string[];
  lineStartMap: number[];
  activeLineIdx: number;
  activeColFloat: number;
  prevLineEndCol: number;
  activeLineStartFrame: number;
  isTypingDone: boolean;
}

function computeMacroTypingState(
  codeSnippet: string,
  frame: number,
  fps: number,
  typingSpeed: number,
  lineStartFrames?: number[]
): MacroTypingState {
  const allLines = codeSnippet.split("\n");
  const lineStartMap: number[] = [];

  if (lineStartFrames && lineStartFrames.length > 0) {
    for (let i = 0; i < allLines.length; i++) {
      const explicit = lineStartFrames[i];
      if (explicit !== undefined) {
        lineStartMap.push(explicit);
      } else {
        const last = lineStartMap[i - 1] ?? 0;
        lineStartMap.push(last + 60);
      }
    }
  } else {
    let cursorFrame = 6;
    for (let i = 0; i < allLines.length; i++) {
      lineStartMap.push(Math.round(cursorFrame));
      cursorFrame += Math.max(
        18,
        ((allLines[i].length + 2) / Math.max(1, typingSpeed)) * fps
      );
    }
  }

  const visibleLines: string[] = [];
  let activeLineIdx = 0;
  let activeColFloat = 0;
  let allDone = true;

  for (let i = 0; i < allLines.length; i++) {
    const fullLine = allLines[i];
    const startF = lineStartMap[i];
    if (frame < startF) {
      allDone = false;
      break;
    }

    const nextStartF = lineStartMap[i + 1];
    // Preserve leading indentation immediately so typing starts cleanly on the first code char
    const leadingIndent = fullLine.length - fullLine.trimStart().length;
    const codeBodyLen = Math.max(1, fullLine.length - leadingIndent);
    const elapsedFrames = Math.max(0, frame - startF);

    let typedBodyFloat: number;
    if (nextStartF !== undefined && nextStartF > startF) {
      // Type smoothly across ~78% of the vocal window for this line
      const typingWindow = Math.max(12, (nextStartF - startF) * 0.78);
      typedBodyFloat = Math.min(codeBodyLen, (elapsedFrames / typingWindow) * codeBodyLen);
    } else {
      typedBodyFloat = Math.min(
        codeBodyLen,
        (elapsedFrames / Math.max(1, fps)) * typingSpeed
      );
    }

    const totalFloat = Math.min(fullLine.length, leadingIndent + typedBodyFloat);
    const visibleCharCount = Math.min(
      fullLine.length,
      Math.max(leadingIndent + 1, Math.floor(totalFloat))
    );

    if (visibleCharCount < fullLine.length) {
      allDone = false;
    }

    visibleLines.push(fullLine.slice(0, visibleCharCount));
    activeLineIdx = i;
    activeColFloat = totalFloat;
  }

  if (visibleLines.length === 0) {
    visibleLines.push("");
  }

  const prevLineEndCol =
    activeLineIdx > 0 ? allLines[activeLineIdx - 1].length : 0;

  return {
    allLines,
    visibleLines,
    lineStartMap,
    activeLineIdx,
    activeColFloat,
    prevLineEndCol,
    activeLineStartFrame: lineStartMap[activeLineIdx] ?? 0,
    isTypingDone: allDone && visibleLines.length === allLines.length,
  };
}

export const CodeEditorWindow: React.FC<CodeEditorWindowProps> = ({
  props,
  context,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const { theme, backgroundColor, sceneDurationInFrames } = context;

  const monoFont = useCuratedFont("JetBrains Mono");
  const uiFont = useCuratedFont(theme.fontBody);
  const palette = EDITOR_THEMES[props.theme];

  const typing = computeMacroTypingState(
    props.codeSnippet,
    frame,
    fps,
    props.typingSpeed,
    props.lineStartFrames
  );

  const highlightSet = new Set(props.highlightLines);
  const cursorVisible = Math.floor(frame / 14) % 2 === 0;

  // =========================================================================
  // 3D MACRO CURSOR-FOLLOW ARCHITECTURE (matches `lirik vscode.mp4`!)
  // =========================================================================
  if (props.cameraMode === "macro_follow") {
    // Huge macro typography (62px JetBrains Mono Bold -> only 4–6 lines fill 1080x1920!)
    const fontSizePx = 62;
    const lineHeightPx = 104;
    const charWidthPx = fontSizePx * 0.602; // Exact JetBrains Mono advance width (~37.3px)
    const gutterWidthPx = 108;
    const contentPadTopPx = 120;

    // 1. Cumulative Spring-Damped Vertical Scroll (zero snapping on newline!)
    let smoothLineIdx = 0;
    for (let i = 1; i < typing.allLines.length; i++) {
      const startF = typing.lineStartMap[i];
      if (frame >= startF) {
        smoothLineIdx += spring({
          frame: frame - startF,
          fps,
          config: { damping: 18, stiffness: 110, mass: 0.85 },
        });
      }
    }

    // 2. Spring-Damped Horizontal Cursor Return + Continuous Sub-Pixel Typing Follow
    const lineReturnSpring = spring({
      frame: Math.max(0, frame - typing.activeLineStartFrame),
      fps,
      config: { damping: 16, stiffness: 120, mass: 0.75 },
    });
    const smoothCol =
      typing.activeLineIdx === 0
        ? typing.activeColFloat
        : interpolate(
            lineReturnSpring,
            [0, 1],
            [typing.prevLineEndCol, typing.activeColFloat]
          );

    const smoothCursorX = gutterWidthPx + smoothCol * charWidthPx;
    const smoothCursorY = contentPadTopPx + smoothLineIdx * lineHeightPx;

    // Smooth camera pull-out in final ~85 frames to reveal VS Code TERMINAL
    const pullOutStart = Math.max(40, sceneDurationInFrames - 88);
    const pullOutProgress = props.showTerminalOutput
      ? interpolate(frame, [pullOutStart, sceneDurationInFrames - 22], [0, 1], {
          easing: EASING_EXPO_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

    // Organic 3D monitor perspective:
    // Base rotateX(14deg) rotateY(-18deg) rotateZ(-8deg)
    // + slow breathing drift Math.sin(frame / 45) * 2.5deg
    // + subtle spring-damped angle variation every 4 lyric lines!
    const phraseGroup = Math.floor(smoothLineIdx / 4);
    const phraseSwing = Math.sin(phraseGroup * 1.4) * 3.2;
    const breathX = Math.sin(frame / 45) * 2.5;
    const breathY = Math.cos(frame / 54) * 2.2;
    const breathZ = Math.sin(frame / 62) * 1.4;

    const rotX = interpolate(pullOutProgress, [0, 1], [14 + breathX, 6]);
    const rotY = interpolate(
      pullOutProgress,
      [0, 1],
      [-18 + breathY + phraseSwing, -5]
    );
    const rotZ = interpolate(
      pullOutProgress,
      [0, 1],
      [-8 + breathZ - phraseSwing * 0.45, -2]
    );

    const stageScale = interpolate(pullOutProgress, [0, 1], [1.0, 0.56]);

    // Keep glowing vertical cursor anchored in center area of screen (50% X, 49% Y)
    const camTranslateX = interpolate(
      pullOutProgress,
      [0, 1],
      [width * 0.5 - smoothCursorX, width * 0.5 - 640]
    );
    const camTranslateY = interpolate(
      pullOutProgress,
      [0, 1],
      [height * 0.49 - smoothCursorY, height * 0.48 - smoothCursorY + 120]
    );

    // Cursor color dynamically matches the exact token currently being typed!
    const activeLineText = typing.visibleLines[typing.activeLineIdx] ?? "";
    const activeFullLine = typing.allLines[typing.activeLineIdx] ?? activeLineText;
    const activeLineTokens = tokenizeLine(
      activeLineText,
      props.errorTokens,
      activeFullLine
    );
    const lastActiveTokenKind =
      activeLineTokens[activeLineTokens.length - 1]?.kind ?? "plain";
    const isTypingError = lastActiveTokenKind === "error";
    const cursorColor =
      lastActiveTokenKind === "error"
        ? palette.errorColor
        : lastActiveTokenKind === "cyan"
          ? palette.cyan
          : "#FFFFFF";

    const showAutocomplete =
      activeLineText.includes("remem") && !activeLineText.includes("remember()");

    const terminalChars = props.showTerminalOutput
      ? Math.min(
          props.terminalText.length,
          Math.floor(Math.max(0, (frame - pullOutStart - 6) / Math.max(1, fps)) * 85)
        )
      : 0;

    return (
      <AbsoluteFill
        style={{
          backgroundColor: "#030407",
          overflow: "hidden",
          perspective: "950px",
        }}
      >
        {/* Subtle ambient monitor screen backlight */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "49%",
            width: 960,
            height: 620,
            borderRadius: "50%",
            transform: "translate3d(-50%, -50%, 0)",
            background: isTypingError
              ? "radial-gradient(circle, rgba(224,82,82,0.16) 0%, transparent 72%)"
              : "radial-gradient(circle, rgba(86,182,194,0.13) 0%, transparent 72%)",
            filter: "blur(64px)",
            pointerEvents: "none",
          }}
        />

        {/* 3D Rotated Macro Monitor Plane */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            transformStyle: "preserve-3d",
            transform: `translate3d(0, 0, 0) scale(${stageScale.toFixed(4)}) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg)`,
            transformOrigin: "50% 49%",
            willChange: "transform",
          }}
        >
          {/* Spring-Damped Cursor-Follow Code Canvas */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 2400,
              transform: `translate3d(${camTranslateX.toFixed(2)}px, ${camTranslateY.toFixed(2)}px, 0)`,
              willChange: "transform",
            }}
          >
            {/* Subtle VS Code Breadcrumbs Header */}
            <div
              style={{
                padding: "16px 40px 24px 108px",
                fontFamily: monoFont,
                fontSize: 28,
                fontWeight: 600,
                color: palette.gutterText,
                opacity: 0.7,
                display: "flex",
                alignItems: "center",
                gap: 16,
              }}
            >
              <span style={{ color: palette.orange }}>●</span>
              <span>{props.breadcrumb || `src > ${props.fileName}`}</span>
            </div>

            {/* Code Block */}
            <div
              style={{
                paddingTop: contentPadTopPx - 68,
                paddingBottom: 80,
                fontFamily: monoFont,
                fontSize: fontSizePx,
                fontWeight: 700,
                lineHeight: `${lineHeightPx}px`,
                letterSpacing: "-0.01em",
              }}
            >
              {typing.visibleLines.map((lineText, idx) => {
                const lineNum = idx + 1;
                const distFromActive = Math.abs(idx - smoothLineIdx);
                const isActive = idx === typing.activeLineIdx;
                const fullLine = typing.allLines[idx] ?? lineText;
                const tokens = tokenizeLine(lineText, props.errorTokens, fullLine);

                // Smooth spotlight opacity & depth-of-field blur for lines above/below active line
                const lineOpacity = isActive
                  ? 1
                  : interpolate(distFromActive, [0.4, 1.2, 2.5], [0.95, 0.42, 0.25], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    });
                const dofBlur = isActive
                  ? 0
                  : interpolate(distFromActive, [0.5, 1.3], [0, 1.5], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    });

                return (
                  <div
                    key={lineNum}
                    style={{
                      position: "relative",
                      display: "flex",
                      alignItems: "center",
                      height: lineHeightPx,
                      backgroundColor: isActive
                        ? "rgba(255, 255, 255, 0.05)"
                        : "transparent",
                      borderRadius: 12,
                      opacity: lineOpacity,
                      filter: dofBlur > 0.15 ? `blur(${dofBlur.toFixed(2)}px)` : undefined,
                      willChange: "opacity, filter",
                    }}
                  >
                    {/* Line Number Gutter */}
                    <div
                      style={{
                        width: gutterWidthPx,
                        paddingRight: 28,
                        textAlign: "right",
                        fontSize: 30,
                        fontWeight: 600,
                        color: isActive ? "#8B95B0" : palette.gutterText,
                        opacity: isActive ? 0.72 : 0.35,
                        flexShrink: 0,
                      }}
                    >
                      {String(lineNum).padStart(2, "0")}
                    </div>

                    {/* Neon Highlighted Tokens */}
                    <div style={{ position: "relative", whiteSpace: "pre" }}>
                      {tokens.map((tok, tIdx) => {
                        const col = tokenColor(tok.kind, palette);
                        const tokenGlow = isActive
                          ? `0 0 18px ${col}CC, 0 0 40px ${col}55`
                          : `0 0 10px ${col}33`;
                        return (
                          <span
                            key={tIdx}
                            style={{
                              color: col,
                              textShadow: tokenGlow,
                              textDecoration:
                                tok.kind === "error"
                                  ? `underline wavy ${palette.errorColor}`
                                  : undefined,
                              textDecorationThickness:
                                tok.kind === "error" ? "3px" : undefined,
                              textUnderlineOffset:
                                tok.kind === "error" ? "10px" : undefined,
                            }}
                          >
                            {tok.text}
                          </span>
                        );
                      })}

                      {/* Glowing Vertical Cursor (width: 5px, box-shadow: 0 0 18px) */}
                      {isActive && (
                        <span
                          style={{
                            display: "inline-block",
                            width: 5,
                            height: fontSizePx + 8,
                            backgroundColor: cursorColor,
                            boxShadow: `0 0 18px ${cursorColor}, 0 0 34px ${cursorColor}`,
                            marginLeft: 3,
                            verticalAlign: "middle",
                            borderRadius: 2,
                            opacity: !typing.isTypingDone || cursorVisible ? 1 : 0.25,
                          }}
                        />
                      )}

                      {/* Subtle Glass Reflection below Active Line (scaleY(-0.55), opacity 0.12, blur 2px) */}
                      {isActive && lineText.trim().length > 0 && (
                        <div
                          style={{
                            position: "absolute",
                            top: lineHeightPx - 16,
                            left: 0,
                            whiteSpace: "pre",
                            transform: "translate3d(0, 0, 0) scaleY(-0.55)",
                            transformOrigin: "top left",
                            opacity: 0.12,
                            filter: "blur(2px)",
                            pointerEvents: "none",
                            willChange: "transform",
                          }}
                        >
                          {tokens.map((tok, tIdx) => (
                            <span
                              key={tIdx}
                              style={{ color: tokenColor(tok.kind, palette) }}
                            >
                              {tok.text}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* VS Code IntelliSense Autocomplete Popup */}
                      {isActive && showAutocomplete && (
                        <div
                          style={{
                            position: "absolute",
                            top: lineHeightPx + 10,
                            left: Math.max(0, (smoothCol - 7) * charWidthPx),
                            width: 440,
                            backgroundColor: "#0E121D",
                            border: "2px solid #28314A",
                            borderRadius: 14,
                            padding: 12,
                            boxShadow: "0 24px 64px rgba(0,0,0,0.85)",
                            fontSize: 34,
                            lineHeight: 1.5,
                            zIndex: 30,
                          }}
                        >
                          <div
                            style={{
                              padding: "6px 16px",
                              borderRadius: 8,
                              backgroundColor: "rgba(31,111,235,0.48)",
                              color: "#FFFFFF",
                            }}
                          >
                            ■ remember
                          </div>
                          <div style={{ padding: "6px 16px", color: "#8B95B0" }}>
                            ■ forget
                          </div>
                          <div style={{ padding: "6px 16px", color: "#8B95B0" }}>
                            ƒ regret
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Terminal Drawer Revealed During Final Camera Pull-Out */}
            {props.showTerminalOutput && pullOutProgress > 0.04 && (
              <div
                style={{
                  marginLeft: 80,
                  width: 1520,
                  backgroundColor: palette.terminalBg,
                  border: `2px solid ${palette.border}`,
                  borderRadius: 20,
                  padding: "32px 44px 40px 44px",
                  opacity: pullOutProgress,
                  boxShadow: "0 30px 90px rgba(0,0,0,0.8)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    gap: 36,
                    fontFamily: uiFont,
                    fontSize: 26,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    marginBottom: 22,
                    color: palette.gutterText,
                  }}
                >
                  <span>PROBLEMS</span>
                  <span>OUTPUT</span>
                  <span
                    style={{
                      color: "#FFFFFF",
                      borderBottom: `3px solid ${palette.errorColor}`,
                      paddingBottom: 6,
                    }}
                  >
                    TERMINAL
                  </span>
                </div>
                <pre
                  style={{
                    margin: 0,
                    fontFamily: monoFont,
                    fontSize: 32,
                    lineHeight: 1.55,
                    color: palette.terminalPrompt,
                    whiteSpace: "pre-wrap",
                    textShadow: `0 0 14px ${palette.errorColor}55`,
                  }}
                >
                  {props.terminalText.slice(0, terminalChars)}
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* Top Layer 1: Subtle CRT Scanlines Overlay */}
        <AbsoluteFill
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 4px)",
            pointerEvents: "none",
            zIndex: 25,
          }}
        />

        {/* Top Layer 2: Heavy Cinematic Radial & Edge Vignette */}
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(ellipse 68% 48% at 50% 49%, transparent 24%, rgba(3,4,7,0.72) 66%, rgba(3,4,7,0.98) 96%)",
            pointerEvents: "none",
            zIndex: 26,
          }}
        />
        <AbsoluteFill
          style={{
            background:
              "linear-gradient(180deg, rgba(3,4,7,0.94) 0%, transparent 26%, transparent 74%, rgba(3,4,7,0.96) 100%)",
            pointerEvents: "none",
            zIndex: 27,
          }}
        />
      </AbsoluteFill>
    );
  }

  // =========================================================================
  // STANDARD WINDOW MODE (Floating 3D VS Code Editor Card)
  // =========================================================================
  const windowSpring = spring({
    frame,
    fps,
    config: SPRING_ELASTIC_CONFIG,
  });

  const enterY = interpolate(windowSpring, [0, 1], [120, 0]);
  const enterScale = interpolate(windowSpring, [0, 1], [0.92, 1]);

  const typingFinishFrame =
    8 + Math.ceil((props.codeSnippet.length / Math.max(1, props.typingSpeed)) * fps);
  const terminalStartFrame = Math.min(
    Math.max(28, Math.round(typingFinishFrame * 0.78)),
    typingFinishFrame + 6
  );

  const terminalReveal = props.showTerminalOutput
    ? interpolate(frame, [terminalStartFrame, terminalStartFrame + 18], [0, 1], {
        easing: EASING_EXPO_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;

  const terminalChars = props.showTerminalOutput
    ? Math.min(
        props.terminalText.length,
        Math.floor(
          Math.max(0, (frame - terminalStartFrame - 6) / Math.max(1, fps)) * 55
        )
      )
    : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        padding: "96px 56px",
      }}
    >
      <div
        style={{
          position: "absolute",
          width: 920,
          height: 920,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${palette.highlightBar}38 0%, ${theme.accentColor}22 45%, transparent 72%)`,
          filter: "blur(68px)",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          width: 960,
          perspective: 1600,
          transform: `translate3d(0, ${enterY.toFixed(1)}px, 0) scale(${enterScale.toFixed(4)})`,
          willChange: "transform",
        }}
      >
        <div
          style={{
            width: "100%",
            borderRadius: 28,
            overflow: "hidden",
            backgroundColor: palette.windowBg,
            border: `2px solid ${palette.border}`,
            boxShadow: "0 44px 120px rgba(0,0,0,0.62)",
            transform: `rotateZ(${props.tiltDeg.toFixed(2)}deg) rotateY(${(-props.tiltDeg * 0.55).toFixed(2)}deg)`,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              height: 76,
              backgroundColor: palette.titleBarBg,
              borderBottom: `1.5px solid ${palette.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 28px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ width: 18, height: 18, borderRadius: "50%", backgroundColor: "#FF5F56" }} />
              <div style={{ width: 18, height: 18, borderRadius: "50%", backgroundColor: "#FFBD2E" }} />
              <div style={{ width: 18, height: 18, borderRadius: "50%", backgroundColor: "#27C93F" }} />
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "10px 22px",
                borderRadius: 12,
                backgroundColor: palette.tabBg,
                border: `1px solid ${palette.border}`,
                fontFamily: monoFont,
                fontSize: 22,
                fontWeight: 600,
                color: palette.plainText,
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  backgroundColor: palette.highlightBar,
                }}
              />
              {props.fileName}
            </div>

            <div
              style={{
                padding: "6px 14px",
                borderRadius: 8,
                backgroundColor: `${palette.highlightBar}26`,
                color: palette.highlightBar,
                fontFamily: uiFont,
                fontSize: 18,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              {props.language}
            </div>
          </div>

          <div
            style={{
              padding: "34px 0",
              minHeight: props.showTerminalOutput ? 560 : 720,
              fontFamily: monoFont,
              fontSize: 27,
              lineHeight: 1.65,
              display: "flex",
              flexDirection: "column",
            }}
          >
            {typing.visibleLines.map((lineText, idx) => {
              const lineNum = idx + 1;
              const isHighlighted = highlightSet.has(lineNum);
              const isLastLine = idx === typing.visibleLines.length - 1;
              const fullLine = typing.allLines[idx] ?? lineText;
              const tokens = tokenizeLine(lineText, props.errorTokens, fullLine);

              return (
                <div
                  key={lineNum}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    padding: "2px 32px 2px 0",
                    backgroundColor: isHighlighted
                      ? palette.highlightRowBg
                      : "transparent",
                    borderLeft: isHighlighted
                      ? `5px solid ${palette.highlightBar}`
                      : "5px solid transparent",
                  }}
                >
                  <div
                    style={{
                      width: 78,
                      paddingRight: 22,
                      textAlign: "right",
                      color: isHighlighted ? palette.plainText : palette.gutterText,
                      userSelect: "none",
                      flexShrink: 0,
                      opacity: isHighlighted ? 0.95 : 0.72,
                    }}
                  >
                    {lineNum}
                  </div>

                  <div style={{ flex: 1, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                    {tokens.map((tok, tIdx) => (
                      <span
                        key={tIdx}
                        style={{
                          color: tokenColor(tok.kind, palette),
                          textDecoration:
                            tok.kind === "error"
                              ? `underline wavy ${palette.errorColor}`
                              : undefined,
                        }}
                      >
                        {tok.text}
                      </span>
                    ))}
                    {isLastLine && (!typing.isTypingDone || cursorVisible) && (
                      <span
                        style={{
                          display: "inline-block",
                          width: 13,
                          height: 30,
                          backgroundColor: palette.highlightBar,
                          marginLeft: 2,
                          verticalAlign: "text-bottom",
                          borderRadius: 2,
                          opacity: cursorVisible ? 1 : 0.25,
                        }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {props.showTerminalOutput && terminalReveal > 0.01 && (
            <div
              style={{
                backgroundColor: palette.terminalBg,
                borderTop: `2px solid ${palette.border}`,
                padding: "22px 32px 28px 32px",
                opacity: terminalReveal,
                transform: `translate3d(0, ${((1 - terminalReveal) * 40).toFixed(1)}px, 0)`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 14,
                  fontFamily: uiFont,
                  fontSize: 18,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: palette.gutterText,
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    backgroundColor: palette.terminalPrompt,
                  }}
                />
                TERMINAL OUTPUT
              </div>
              <pre
                style={{
                  margin: 0,
                  fontFamily: monoFont,
                  fontSize: 23,
                  lineHeight: 1.55,
                  color: palette.terminalPrompt,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                }}
              >
                {props.terminalText.slice(0, terminalChars)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};
