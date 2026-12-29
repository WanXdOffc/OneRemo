import React, { useMemo } from "react";
import * as Remotion from "remotion";
import * as RemotionLayoutUtils from "@remotion/layout-utils";
import { loadCuratedFont } from "../effects/KineticText";
import type {
  ArtDirectionConfig,
  BlueprintTheme,
  CuratedFont,
  CustomForgedModuleProps,
  TimedWord,
} from "../schema";
import type {
  CustomBlueprintProps,
  ResolvedEditableSlots,
} from "../utils/slots";
import { ONEREMO_PRIMITIVES } from "./primitives";

const GOOGLE_FONT_PREFIX = "@remotion/google-fonts/";

export const ALLOWED_FORGE_MODULES = new Set<string>([
  "react",
  "react/jsx-runtime",
  "remotion",
  "@remotion/layout-utils",
  "@oneremo/primitives",
]);

/**
 * Runtime props contract passed to every forged React/Remotion component.
 * Every field is always defined (safe defaults) so generated modules never crash on missing keys.
 */
export interface ForgedComponentProps {
  photos: Record<string, string>;
  cutouts: Record<string, string>;
  texts: Record<string, string>;
  assets: Record<string, string>;
  theme: BlueprintTheme;
  artDirection?: ArtDirectionConfig;
  beatFrames: number[];
  words: TimedWord[];
  config: Record<string, unknown>;
  // Convenience stage telemetry
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  backgroundColor: string;
  foregroundColor: string;
  isDarkSurface: boolean;
}

export interface CustomModuleRunnerProps {
  compiledJs?: string;
  customModuleSlug: string;
  moduleProps?: Partial<CustomForgedModuleProps>;
  editableSlots?: ResolvedEditableSlots;
  customProps?: CustomBlueprintProps;
  theme: BlueprintTheme;
  artDirection?: ArtDirectionConfig;
  beatFrames?: number[];
  words?: TimedWord[];
  backgroundColor?: string;
  foregroundColor?: string;
  isDarkSurface?: boolean;
  sceneDurationInFrames?: number;
}

function normalizeGoogleFontModuleName(specifier: string): string {
  const raw = specifier.slice(GOOGLE_FONT_PREFIX.length).trim();
  // Convert PascalCase e.g. "SpaceGrotesk" -> "Space Grotesk"
  return raw.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
}

function createGoogleFontShim(specifier: string) {
  const fontName = normalizeGoogleFontModuleName(specifier);
  return {
    fontFamily: fontName,
    loadFont: () => {
      const resolved = loadCuratedFont(fontName as CuratedFont);
      return {
        fontFamily: resolved || fontName,
        waitUntilDone: () => Promise.resolve(),
      };
    },
    getInfo: () => ({
      fontFamily: fontName,
    }),
  };
}

const ReactJsxRuntimeShim = {
  Fragment: React.Fragment,
  jsx: (type: React.ElementType, props: Record<string, unknown>, key?: React.Key) =>
    React.createElement(
      type,
      key !== undefined ? { ...props, key } : props
    ),
  jsxs: (type: React.ElementType, props: Record<string, unknown>, key?: React.Key) =>
    React.createElement(
      type,
      key !== undefined ? { ...props, key } : props
    ),
};

/**
 * Sandboxed CommonJS `require()` shim allowing ONLY whitelisted libraries.
 * Throws immediately on any non-whitelisted import (fs, child_process, http, etc.).
 */
export function createSandboxedRequire(): (specifier: string) => unknown {
  return (specifier: string): unknown => {
    const clean = String(specifier || "").trim();
    if (clean === "react") return React;
    if (clean === "react/jsx-runtime") return ReactJsxRuntimeShim;
    if (clean === "remotion") return Remotion;
    if (clean === "@remotion/layout-utils") return RemotionLayoutUtils;
    if (clean === "@oneremo/primitives") return ONEREMO_PRIMITIVES;
    if (clean.startsWith(GOOGLE_FONT_PREFIX)) {
      const sub = clean.slice(GOOGLE_FONT_PREFIX.length);
      if (/^[A-Za-z0-9_-]+$/.test(sub)) {
        return createGoogleFontShim(clean);
      }
    }
    throw new Error(
      `[CustomModuleRunner] Blocked import "${clean}". Only react, remotion, @remotion/google-fonts/*, @remotion/layout-utils, and @oneremo/primitives are allowed.`
    );
  };
}

export function evaluateCompiledCustomModule(compiledJs: string): {
  Component: React.ComponentType<ForgedComponentProps> | null;
  error: string | null;
} {
  if (!compiledJs || !compiledJs.trim()) {
    return {
      Component: null,
      error: "compiledJs kosong — modul belum dikompilasi atau tidak ditemukan.",
    };
  }

  try {
    const sandboxedRequire = createSandboxedRequire();
    const exportsObj: Record<string, unknown> = {};
    const moduleObj: { exports: Record<string, unknown> | unknown } = {
      exports: exportsObj,
    };

    // Execute compiled CommonJS factory with explicit sandboxed scope
    const factory = new Function(
      "require",
      "exports",
      "module",
      "React",
      `"use strict";\n${compiledJs}`
    );
    factory(sandboxedRequire, exportsObj, moduleObj, React);

    const exported = moduleObj.exports as
      | Record<string, unknown>
      | React.ComponentType<ForgedComponentProps>;

    let candidate: unknown = null;
    if (typeof exported === "function") {
      candidate = exported;
    } else if (exported && typeof exported === "object") {
      candidate =
        exported.default ??
        exported.ForgedModule ??
        exported.CustomModule ??
        exported.CustomScene ??
        exported.Scene ??
        Object.values(exported).find((v) => typeof v === "function");
    }

    if (typeof candidate !== "function") {
      return {
        Component: null,
        error:
          "Modul tidak mengekspor komponen React default (export default function ...).",
      };
    }

    return {
      Component: candidate as React.ComponentType<ForgedComponentProps>,
      error: null,
    };
  } catch (err) {
    return {
      Component: null,
      error:
        err instanceof Error
          ? err.message
          : "Gagal mengeksekusi compiledJs modul kustom.",
    };
  }
}

