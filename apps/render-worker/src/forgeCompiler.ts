import * as esbuild from "esbuild";
import ts from "typescript";
import {
  MotionTemplateBlueprintSchema,
  type MotionTemplateBlueprint,
} from "@oneremo/remotion/schema";

const GOOGLE_FONT_PREFIX = "@remotion/google-fonts/";

const WHITELISTED_IMPORTS = new Set<string>([
  "react",
  "react/jsx-runtime",
  "remotion",
  "@remotion/layout-utils",
  "@oneremo/primitives",
]);

const FORBIDDEN_IDENTIFIERS = new Set<string>([
  "eval",
  "fetch",
  "XMLHttpRequest",
  "WebSocket",
  "EventSource",
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "child_process",
]);

const FORBIDDEN_MEMBER_ACCESS: Array<[string, string]> = [
  ["process", "env"],
  ["process", "exit"],
  ["process", "kill"],
  ["process", "binding"],
  ["process", "mainModule"],
  ["window", "localStorage"],
  ["window", "sessionStorage"],
  ["window", "fetch"],
  ["window", "eval"],
  ["window", "Function"],
  ["window", "XMLHttpRequest"],
  ["window", "WebSocket"],
  ["globalThis", "fetch"],
  ["globalThis", "eval"],
  ["globalThis", "Function"],
  ["globalThis", "process"],
  ["document", "cookie"],
  ["document", "write"],
  ["document", "domain"],
  ["navigator", "sendBeacon"],
  ["constructor", "constructor"],
];

export interface SecurityScanResult {
  safe: boolean;
  errors: string[];
  imports: string[];
}

export interface ForgeCompileRequest {
  sourceTsx: string;
  slug?: string;
  propsSchema?: Record<string, unknown>;
  sampleProps?: Record<string, unknown>;
  width?: number;
  height?: number;
  fps?: number;
  durationInFrames?: number;
  renderPreviews?: boolean;
}

export interface ForgePreviewFrame {
  frame: number;
  dataUrl: string;
  sizeBytes: number;
}

export interface ForgeCompileResponse {
  ok: boolean;
  compiledJs: string;
  errors: string[];
  warnings: string[];
  imports: string[];
  compileMs: number;
  previewFrames: ForgePreviewFrame[];
}

export function isWhitelistedImport(specifier: string): boolean {
  const clean = specifier.trim();
  if (WHITELISTED_IMPORTS.has(clean)) {
    return true;
  }
  if (clean.startsWith(GOOGLE_FONT_PREFIX)) {
    const sub = clean.slice(GOOGLE_FONT_PREFIX.length);
    return /^[A-Za-z0-9_-]+$/.test(sub);
  }
  return false;
}

/**
 * AST-based Static Security Scanner using the TypeScript Compiler AST.
 * Blocks all non-whitelisted imports, dynamic import(), eval/Function,
 * filesystem/process/network/storage/cookie access, and constructor sandbox escapes.
 */