interface CustomModuleErrorBoundaryProps {
  resetKey: string;
  slug: string;
  children: React.ReactNode;
}

interface CustomModuleErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class CustomModuleErrorBoundary extends React.Component<
  CustomModuleErrorBoundaryProps,
  CustomModuleErrorBoundaryState
> {
  constructor(props: CustomModuleErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): CustomModuleErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error?.message || "Runtime error di dalam Custom Forged Module.",
    };
  }

  componentDidUpdate(prevProps: CustomModuleErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: "" });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <Remotion.AbsoluteFill
          style={{
            backgroundColor: "#07080A",
            color: "#F4F5F7",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: 48,
            fontFamily: "monospace",
            textAlign: "center",
          }}
        >
          <div
            style={{
              border: "1px solid rgba(239, 68, 68, 0.5)",
              backgroundColor: "rgba(239, 68, 68, 0.1)",
              padding: "24px 32px",
              maxWidth: 780,
            }}
          >
            <div
              style={{
                fontSize: 16,
                letterSpacing: "0.14em",
                color: "#F87171",
                fontWeight: 700,
              }}
            >
              CUSTOM_MODULE_RUNTIME_FALLBACK
            </div>
            <div style={{ marginTop: 10, fontSize: 14, color: "#E5E7EB" }}>
              slug: {this.props.slug}
            </div>
            <div
              style={{
                marginTop: 12,
                fontSize: 13,
                color: "#9CA3AF",
                wordBreak: "break-word",
              }}
            >
              {this.state.errorMessage}
            </div>
          </div>
        </Remotion.AbsoluteFill>
      );
    }
    return this.props.children;
  }
}

export const CustomModuleRunner: React.FC<CustomModuleRunnerProps> = ({
  compiledJs,
  customModuleSlug,
  moduleProps,
  editableSlots,
  customProps,
  theme,
  artDirection,
  beatFrames = [],
  words,
  backgroundColor,
  foregroundColor,
  isDarkSurface = true,
  sceneDurationInFrames,
}) => {
  const { width, height, fps, durationInFrames } = Remotion.useVideoConfig();

  const evaluated = useMemo(
    () => evaluateCompiledCustomModule(compiledJs ?? ""),
    [compiledJs]
  );

  const runtimeProps = useMemo<ForgedComponentProps>(() => {
    const photos: Record<string, string> = {
      ...(editableSlots?.photos ?? {}),
      ...(customProps?.photos ?? {}),
    };
    const cutouts: Record<string, string> = {
      ...(editableSlots?.cutouts ?? {}),
      ...(customProps?.cutouts ?? {}),
    };
    const texts: Record<string, string> = {
      ...(editableSlots?.texts ?? {}),
      ...(customProps?.texts ?? {}),
    };
    const assets: Record<string, string> = {
      ...(editableSlots?.assets ?? {}),
      ...(customProps?.assets ?? {}),
    };

    const mergedWords = words ?? moduleProps?.words ?? [];
    const config = (moduleProps?.moduleConfig ?? {}) as Record<string, unknown>;

    return {
      photos,
      cutouts,
      texts,
      assets,
      theme,
      artDirection,
      beatFrames,
      words: mergedWords,
      config,
      width,
      height,
      fps,
      durationInFrames: sceneDurationInFrames ?? durationInFrames,
      backgroundColor: backgroundColor ?? theme.darkBackground,
      foregroundColor: foregroundColor ?? theme.primaryTextLight,
      isDarkSurface,
    };
  }, [
    editableSlots,
    customProps,
    words,
    moduleProps,
    theme,
    artDirection,
    beatFrames,
    width,
    height,
    fps,
    sceneDurationInFrames,
    durationInFrames,
    backgroundColor,
    foregroundColor,
    isDarkSurface,
  ]);

  if (!evaluated.Component) {
    return (
      <Remotion.AbsoluteFill
        style={{
          backgroundColor: backgroundColor ?? theme.darkBackground,
          color: foregroundColor ?? theme.primaryTextLight,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 48,
          fontFamily: "monospace",
          textAlign: "center",
        }}
      >
        <div
          style={{
            border: "1px solid rgba(230, 255, 42, 0.35)",
            backgroundColor: "rgba(15, 17, 21, 0.9)",
            padding: "24px 32px",
            maxWidth: 780,
          }}
        >
          <div
            style={{
              fontSize: 15,
              letterSpacing: "0.14em",
              color: "#E6FF2A",
              fontWeight: 700,
            }}
          >
            CUSTOM_FORGED_MODULE // {customModuleSlug}
          </div>
          <div style={{ marginTop: 12, fontSize: 13, color: "#9CA3AF" }}>
            {evaluated.error || "Compiled JS belum tersedia."}
          </div>
        </div>
      </Remotion.AbsoluteFill>
    );
  }

  const ForgedComp = evaluated.Component;
  const resetKey = `${customModuleSlug}:${(compiledJs ?? "").length}:${(compiledJs ?? "").slice(0, 32)}`;

  return (
    <CustomModuleErrorBoundary resetKey={resetKey} slug={customModuleSlug}>
      <ForgedComp {...runtimeProps} />
    </CustomModuleErrorBoundary>
  );
};