export function scanForgeSourceSecurity(sourceTsx: string): SecurityScanResult {
  const errors: string[] = [];
  const imports: string[] = [];

  if (!sourceTsx || !sourceTsx.trim()) {
    return {
      safe: false,
      errors: ["SECURITY: sourceTsx kosong."],
      imports: [],
    };
  }

  if (sourceTsx.length > 250_000) {
    return {
      safe: false,
      errors: ["SECURITY: sourceTsx melebihi batas maksimal 250KB."],
      imports: [],
    };
  }

  const sf = ts.createSourceFile(
    "ForgedModule.tsx",
    sourceTsx,
    ts.ScriptTarget.ES2022,
    true,
    ts.ScriptKind.TSX
  );

  const pushError = (node: ts.Node, message: string) => {
    const pos = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    errors.push(`Line ${pos.line + 1}:${pos.character + 1} — ${message}`);
  };

  const checkImportSpecifier = (node: ts.Node, specifier: string) => {
    imports.push(specifier);
    if (!isWhitelistedImport(specifier)) {
      pushError(
        node,
        `SECURITY: Import "${specifier}" ditolak. Hanya react, remotion, @remotion/google-fonts/*, @remotion/layout-utils, dan @oneremo/primitives yang diizinkan.`
      );
    }
  };

  const visit = (node: ts.Node) => {
    // 1. Static import declarations
    if (ts.isImportDeclaration(node)) {
      if (ts.isStringLiteral(node.moduleSpecifier)) {
        checkImportSpecifier(node, node.moduleSpecifier.text);
      } else {
        pushError(node, "SECURITY: Import specifier non-literal ditolak.");
      }
    }

    // 2. Re-export declarations with module specifier
    if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      if (ts.isStringLiteral(node.moduleSpecifier)) {
        checkImportSpecifier(node, node.moduleSpecifier.text);
      } else {
        pushError(node, "SECURITY: Export specifier non-literal ditolak.");
      }
    }

    // 3. ImportEqualsDeclaration (`import x = require(...)`)
    if (ts.isImportEqualsDeclaration(node)) {
      if (
        ts.isExternalModuleReference(node.moduleReference) &&
        ts.isStringLiteral(node.moduleReference.expression)
      ) {
        checkImportSpecifier(node, node.moduleReference.expression.text);
      } else {
        pushError(node, "SECURITY: import = require non-literal ditolak.");
      }
    }

    // 4. Call expressions: dynamic import(), require(), eval(), Function()
    if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        pushError(
          node,
          "SECURITY: Dynamic import() dilarang di dalam Forge sandbox."
        );
      } else if (ts.isIdentifier(node.expression)) {
        const name = node.expression.text;
        if (name === "require") {
          const arg0 = node.arguments[0];
          if (arg0 && ts.isStringLiteral(arg0)) {
            checkImportSpecifier(node, arg0.text);
          } else {
            pushError(
              node,
              "SECURITY: Dynamic require() non-literal dilarang."
            );
          }
        } else if (name === "Function" || name === "eval") {
          pushError(
            node,
            `SECURITY: Pemanggilan ${name}() dilarang di dalam Forge sandbox.`
          );
        }
      }
    }

    // 5. `new Function(...)`, `new XMLHttpRequest()`, `new WebSocket(...)`
    if (ts.isNewExpression(node) && ts.isIdentifier(node.expression)) {
      const ctor = node.expression.text;
      if (
        ctor === "Function" ||
        ctor === "XMLHttpRequest" ||
        ctor === "WebSocket" ||
        ctor === "EventSource" ||
        ctor === "Worker" ||
        ctor === "SharedWorker"
      ) {
        pushError(
          node,
          `SECURITY: Instansiasi "new ${ctor}(...)" dilarang di dalam Forge sandbox.`
        );
      }
    }

    // 6. Member access: process.env, window.localStorage, document.cookie, constructor.constructor
    if (ts.isPropertyAccessExpression(node)) {
      const objText = ts.isIdentifier(node.expression)
        ? node.expression.text
        : ts.isPropertyAccessExpression(node.expression)
          ? node.expression.name.text
          : "";
      const propText = node.name.text;
      for (const [badObj, badProp] of FORBIDDEN_MEMBER_ACCESS) {
        if (objText === badObj && propText === badProp) {
          pushError(
            node,
            `SECURITY: Akses "${badObj}.${badProp}" dilarang di dalam Forge sandbox.`
          );
        }
      }
    }

    // 7. Computed bracket access escape attempts: obj["constructor"], process["env"], document["cookie"]
    if (
      ts.isElementAccessExpression(node) &&
      node.argumentExpression &&
      ts.isStringLiteral(node.argumentExpression)
    ) {
      const propLit = node.argumentExpression.text;
      if (
        propLit === "constructor" ||
        propLit === "env" ||
        propLit === "cookie" ||
        propLit === "localStorage" ||
        propLit === "sessionStorage" ||
        propLit === "child_process" ||
        propLit === "mainModule"
      ) {
        pushError(
          node,
          `SECURITY: Akses properti terlarang ["${propLit}"] ditolak.`
        );
      }
    }

    // 8. Bare forbidden identifiers (skip property declaration names / object literal keys / type nodes)
    if (ts.isIdentifier(node) && FORBIDDEN_IDENTIFIERS.has(node.text)) {
      const parent = node.parent;
      const isPropertyName =
        (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
        (ts.isPropertyAssignment(parent) && parent.name === node) ||
        (ts.isPropertySignature(parent) && parent.name === node) ||
        (ts.isMethodDeclaration(parent) && parent.name === node) ||
        (ts.isInterfaceDeclaration(parent) && parent.name === node) ||
        (ts.isTypeAliasDeclaration(parent) && parent.name === node);

      if (!isPropertyName) {
        pushError(
          node,
          `SECURITY: Identifier terlarang "${node.text}" tidak diizinkan di dalam Forge sandbox.`
        );
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);

  // Deduplicate errors while preserving order
  const uniqueErrors = Array.from(new Set(errors));
  return {
    safe: uniqueErrors.length === 0,
    errors: uniqueErrors,
    imports: Array.from(new Set(imports)),
  };
}

/**
 * Compile TSX -> CJS JS in memory via esbuild (< 50ms) and verify default React component export.
 */
export async function compileForgeTsx(sourceTsx: string): Promise<{
  ok: boolean;
  compiledJs: string;
  errors: string[];
  warnings: string[];
  imports: string[];
  compileMs: number;
}> {
  const startedAt = Date.now();
  const scan = scanForgeSourceSecurity(sourceTsx);
  if (!scan.safe) {
    return {
      ok: false,
      compiledJs: "",
      errors: scan.errors,
      warnings: [],
      imports: scan.imports,
      compileMs: Date.now() - startedAt,
    };
  }

  let compiledJs = "";
  const warnings: string[] = [];

  try {
    const transformed = await esbuild.transform(sourceTsx, {
      loader: "tsx",
      format: "cjs",
      target: "es2020",
      jsx: "transform",
      jsxFactory: "React.createElement",
      jsxFragment: "React.Fragment",
      sourcefile: "ForgedModule.tsx",
    });
    compiledJs = transformed.code;
    for (const w of transformed.warnings) {
      warnings.push(w.text);
    }
  } catch (err) {
    const esbuildErr = err as {
      errors?: Array<{
        text: string;
        location?: { line: number; column: number } | null;
      }>;
      message?: string;
    };
    const formattedErrors: string[] = [];
    if (Array.isArray(esbuildErr?.errors) && esbuildErr.errors.length > 0) {
      for (const e of esbuildErr.errors) {
        const loc = e.location
          ? `Line ${e.location.line}:${e.location.column + 1} — `
          : "";
        formattedErrors.push(`COMPILE: ${loc}${e.text}`);
      }
    } else {
      formattedErrors.push(
        `COMPILE: ${esbuildErr?.message || String(err)}`
      );
    }
    return {
      ok: false,
      compiledJs: "",
      errors: formattedErrors,
      warnings,
      imports: scan.imports,
      compileMs: Date.now() - startedAt,
    };
  }

  // Runtime factory & export check inside a strict sandboxed require shim
  try {
    const sandboxRequire = (specifier: string): unknown => {
      const clean = String(specifier || "").trim();
      if (!isWhitelistedImport(clean)) {
        throw new Error(`Blocked runtime require("${clean}")`);
      }
      if (clean === "react" || clean === "react/jsx-runtime") {
        return {
          Fragment: Symbol.for("react.fragment"),
          createElement: () => null,
          jsx: () => null,
          jsxs: () => null,
          useMemo: <T,>(fn: () => T) => fn(),
          useRef: <T,>(v: T) => ({ current: v }),
        };
      }
      if (clean.startsWith(GOOGLE_FONT_PREFIX)) {
        const fontName = clean.slice(GOOGLE_FONT_PREFIX.length);
        return {
          fontFamily: fontName,
          loadFont: () => ({ fontFamily: fontName, waitUntilDone: () => Promise.resolve() }),
        };
      }
      return new Proxy(
        {},
        {
          get(_target, prop) {
            if (prop === "__esModule") return true;
            return () => null;
          },
        }
      );
    };
    const exportsObj: Record<string, unknown> = {};
    const moduleObj: { exports: unknown } = { exports: exportsObj };
    const factory = new Function(
      "require",
      "exports",
      "module",
      "React",
      `"use strict";\n${compiledJs}`
    );
    factory(sandboxRequire, exportsObj, moduleObj, sandboxRequire("react"));
    const exp = moduleObj.exports as Record<string, unknown> | unknown;
    const candidate =
      typeof exp === "function"
        ? exp
        : exp && typeof exp === "object"
          ? (exp as Record<string, unknown>).default ??
            (exp as Record<string, unknown>).ForgedModule ??
            (exp as Record<string, unknown>).CustomModule ??
            (exp as Record<string, unknown>).CustomScene ??
            (exp as Record<string, unknown>).Scene ??
            Object.values(exp as Record<string, unknown>).find(
              (v) => typeof v === "function"
            )
          : null;
    if (typeof candidate !== "function") {
      return {
        ok: false,
        compiledJs: "",
        errors: [
          "RUNTIME_EXPORT: Modul tidak mengekspor default React component (export default function ...).",
        ],
        warnings,
        imports: scan.imports,
        compileMs: Date.now() - startedAt,
      };
    }
  } catch (err) {
    return {
      ok: false,
      compiledJs: "",
      errors: [
        `RUNTIME_EXPORT: ${err instanceof Error ? err.message : String(err)}`,
      ],
      warnings,
      imports: scan.imports,
      compileMs: Date.now() - startedAt,
    };
  }

  return {
    ok: true,
    compiledJs,
    errors: [],
    warnings,
    imports: scan.imports,
    compileMs: Date.now() - startedAt,
  };
}

/**
 * Builds a valid single-scene `MotionTemplateBlueprint` wrapping a compiled custom module
 * for preview still verification (`renderStill`) or instant Studio playback.
 */
export function buildForgePreviewBlueprint(params: {
  slug: string;
  compiledJs: string;
  propsSchema?: Record<string, unknown>;
  sampleProps?: Record<string, unknown>;
  width?: number;
  height?: number;
  fps?: number;
  durationInFrames?: number;
}): MotionTemplateBlueprint {
  const width = params.width === 1920 ? 1920 : 1080;
  const height =
    params.height === 1080 || params.height === 1350 ? params.height : 1920;
  const fps = params.fps === 30 ? 30 : 60;
  const durationInFrames = Math.max(
    60,
    Math.min(1800, Math.round(params.durationInFrames ?? 180))
  );

  const schema = (params.propsSchema ?? {}) as Record<string, unknown>;
  const sample = (params.sampleProps ?? {}) as Record<string, unknown>;

  const rawPhotos = Array.isArray(schema.photos) ? schema.photos : [];
  const rawTexts = Array.isArray(schema.texts) ? schema.texts : [];
  const rawAssets = Array.isArray(schema.assets) ? schema.assets : [];

  const photos = rawPhotos
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object"))
    .map((p, idx) => ({
      slotId: String(p.slotId || `photo_${idx + 1}`),
      label: String(p.label || `Foto ${idx + 1}`),
      defaultUrl: String(
        p.defaultUrl || "/defaults/negoro-angin/photo-main.jpg"
      ),
      aspectHint: (["portrait", "square", "landscape"].includes(
        String(p.aspectHint || "")
      )
        ? String(p.aspectHint)
        : "portrait") as "portrait" | "square" | "landscape",
    }));

  const texts = rawTexts
    .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === "object"))
    .map((t, idx) => ({
      slotId: String(t.slotId || `text_${idx + 1}`).toLowerCase().replace(/[^a-z0-9_]+/g, "_"),
      label: String(t.label || `Teks ${idx + 1}`),
      defaultValue: String(t.defaultValue || `Sample Text ${idx + 1}`).slice(0, 280),
    }));

  const assets = rawAssets
    .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === "object"))
    .map((a, idx) => ({
      slotId: String(a.slotId || `asset_${idx + 1}`),
      label: String(a.label || `Asset ${idx + 1}`),
      role: (["DEVICE_FRAME", "STICKER", "BACKGROUND", "LOGO"].includes(
        String(a.role || "")
      )
        ? String(a.role)
        : "STICKER") as "DEVICE_FRAME" | "STICKER" | "BACKGROUND" | "LOGO",
      defaultUrl: String(a.defaultUrl || "/defaults/assets/oneremo-logo.svg"),
    }));

  const defaultConfig =
    (schema.defaultConfig && typeof schema.defaultConfig === "object"
      ? (schema.defaultConfig as Record<string, unknown>)
      : {}) ?? {};

  const sampleConfig =
    (sample.config && typeof sample.config === "object"
      ? (sample.config as Record<string, unknown>)
      : {}) ?? {};

  const rawWords = Array.isArray(sample.words)
    ? sample.words
    : Array.isArray(schema.sampleWords)
      ? schema.sampleWords
      : [
          {
            text: texts[0]?.defaultValue || "FORGED MOTION",
            atFrame: 0,
            endFrame: Math.floor(durationInFrames * 0.5),
            highlight: true,
          },
          {
            text: texts[1]?.defaultValue || "60FPS ENGINE",
            atFrame: Math.floor(durationInFrames * 0.5),
            endFrame: durationInFrames,
            highlight: true,
          },
        ];

  return MotionTemplateBlueprintSchema.parse({
    version: "1.0",
    meta: {
      title: `Forge Preview: ${params.slug}`,
      width,
      height,
      fps,
      durationInFrames,
      bpm: 120,
      beatFrames: [0, 30, 60, 90, 120, 150],
    },
    theme: {
      lightBackground: "#F4F5F7",
      darkBackground: "#07080A",
      primaryTextLight: "#F4F5F7",
      primaryTextDark: "#07080A",
      accentColor: "#E6FF2A",
      secondaryAccent: "#161921",
      fontHeading: "Syne",
      fontBody: "Space Grotesk",
    },
    editableSlots: {
      photos,
      texts,
      assets,
      audio: null,
    },
    scenes: [
      {
        id: "forge_preview_scene",
        module: "CUSTOM_FORGED_MODULE",
        startFrame: 0,
        durationInFrames,
        backgroundTheme: "dark",
        camera: {
          zoomFrom: 1,
          zoomTo: 1,
          panX: 0,
          panY: 0,
          rotateDeg: 0,
          easing: "easeOut",
          shakePreset: "none",
        },
        transitionOut: {
          type: "cut",
          durationFrames: 0,
        },
        props: {
          customModuleSlug: params.slug || "forge-preview",
          compiledJs: params.compiledJs,
          moduleConfig: { ...defaultConfig, ...sampleConfig },
          words: rawWords,
          photoSlots: photos.map((p) => p.slotId),
          textSlots: texts.map((t) => t.slotId),
          assetSlots: assets.map((a) => a.slotId),
        },
      },
    ],
  });
}
