"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Player, type PlayerRef } from "@remotion/player";
import {
  MasterComposition,
  type MasterCompositionProps,
} from "@oneremo/remotion/master";
import type { MotionTemplateBlueprint } from "@oneremo/remotion/schema";
import type { CustomBlueprintProps } from "@oneremo/remotion/slots";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Cpu,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  api,
  type CustomModuleItem,
  type CustomModuleKind,
  type ForgeJobResponse,
  type TemplateCategory,
} from "@/lib/api";
import { formatRelativeDate } from "@/lib/format";
import { invalidateCustomModulesRuntimeBundle } from "@/lib/use-custom-modules-bundle";
import { cn } from "@/lib/utils";

type AspectChoice = "9:16" | "1:1" | "16:9";
type RightTab = "preview" | "code" | "slots";
type PreviewZoom = "fit" | "75" | "100";

const STARTER_TSX = `import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  AutoFitText,
  TreatedPhoto,
  WorldCamera,
  WorldNode,
} from "@oneremo/primitives";

export default function ForgedModule(props: any) {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();

  const photos = props.photos || {};
  const texts = props.texts || {};
  const config = props.config || {};
  const theme = props.theme || {};

  const isLandscape = width > height;
  const isSquare = width === height;
  const accent = String(config.accentHex || theme.accentColor || "#E6FF2A");
  const bgColor = String(config.bgHex || theme.darkBackground || "#07080A");
  const headline = String(texts.headline || "FORGED MOTION ENGINE");
  const subtitle = String(texts.subtitle || "ADMIN CODE FORGE · 60FPS");
  const heroPhoto = photos.photo_main || Object.values(photos)[0];

  const pop = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 120, mass: 0.9 },
  });

  const curtain = interpolate(frame, [0, 26], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const cameraKeyframes = [
    { frame: 0, x: 0, y: 28, z: -200, zoom: 0.94, rotateZ: -1.6 },
    { frame: Math.floor(durationInFrames * 0.5), x: 0, y: 0, z: 0, zoom: 1.03, rotateZ: 0 },
    { frame: Math.max(1, durationInFrames - 1), x: 0, y: -18, z: 60, zoom: 1.07, rotateZ: 1.1 },
  ];

  const photoW = isLandscape ? Math.round(width * 0.34) : isSquare ? Math.round(width * 0.48) : Math.round(width * 0.68);
  const photoH = isLandscape ? Math.round(height * 0.56) : isSquare ? Math.round(height * 0.44) : Math.round(height * 0.4);
  const photoX = isLandscape ? -Math.round(width * 0.24) : 0;
  const photoY = isLandscape ? 0 : -Math.round(height * 0.12);
  const textX = isLandscape ? Math.round(width * 0.2) : 0;
  const textY = isLandscape ? 0 : Math.round(height * 0.24);
  const textBoxW = isLandscape ? Math.round(width * 0.44) : Math.round(width * 0.86);

  return (
    <AbsoluteFill style={{ backgroundColor: bgColor, overflow: "hidden" }}>
      <WorldCamera cameraKeyframes={cameraKeyframes} motionBlurIntensity={0.95} driftIntensity={0.7}>
        <WorldNode x={0} y={0} z={-420} depthBlur={2}>
          <div
            style={{
              width: width * 1.4,
              height: height * 1.4,
              backgroundImage: \`radial-gradient(circle at 50% 35%, \${accent}26 0%, transparent 56%), linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)\`,
              backgroundSize: "100% 100%, 72px 72px, 72px 72px",
            }}
          />
        </WorldNode>

        {heroPhoto && (
          <WorldNode x={photoX} y={photoY} z={-60} rotateZ={interpolate(pop, [0, 1], [-6, -2])}>
            <div
              style={{
                width: photoW,
                height: photoH,
                opacity: pop,
                transform: \`scale(\${interpolate(pop, [0, 1], [0.86, 1])})\`,
              }}
            >
              <TreatedPhoto src={heroPhoto} treatment="high_contrast" borderWidth={4} borderColor={accent} />
            </div>
          </WorldNode>
        )}

        <WorldNode x={textX} y={textY} z={60}>
          <div
            style={{
              width: textBoxW,
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 22,
            }}
          >
            <div
              style={{
                border: \`2px solid \${accent}\`,
                backgroundColor: \`\${accent}1A\`,
                color: accent,
                padding: "10px 24px",
                fontFamily: "monospace",
                fontSize: isLandscape ? 22 : 26,
                fontWeight: 700,
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                opacity: curtain,
              }}
            >
              {subtitle}
            </div>
            <AutoFitText
              text={headline}
              maxWidth={textBoxW}
              maxFontSize={isLandscape ? 104 : 118}
              minFontSize={44}
              maxLines={2}
              textColor={theme.primaryTextLight || "#F4F5F7"}
              accentColor={accent}
              font={theme.fontHeading || "Syne"}
              fontWeight={800}
              animation="char_spring_bounce"
              atFrame={6}
            />
          </div>
        </WorldNode>
      </WorldCamera>

      <div
        style={{
          position: "absolute",
          inset: 0,
          width: "50%",
          backgroundColor: bgColor,
          borderRight: \`3px solid \${accent}\`,
          transform: \`translateX(\${-curtain * 104}%)\`,
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          width: "50%",
          backgroundColor: bgColor,
          borderLeft: \`3px solid \${accent}\`,
          transform: \`translateX(\${curtain * 104}%)\`,
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
}
`;

const DEFAULT_PROPS_SCHEMA: Record<string, unknown> = {
  photos: [
    {
      slotId: "photo_main",
      label: "Foto Utama",
      defaultUrl: "/defaults/negoro-angin/photo-main.jpg",
      aspectHint: "portrait",
    },
  ],
  texts: [
    {
      slotId: "headline",
      label: "Judul Utama",
      defaultValue: "FORGED MOTION ENGINE",
    },
    {
      slotId: "subtitle",
      label: "Subjudul",
      defaultValue: "ADMIN CODE FORGE · 60FPS",
    },
  ],
  assets: [],
  defaultConfig: { accentHex: "#E6FF2A", bgHex: "#07080A" },
};

const SAMPLE_PHOTO_PRESETS = [
  { label: "Editorial", url: "/defaults/negoro-angin/photo-main.jpg" },
  { label: "Portrait 1", url: "/defaults/jedag-jedug/photo-1.png" },
  { label: "Portrait 2", url: "/defaults/jedag-jedug/photo-2.png" },
  { label: "Portrait 3", url: "/defaults/jedag-jedug/photo-3.png" },
];

const QUICK_PROMPTS = [
  "Buat efek tirai retro membelah layar, kamera 3D melesat ke foto polaroid dengan judul kuning neon.",
  "Kinetic typography lirik 3D di ruang gelap dengan garis grid perspektif dan spring pop per huruf.",
  "Showcase kartu kaca 3D berputar halus dengan badge aksen acid lime dan transisi whip-zoom.",
];

const PIPELINE_STEPS = [
  { key: "SCRAPING", label: "Scraping" },
  { key: "VISION_ANALYSIS", label: "Vision" },
  { key: "GENERATING_TSX", label: "Writing TSX" },
  { key: "COMPILING_ESBUILD", label: "esbuild Compile" },
];

interface ConsoleLogEntry {
  id: string;
  time: string;
  level: "info" | "ok" | "warn" | "error";
  message: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  time: string;
  job?: ForgeJobResponse;
  error?: string;
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function stageOrderIndex(stage: string): number {
  if (stage === "SCRAPING") return 0;
  if (stage === "VISION_ANALYSIS" || stage === "VISION") return 1;
  if (stage === "GENERATING_TSX") return 2;
  if (
    stage === "COMPILING_ESBUILD" ||
    stage === "ESBUILD" ||
    stage === "VISUAL_QA" ||
    stage.startsWith("SELF_FIX_")
  ) {
    return 3;
  }
  if (stage === "DONE") return 4;
  return -1;
}

function buildLiveForgeBlueprint(params: {
  slug: string;
  name: string;
  compiledJs: string;
  propsSchema: Record<string, unknown>;
  aspectRatio: AspectChoice;
  durationInFrames: number;
  audioUrl: string | null;
  configOverrides: Record<string, unknown>;
}): MotionTemplateBlueprint {
  const width = params.aspectRatio === "16:9" ? 1920 : 1080;
  const height =
    params.aspectRatio === "16:9" || params.aspectRatio === "1:1" ? 1080 : 1920;
  const durationInFrames = Math.max(
    60,
    Math.min(3600, Math.round(params.durationInFrames || 240))
  );

  const rawPhotos = Array.isArray(params.propsSchema.photos)
    ? (params.propsSchema.photos as Array<Record<string, unknown>>)
    : [];
  const rawTexts = Array.isArray(params.propsSchema.texts)
    ? (params.propsSchema.texts as Array<Record<string, unknown>>)
    : [];
  const rawAssets = Array.isArray(params.propsSchema.assets)
    ? (params.propsSchema.assets as Array<Record<string, unknown>>)
    : [];

  const photos = rawPhotos.map((p, idx) => ({
    slotId: String(p.slotId || `photo_${idx + 1}`),
    label: String(p.label || `Foto ${idx + 1}`),
    defaultUrl: String(p.defaultUrl || "/defaults/negoro-angin/photo-main.jpg"),
    aspectHint: (["portrait", "square", "landscape"].includes(
      String(p.aspectHint || "")
    )
      ? String(p.aspectHint)
      : "portrait") as "portrait" | "square" | "landscape",
  }));

  const texts = rawTexts.map((t, idx) => ({
    slotId: String(t.slotId || `text_${idx + 1}`),
    label: String(t.label || `Teks ${idx + 1}`),
    defaultValue: String(t.defaultValue || `Text ${idx + 1}`),
  }));

  const assets = rawAssets.map((a, idx) => ({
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
    params.propsSchema.defaultConfig &&
    typeof params.propsSchema.defaultConfig === "object"
      ? (params.propsSchema.defaultConfig as Record<string, unknown>)
      : {};

  const mergedConfig = { ...defaultConfig, ...params.configOverrides };
  const accentColor =
    typeof mergedConfig.accentHex === "string" &&
    /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$/.test(mergedConfig.accentHex)
      ? mergedConfig.accentHex
      : "#E6FF2A";
  const darkBackground =
    typeof mergedConfig.bgHex === "string" &&
    /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$/.test(mergedConfig.bgHex)
      ? mergedConfig.bgHex
      : "#07080A";

  return {
    version: "1.0",
    meta: {
      title: params.name || params.slug,
      width,
      height,
      fps: 60,
      durationInFrames,
      bpm: 120,
      beatFrames: [0, 30, 60, 90, 120, 150, 180, 210],
    },
    theme: {
      lightBackground: "#F4F5F7",
      darkBackground,
      primaryTextLight: "#F4F5F7",
      primaryTextDark: "#07080A",
      accentColor,
      secondaryAccent: "#161921",
      fontHeading: "Syne",
      fontBody: "Space Grotesk",
    },
    editableSlots: {
      photos,
      texts,
      assets,
      audio: params.audioUrl
        ? {
            slotId: "forge_ref_audio",
            label: "Audio Referensi",
            defaultUrl: params.audioUrl,
            startFromSec: 0,
            volume: 0.9,
          }
        : null,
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
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          customModuleSlug: params.slug || "forge-draft",
          compiledJs: params.compiledJs,
          moduleConfig: mergedConfig,
          words: [
            {
              text: texts[0]?.defaultValue || "FORGED MOTION",
              textSlotId: texts[0]?.slotId,
              atFrame: 0,
              endFrame: Math.floor(durationInFrames / 2),
              highlight: true,
              tiltDeg: 0,
              animation: "spring_pop",
              textStyle: "solid",
              showWaveform: false,
            },
            {
              text: texts[1]?.defaultValue || "60FPS ENGINE",
              textSlotId: texts[1]?.slotId,
              atFrame: Math.floor(durationInFrames / 2),
              endFrame: durationInFrames,
              highlight: false,
              tiltDeg: 0,
              animation: "spring_pop",
              textStyle: "solid",
              showWaveform: false,
            },
          ],
          photoSlots: photos.map((p) => p.slotId),
          textSlots: texts.map((t) => t.slotId),
          assetSlots: assets.map((a) => a.slotId),
        },
      },
    ],
  };
}

export default function AdminForgePage() {
  const playerRef = useRef<PlayerRef>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const pollTimerRef = useRef<number | null>(null);

  // Module switcher & active module
  const [modules, setModules] = useState<CustomModuleItem[]>([]);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [activeModule, setActiveModule] = useState<CustomModuleItem | null>(
    null
  );
  const [inlineName, setInlineName] = useState("Untitled Forged Module");

  // Left Panel: Setup Referensi (collapsible) & Unified Chat
  const [setupOpen, setSetupOpen] = useState(true);
  const [moduleKind, setModuleKind] =
    useState<CustomModuleKind>("SCENE_MODULE");
  const [aspectRatio, setAspectRatio] = useState<AspectChoice>("9:16");
  const [videoUrl, setVideoUrl] = useState("");
  const [uploadedVideoAssetId, setUploadedVideoAssetId] = useState<
    string | null
  >(null);
  const [uploadedVideoName, setUploadedVideoName] = useState<string | null>(
    null
  );
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingTestPhoto, setUploadingTestPhoto] = useState(false);

  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [activeJob, setActiveJob] = useState<ForgeJobResponse | null>(null);
  const [isRunningJob, setIsRunningJob] = useState(false);

  // Right Panel: Tabbed Stage (Preview 60fps | Code .tsx | Test Slots)
  const [rightTab, setRightTab] = useState<RightTab>("preview");
  const [previewZoom, setPreviewZoom] = useState<PreviewZoom>("fit");
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [previewAudioUrl, setPreviewAudioUrl] = useState<string | null>(null);
  const [previewDurationFrames, setPreviewDurationFrames] = useState(240);

  // Editor & compiled runtime state
  const [sourceTsx, setSourceTsx] = useState(STARTER_TSX);
  const [compiledJs, setCompiledJs] = useState("");
  const [propsSchema, setPropsSchema] =
    useState<Record<string, unknown>>(DEFAULT_PROPS_SCHEMA);
  const [compileStatus, setCompileStatus] = useState<
    "idle" | "compiling" | "ok" | "error"
  >("idle");
  const [lastCompileMs, setLastCompileMs] = useState<number>(0);
  const [detectedImports, setDetectedImports] = useState<string[]>([]);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleLogEntry[]>([]);

  // Live Test Slots overrides
  const [testTexts, setTestTexts] = useState<Record<string, string>>({});
  const [testPhotos, setTestPhotos] = useState<Record<string, string>>({});
  const [testAccentHex, setTestAccentHex] = useState("#E6FF2A");
  const [testBgHex, setTestBgHex] = useState("#07080A");

  // Save / Promote states
  const [savingCode, setSavingCode] = useState(false);
  const [promotingAi, setPromotingAi] = useState(false);
  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [storeTitle, setStoreTitle] = useState("");
  const [storeDesc, setStoreDesc] = useState("");
  const [storeCategory, setStoreCategory] =
    useState<TemplateCategory>("SHOWCASE");
  const [storePrice, setStorePrice] = useState("39000");
  const [storeOriginalPrice, setStoreOriginalPrice] = useState("59000");
  const [storeFeatured, setStoreFeatured] = useState(false);
  const [promotingStore, setPromotingStore] = useState(false);

  const [banner, setBanner] = useState<{
    kind: "ok" | "error";
    text: string;
    storeSlug?: string;
  } | null>(null);

  const appendLog = useCallback(
    (level: ConsoleLogEntry["level"], message: string) => {
      setConsoleLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          time: nowTimeLabel(),
          level,
          message,
        },
        ...prev.slice(0, 49),
      ]);
    },
    []
  );

  const loadModules = useCallback(async () => {
    try {
      const list = await api.admin.forge.listModules();
      setModules(list);
    } catch {
      // ignore initial list error
    }
  }, []);

  const compileCode = useCallback(
    async (
      codeToCompile: string,
      schemaToUse: Record<string, unknown>,
      slugToUse?: string
    ) => {
      setCompileStatus("compiling");
      try {
        const res = await api.admin.forge.compile({
          source_tsx: codeToCompile,
          slug: slugToUse || activeModule?.slug || "forge-sandbox",
          props_schema_json: schemaToUse,
          render_previews: false,
        });
        setLastCompileMs(res.compile_ms);
        setDetectedImports(res.imports || []);
        if (res.ok) {
          setCompiledJs(res.compiled_js);
          setCompileStatus("ok");
          appendLog(
            "ok",
            `AST Security PASS · esbuild compiled in ${res.compile_ms}ms (${res.compiled_js.length} chars)`
          );
          for (const w of res.warnings || []) {
            appendLog("warn", w);
          }
          return true;
        } else {
          setCompileStatus("error");
          for (const err of res.errors || ["Compile gagal"]) {
            appendLog("error", err);
          }
          return false;
        }
      } catch (err) {
        setCompileStatus("error");
        appendLog(
          "error",
          err instanceof Error ? err.message : "Compile request gagal."
        );
        return false;
      }
    },
    [activeModule?.slug, appendLog]
  );

  useEffect(() => {
    void loadModules();
    void compileCode(STARTER_TSX, DEFAULT_PROPS_SCHEMA, "starter-sandbox");
    return () => {
      if (pollTimerRef.current !== null) {
        window.clearTimeout(pollTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, activeJob?.progress_log.length]);

  const selectModule = (mod: CustomModuleItem) => {
    setActiveModule(mod);
    setInlineName(mod.name);
    setSourceTsx(mod.source_tsx);
    setCompiledJs(mod.compiled_js);
    const schemaObj = (mod.props_schema_json || DEFAULT_PROPS_SCHEMA) as Record<
      string,
      unknown
    >;
    setPropsSchema(schemaObj);
    setModuleKind(mod.module_kind);
    setCompileStatus(mod.compiled_js ? "ok" : "idle");
    setTestTexts({});
    setTestPhotos({});
    const savedAudio =
      typeof schemaObj._referenceAudioUrl === "string" &&
      schemaObj._referenceAudioUrl.trim()
        ? schemaObj._referenceAudioUrl
        : null;
    const savedFrames =
      typeof schemaObj._referenceDurationFrames === "number" &&
      schemaObj._referenceDurationFrames >= 60
        ? schemaObj._referenceDurationFrames
        : 240;
    setPreviewAudioUrl(savedAudio);
    setPreviewDurationFrames(savedFrames);
    if (savedAudio) {
      setIsMuted(false);
    }
    setStoreTitle(mod.name);
    setStoreDesc(mod.description);
    setSwitcherOpen(false);
    setChatMessages([
      {
        id: `loaded-${mod.id}`,
        role: "assistant",
        text: `Modul "${mod.name}" (${mod.slug} · v${mod.version}) dimuat. Ketik instruksi revisi di bawah untuk mengiterasi komponen ini.`,
        time: nowTimeLabel(),
      },
    ]);
    appendLog("info", `Loaded module "${mod.slug}" (v${mod.version}, ${mod.status})`);
  };

  const resetToNewModule = () => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setActiveModule(null);
    setActiveJob(null);
    setIsRunningJob(false);
    setInlineName("Untitled Forged Module");
    setSourceTsx(STARTER_TSX);
    setPropsSchema(DEFAULT_PROPS_SCHEMA);
    setTestTexts({});
    setTestPhotos({});
    setTestAccentHex("#E6FF2A");
    setTestBgHex("#07080A");
    setPreviewAudioUrl(null);
    setPreviewDurationFrames(240);
    setChatMessages([]);
    setBanner(null);
    setSwitcherOpen(false);
    setSetupOpen(true);
    void compileCode(STARTER_TSX, DEFAULT_PROPS_SCHEMA, "new-sandbox");
  };

  const handleRenameInline = async () => {
    if (!activeModule) return;
    const trimmed = inlineName.trim();
    if (!trimmed || trimmed === activeModule.name) {
      setInlineName(activeModule.name);
      return;
    }
    try {
      const res = await api.admin.forge.updateModule(activeModule.id, {
        name: trimmed,
      });
      setActiveModule(res.module);
      setInlineName(res.module.name);
      await loadModules();
    } catch {
      setInlineName(activeModule.name);
    }
  };

  const handleUploadReferenceVideo = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    try {
      const asset = await api.assets.upload(file, "BACKGROUND", false);
      setUploadedVideoAssetId(asset.id);
      setUploadedVideoName(asset.original_name);
      appendLog("info", `Video MP4 referensi diunggah: ${asset.original_name}`);
    } catch (err) {
      setBanner({
        kind: "error",
        text:
          err instanceof Error
            ? err.message
            : "Gagal mengunggah video referensi.",
      });
    } finally {
      setUploadingVideo(false);
      e.target.value = "";
    }
  };

  const handleUploadTestPhoto = async (
    e: React.ChangeEvent<HTMLInputElement>,
    slotId = "photo_main"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingTestPhoto(true);
    try {
      const asset = await api.assets.upload(file, "HERO_PHOTO", false);
      setTestPhotos((prev) => ({ ...prev, [slotId]: asset.public_url }));
      appendLog("info", `Foto uji coba terpasang di slot "${slotId}".`);
    } catch (err) {
      setBanner({
        kind: "error",
        text:
          err instanceof Error ? err.message : "Gagal mengunggah foto uji coba.",
      });
    } finally {
      setUploadingTestPhoto(false);
      e.target.value = "";
    }
  };

  const pollForgeJob = useCallback(
    (jobId: string, assistantMsgId: string) => {
      const tick = async () => {
        try {
          const job = await api.admin.forge.getJob(jobId);
          setActiveJob(job);
          setChatMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, job } : m
            )
          );

          if (job.status === "DONE" && job.module) {
            const mod = job.module;
            setActiveModule(mod);
            setInlineName(mod.name);
            setSourceTsx(mod.source_tsx);
            setCompiledJs(mod.compiled_js);
            setPropsSchema(mod.props_schema_json || DEFAULT_PROPS_SCHEMA);
            setStoreTitle(mod.name);
            setStoreDesc(mod.description);
            setCompileStatus("ok");
            setLastCompileMs(job.compile_ms);
            if (job.audio_url) {
              setPreviewAudioUrl(job.audio_url);
              setIsMuted(false);
            }
            if (job.duration_in_frames > 0) {
              setPreviewDurationFrames(job.duration_in_frames);
            }
            setIsRunningJob(false);
            setActiveJob(null);
            setRightTab("preview");
            invalidateCustomModulesRuntimeBundle();
            setChatMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      text: `Modul "${mod.name}" (${mod.slug} · v${mod.version}) berhasil dikompilasi dalam ${job.compile_ms}ms.`,
                      job,
                    }
                  : m
              )
            );
            appendLog(
              "ok",
              `Forge ${job.mode} DONE: "${mod.slug}" v${mod.version} (${job.fix_attempts}x pass, ${job.compile_ms}ms)`
            );
            await loadModules();
            return;
          }

          if (job.status === "FAILED") {
            const errMsg =
              job.error_message ||
              job.errors?.[0] ||
              "Pipeline AI Code Forge gagal.";
            setCompileStatus("error");
            setIsRunningJob(false);
            setActiveJob(null);
            setChatMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      text: "Pipeline Forge gagal menyelesaikan kompilasi.",
                      error: errMsg,
                      job,
                    }
                  : m
              )
            );
            appendLog("error", errMsg);
            return;
          }

          pollTimerRef.current = window.setTimeout(() => {
            void tick();
          }, 800);
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : "Gagal memantau progres job Forge.";
          setIsRunningJob(false);
          setActiveJob(null);
          setCompileStatus("error");
          setChatMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, error: msg } : m
            )
          );
          appendLog("error", msg);
        }
      };

      pollTimerRef.current = window.setTimeout(() => {
        void tick();
      }, 450);
    },
    [appendLog, loadModules]
  );

  const handleSendUnifiedChat = async (
    e?: React.FormEvent,
    overrideText?: string
  ) => {
    e?.preventDefault();
    const text = (overrideText ?? chatInput).trim();
    if (!text || isRunningJob) return;

    const userMsgId = `u-${Date.now()}`;
    const assistantMsgId = `a-${Date.now() + 1}`;
    const isIteratingExisting = activeModule !== null;

    setChatInput("");
    setBanner(null);
    setSetupOpen(false);
    setIsRunningJob(true);
    setCompileStatus("compiling");
    setChatMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", text, time: nowTimeLabel() },
      {
        id: assistantMsgId,
        role: "assistant",
        text: isIteratingExisting
          ? `Mengiterasi modul "${activeModule.slug}"...`
          : "Memulai pipeline AI Code Forge...",
        time: nowTimeLabel(),
      },
    ]);

    try {
      const queuedJob = isIteratingExisting
        ? await api.admin.forge.iterate({
            existing_module_id: activeModule.id,
            prompt: text,
            module_kind: moduleKind,
            aspect_ratio: aspectRatio,
            render_previews: false,
          })
        : await api.admin.forge.generate({
            prompt: text,
            module_kind: moduleKind,
            aspect_ratio: aspectRatio,
            video_url: videoUrl.trim() || undefined,
            uploaded_video_asset_id: uploadedVideoAssetId || undefined,
            render_previews: false,
          });

      setActiveJob(queuedJob);
      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId ? { ...m, job: queuedJob } : m
        )
      );
      appendLog(
        "info",
        `Job #${queuedJob.job_id.slice(0, 8)} queued (${queuedJob.mode})`
      );
      pollForgeJob(queuedJob.job_id, assistantMsgId);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Tidak dapat terhubung ke backend API (:8000).";
      setIsRunningJob(false);
      setCompileStatus("error");
      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? { ...m, text: "Gagal mengirim perintah ke API.", error: msg }
            : m
        )
      );
      appendLog("error", msg);
    }
  };

  const handleSaveManualEdit = async () => {
    if (!activeModule) {
      await compileCode(sourceTsx, propsSchema);
      return;
    }
    setSavingCode(true);
    setBanner(null);
    setCompileStatus("compiling");
    try {
      const res = await api.admin.forge.updateModule(activeModule.id, {
        source_tsx: sourceTsx,
        props_schema_json: propsSchema,
        module_kind: moduleKind,
      });
      setActiveModule(res.module);
      setCompiledJs(res.module.compiled_js);
      setCompileStatus("ok");
      setLastCompileMs(res.compile_ms);
      invalidateCustomModulesRuntimeBundle();
      appendLog(
        "ok",
        `Saved "${res.module.slug}" v${res.module.version} (${res.compile_ms}ms)`
      );
      setBanner({
        kind: "ok",
        text: `Perubahan TSX disimpan & dikompilasi ke v${res.module.version}.`,
      });
      await loadModules();
    } catch (err) {
      setCompileStatus("error");
      const msg =
        err instanceof Error ? err.message : "Gagal menyimpan & compile TSX.";
      appendLog("error", msg);
      setBanner({ kind: "error", text: msg });
    } finally {
      setSavingCode(false);
    }
  };

  const handlePromoteToAI = async () => {
    if (!activeModule) return;
    setPromotingAi(true);
    setBanner(null);
    try {
      const res = await api.admin.forge.promoteModule(activeModule.id, {
        mode: "TO_AI_REGISTRY",
      });
      setActiveModule(res.module);
      invalidateCustomModulesRuntimeBundle();
      appendLog(
        "ok",
        `Promoted "${res.module.slug}" ke AI Premium Registry + pgvector recipe #${res.recipe_id?.slice(0, 8)}`
      );
      setBanner({
        kind: "ok",
        text: `Modul "${res.module.slug}" aktif di AI Catalog Registry & pgvector! User Premium di /create kini otomatis dapat menggunakannya.`,
      });
      await loadModules();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal mempromosikan ke AI.";
      appendLog("error", msg);
      setBanner({ kind: "error", text: msg });
    } finally {
      setPromotingAi(false);
    }
  };

  const handlePromoteToStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModule) return;
    setPromotingStore(true);
    setBanner(null);
    try {
      const res = await api.admin.forge.promoteModule(activeModule.id, {
        mode: "TO_STORE_CATALOG",
        store_title: storeTitle.trim() || activeModule.name,
        store_description: storeDesc.trim() || activeModule.description,
        store_category: storeCategory,
        price_idr: Math.max(0, Number(storePrice) || 0),
        original_price_idr: storeOriginalPrice.trim()
          ? Math.max(0, Number(storeOriginalPrice) || 0)
          : null,
        is_featured: storeFeatured,
      });
      setActiveModule(res.module);
      setStoreModalOpen(false);
      invalidateCustomModulesRuntimeBundle();
      appendLog(
        "ok",
        `Published "${res.module.slug}" ke Store Catalog -> /store/${res.template_slug}`
      );
      setBanner({
        kind: "ok",
        text: "Template berhasil dipublish ke Katalog Store dan langsung siap dibeli!",
        storeSlug: res.template_slug || undefined,
      });
      await loadModules();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal publish ke Store Catalog.";
      appendLog("error", msg);
      setBanner({ kind: "error", text: msg });
    } finally {
      setPromotingStore(false);
    }
  };

  const handleDeleteModule = async (mod: CustomModuleItem) => {
    if (!window.confirm(`Hapus permanen custom module "${mod.slug}"?`)) return;
    try {
      await api.admin.forge.deleteModule(mod.id);
      if (activeModule?.id === mod.id) {
        resetToNewModule();
      }
      invalidateCustomModulesRuntimeBundle();
      await loadModules();
      appendLog("warn", `Deleted custom module "${mod.slug}".`);
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus modul.",
      });
    }
  };

  const liveBlueprint = useMemo(
    () =>
      buildLiveForgeBlueprint({
        slug: activeModule?.slug || "forge-live-sandbox",
        name: inlineName || activeModule?.name || "Forge Live Sandbox",
        compiledJs,
        propsSchema,
        aspectRatio,
        durationInFrames: previewDurationFrames,
        audioUrl: previewAudioUrl,
        configOverrides: {
          accentHex: testAccentHex,
          bgHex: testBgHex,
        },
      }),
    [
      activeModule?.slug,
      activeModule?.name,
      inlineName,
      compiledJs,
      propsSchema,
      aspectRatio,
      previewDurationFrames,
      previewAudioUrl,
      testAccentHex,
      testBgHex,
    ]
  );

  const liveCustomProps = useMemo<CustomBlueprintProps>(
    () => ({
      texts: testTexts,
      photos: testPhotos,
    }),
    [testTexts, testPhotos]
  );

  const playerInputProps = useMemo<MasterCompositionProps>(
    () => ({
      blueprint: liveBlueprint,
      customProps: liveCustomProps,
      customModulesJs: compiledJs
        ? { [activeModule?.slug || "forge-live-sandbox"]: compiledJs }
        : undefined,
    }),
    [liveBlueprint, liveCustomProps, compiledJs, activeModule?.slug]
  );

  const lineCount = useMemo(() => sourceTsx.split("\n").length, [sourceTsx]);

  const handleEditorKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      void handleSaveManualEdit();
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next =
        sourceTsx.substring(0, start) + "  " + sourceTsx.substring(end);
      setSourceTsx(next);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  const previewStageWidthStyle = useMemo(() => {
    if (aspectRatio === "16:9") {
      return previewZoom === "75"
        ? "min(100%, 620px)"
        : previewZoom === "100"
          ? "min(100%, 920px)"
          : "min(100%, 780px)";
    }
    if (aspectRatio === "1:1") {
      return previewZoom === "75"
        ? "min(100%, 380px)"
        : previewZoom === "100"
          ? "min(100%, 540px)"
          : "min(100%, 460px)";
    }
    return previewZoom === "75"
      ? "min(100%, 260px)"
      : previewZoom === "100"
        ? "min(100%, 390px)"
        : "min(100%, 330px)";
  }, [aspectRatio, previewZoom]);

  return (
    <div className="flex flex-col gap-3">
      {/* =====================================================================
          TOP BAR RINGKAS (Switcher + Inline Name + Status + 2 Primary CTAs)
         ===================================================================== */}
      <div className="relative flex flex-wrap items-center justify-between gap-3 border border-white/[0.08] bg-[#0F1115] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Module Dropdown Switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSwitcherOpen((o) => !o)}
              className="inline-flex h-9 items-center gap-2 border border-white/[0.14] bg-[#07080A] px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#F4F5F7] transition-colors hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
            >
              <FolderOpen className="h-3.5 w-3.5 text-[#E6FF2A]" />
              <span>Daftar Modul Forge ({modules.length})</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>

            {switcherOpen && (
              <div className="absolute left-0 top-11 z-40 w-80 border border-white/[0.14] bg-[#0F1115] shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/[0.08] px-3 py-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#E6FF2A]">
                    MODUL TERSIMPAN
                  </span>
                  <button
                    type="button"
                    onClick={() => setSwitcherOpen(false)}
                    className="text-[#8A909E] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="max-h-72 divide-y divide-white/[0.06] overflow-y-auto">
                  {modules.length === 0 ? (
                    <p className="p-4 text-center font-mono text-[10px] text-[#8A909E]">
                      Belum ada modul tersimpan.
                    </p>
                  ) : (
                    modules.map((mod) => (
                      <div
                        key={mod.id}
                        className={cn(
                          "flex items-center justify-between gap-2 px-3 py-2.5 transition-colors hover:bg-white/[0.03]",
                          activeModule?.id === mod.id && "bg-[#E6FF2A]/[0.07]"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => selectModule(mod)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate font-mono text-[11px] font-bold text-[#F4F5F7]">
                            {mod.name}
                          </p>
                          <p className="mt-0.5 truncate font-mono text-[9px] text-[#8A909E]">
                            {mod.slug} · v{mod.version} · {mod.status} ·{" "}
                            {formatRelativeDate(mod.updated_at)}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteModule(mod)}
                          aria-label={`Hapus ${mod.slug}`}
                          className="p-1 text-[#5C6270] hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={resetToNewModule}
            className="inline-flex h-9 items-center gap-1.5 border border-white/[0.12] bg-[#161921] px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#F4F5F7] transition-colors hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Baru</span>
          </button>

          {/* Inline-editable Module Name */}
          <div className="flex items-center gap-2 border-l border-white/[0.08] pl-3">
            <input
              type="text"
              value={inlineName}
              onChange={(e) => setInlineName(e.target.value)}
              onBlur={() => void handleRenameInline()}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur();
                }
              }}
              aria-label="Nama Modul Forge"
              className="h-8 w-44 border border-transparent bg-transparent px-2 font-display text-sm font-bold text-[#F4F5F7] transition-colors hover:border-white/[0.12] focus:border-[#E6FF2A] focus:bg-[#07080A] focus:outline-none sm:w-56"
            />

            <span
              className={cn(
                "border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em]",
                compileStatus === "ok"
                  ? "border-[#E6FF2A]/45 bg-[#E6FF2A]/12 text-[#E6FF2A]"
                  : compileStatus === "compiling"
                    ? "border-amber-400/45 bg-amber-400/12 text-amber-300"
                    : compileStatus === "error"
                      ? "border-red-500/45 bg-red-500/15 text-red-400"
                      : "border-white/[0.12] bg-[#07080A] text-[#8A909E]"
              )}
            >
              {compileStatus === "ok"
                ? `COMPILED · v${activeModule?.version ?? 1}`
                : compileStatus === "compiling"
                  ? "COMPILING..."
                  : compileStatus === "error"
                    ? "COMPILE ERROR"
                    : "SANDBOX"}
            </span>
          </div>
        </div>

        {/* 2 Primary 1-Click Promote CTAs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!activeModule || promotingAi}
            onClick={() => void handlePromoteToAI()}
            className="inline-flex h-9 items-center gap-2 border border-[#E6FF2A]/60 bg-[#E6FF2A]/12 px-3.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#E6FF2A] transition-colors hover:bg-[#E6FF2A]/22 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {promotingAi ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Cpu className="h-3.5 w-3.5" />
            )}
            <span>Promote ke AI Premium</span>
          </button>

          <button
            type="button"
            disabled={!activeModule}
            onClick={() => {
              if (!activeModule) return;
              setStoreTitle(inlineName || activeModule.name);
              setStoreDesc(activeModule.description);
              setStoreModalOpen(true);
            }}
            className="inline-flex h-9 items-center gap-2 bg-[#E6FF2A] px-3.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#07080A] transition-colors hover:bg-[#D4F018] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Publish ke Store</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 border px-4 py-2.5 text-xs",
            banner.kind === "ok"
              ? "border-[#E6FF2A]/45 bg-[#E6FF2A]/10 text-[#E6FF2A]"
              : "border-red-500/45 bg-red-500/10 text-red-200"
          )}
        >
          <div className="flex items-center gap-2">
            {banner.kind === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
            )}
            <span>{banner.text}</span>
          </div>
          {banner.storeSlug && (
            <Link
              href={`/store/${banner.storeSlug}`}
              className="border border-[#E6FF2A] bg-[#07080A] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#E6FF2A] hover:bg-[#E6FF2A] hover:text-[#07080A]"
            >
              Buka di Store →
            </Link>
          )}
        </div>
      )}

      {/* =====================================================================
          2-PANEL MODERN SPLIT WORKSPACE (36% KIRI | 64% KANAN)
         ===================================================================== */}
      <div className="grid min-h-[calc(100vh-11.5rem)] grid-cols-1 gap-4 lg:grid-cols-[36%_minmax(0,1fr)]">
        {/* PANEL KIRI (36%) — UNIFIED AI FORGE CHAT */}
        <section className="flex min-h-[560px] flex-col border border-white/[0.08] bg-[#0F1115]">
          {/* Collapsible Setup Referensi */}
          <div className="border-b border-white/[0.08]">
            <button
              type="button"
              onClick={() => setSetupOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-white/[0.02]"
            >
              <div className="flex items-center gap-2">
                <Sliders className="h-3.5 w-3.5 text-[#E6FF2A]" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#F4F5F7]">
                  Setup Referensi &amp; Kanvas
                </span>
                <span className="border border-white/[0.1] bg-[#07080A] px-1.5 py-0.5 font-mono text-[9px] text-[#8A909E]">
                  {aspectRatio} · {moduleKind.replace("_", " ")}
                </span>
              </div>
              {setupOpen ? (
                <ChevronUp className="h-4 w-4 text-[#8A909E]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#8A909E]" />
              )}
            </button>

            {setupOpen && (
              <div className="space-y-3 border-t border-white/[0.06] bg-[#0B0D11] px-4 py-3.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-mono text-[9px] uppercase tracking-[0.12em] text-[#8A909E]">
                      Tipe Modul
                    </label>
                    <select
                      value={moduleKind}
                      onChange={(e) =>
                        setModuleKind(e.target.value as CustomModuleKind)
                      }
                      className="font-mono mt-1 h-9 w-full border border-white/[0.1] bg-[#161921] px-2 text-[11px] text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                    >
                      <option value="SCENE_MODULE">Scene Module</option>
                      <option value="EFFECT_OVERLAY">Effect Overlay</option>
                      <option value="FULL_TEMPLATE">Full Template</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-mono text-[9px] uppercase tracking-[0.12em] text-[#8A909E]">
                      Rasio Kanvas
                    </label>
                    <div className="mt-1 grid grid-cols-3 gap-1">
                      {(["9:16", "1:1", "16:9"] as const).map((ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => setAspectRatio(ratio)}
                          className={cn(
                            "h-9 border font-mono text-[10px] font-bold transition-colors",
                            aspectRatio === ratio
                              ? "border-[#E6FF2A] bg-[#E6FF2A] text-[#07080A]"
                              : "border-white/[0.1] bg-[#161921] text-[#8A909E] hover:text-white"
                          )}
                        >
                          {ratio}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[9px] uppercase tracking-[0.12em] text-[#8A909E]">
                    Link TikTok Referensi (Opsional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://www.tiktok.com/@user/video/..."
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    className="font-mono mt-1 h-9 w-full border border-white/[0.1] bg-[#161921] px-2.5 text-[11px] text-[#F4F5F7] placeholder:text-[#5C6270] focus:border-[#E6FF2A] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex h-9 cursor-pointer items-center justify-between gap-2 border border-dashed border-white/[0.16] bg-[#07080A] px-2.5 font-mono text-[10px] text-[#A3A8B5] transition-colors hover:border-[#E6FF2A] hover:text-[#E6FF2A]">
                    <span className="truncate">
                      {uploadingVideo
                        ? "Mengunggah MP4..."
                        : uploadedVideoName || "Upload MP4 Ref"}
                    </span>
                    <Upload className="h-3.5 w-3.5 shrink-0" />
                    <input
                      type="file"
                      accept="video/mp4,video/quicktime,video/webm"
                      onChange={handleUploadReferenceVideo}
                      className="hidden"
                    />
                  </label>

                  <label className="flex h-9 cursor-pointer items-center justify-between gap-2 border border-dashed border-white/[0.16] bg-[#07080A] px-2.5 font-mono text-[10px] text-[#A3A8B5] transition-colors hover:border-[#E6FF2A] hover:text-[#E6FF2A]">
                    <span className="truncate">
                      {uploadingTestPhoto ? "Mengunggah..." : "Foto Uji Coba"}
                    </span>
                    <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => void handleUploadTestPhoto(e, "photo_main")}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Middle: Riwayat Chat & Live Step Progress */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {chatMessages.length === 0 ? (
              <div className="flex h-full flex-col justify-between gap-4 py-2">
                <div className="border border-white/[0.08] bg-[#07080A] p-4">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#E6FF2A]">
                    AI CODE FORGE // ARTIFACT BUILDER
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[#A3A8B5]">
                    Pesan pertama akan membuat komponen React/Remotion (
                    <code className="font-mono text-[#F4F5F7]">.tsx</code>) baru
                    dan mengompilasinya lewat{" "}
                    <code className="font-mono text-[#F4F5F7]">esbuild</code>.
                    Pesan berikutnya di modul ini otomatis menjalankan{" "}
                    <strong className="text-[#F4F5F7]">Iterasi/Revisi</strong>.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#5C6270]">
                    CONTOH PROMPT CEPAT
                  </p>
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void handleSendUnifiedChat(undefined, q)}
                      className="block w-full border border-white/[0.08] bg-[#07080A] p-2.5 text-left text-[11px] leading-relaxed text-[#D7DAE2] transition-colors hover:border-[#E6FF2A] hover:text-white"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    "border p-3 text-xs",
                    msg.role === "user"
                      ? "ml-6 border-[#E6FF2A]/35 bg-[#E6FF2A]/[0.07] text-[#F4F5F7]"
                      : "mr-2 border-white/[0.08] bg-[#07080A] text-[#D7DAE2]"
                  )}
                >
                  <div className="mb-1.5 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.12em]">
                    <span
                      className={
                        msg.role === "user" ? "text-[#E6FF2A]" : "text-[#8A909E]"
                      }
                    >
                      {msg.role === "user" ? "ADMIN PROMPT" : "FORGE ENGINE"}
                    </span>
                    <span className="text-[#5C6270]">{msg.time}</span>
                  </div>

                  <p className="leading-relaxed">{msg.text}</p>

                  {/* Live Pipeline Progress Stepper */}
                  {msg.job && (
                    <div className="mt-3 space-y-2.5 border-t border-white/[0.08] pt-3">
                      <div className="grid grid-cols-4 gap-1">
                        {PIPELINE_STEPS.map((step, idx) => {
                          const currentIdx = stageOrderIndex(msg.job!.stage);
                          const isDone =
                            msg.job!.status === "DONE" || currentIdx > idx;
                          const isActive =
                            msg.job!.status !== "DONE" &&
                            msg.job!.status !== "FAILED" &&
                            currentIdx === idx;
                          return (
                            <div
                              key={step.key}
                              className={cn(
                                "border px-1.5 py-1 text-center font-mono text-[9px] uppercase",
                                isDone
                                  ? "border-[#E6FF2A]/50 bg-[#E6FF2A]/15 text-[#E6FF2A]"
                                  : isActive
                                    ? "border-amber-400/60 bg-amber-400/15 text-amber-300"
                                    : "border-white/[0.08] bg-[#0F1115] text-[#5C6270]"
                              )}
                            >
                              {step.label}
                            </div>
                          );
                        })}
                      </div>

                      {/* Badges: Progress %, Self-Fix count, Compile ms */}
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9px]">
                        <span className="border border-white/[0.1] bg-[#0F1115] px-1.5 py-0.5 text-[#D7DAE2]">
                          {msg.job.stage} · {msg.job.progress_percent}%
                        </span>
                        {msg.job.fix_attempts > 1 && (
                          <span className="border border-amber-400/45 bg-amber-400/15 px-1.5 py-0.5 text-amber-300">
                            SELF-FIX {msg.job.fix_attempts - 1}X
                          </span>
                        )}
                        {msg.job.compile_ms > 0 && (
                          <span className="border border-[#E6FF2A]/40 bg-[#E6FF2A]/10 px-1.5 py-0.5 text-[#E6FF2A]">
                            ESBUILD {msg.job.compile_ms}ms
                          </span>
                        )}
                        {msg.job.audio_url && (
                          <span className="border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-300">
                            AUDIO SYNCED ({(msg.job.duration_in_frames / 60).toFixed(1)}s)
                          </span>
                        )}
                        {msg.job.qa_report && (
                          <span className="border border-sky-400/40 bg-sky-400/10 px-1.5 py-0.5 text-sky-300">
                            QA {msg.job.qa_report.score ?? "-"}/10
                            {msg.job.qa_report.revised ? " · REVISED" : ""}
                          </span>
                        )}
                      </div>

                      {/* Vision Deconstruction Summary Proof */}
                      {msg.job.vision_summary && (
                        <div className="border border-[#E6FF2A]/35 bg-[#E6FF2A]/[0.06] p-2.5 font-mono text-[10px] leading-relaxed text-[#E6FF2A]">
                          <span className="font-bold">[VISION] </span>
                          <span className="text-[#F4F5F7]">
                            {msg.job.vision_summary}
                          </span>
                        </div>
                      )}

                      {/* Live Progress Log */}
                      {msg.job.progress_log.length > 0 && (
                        <div className="max-h-28 space-y-0.5 overflow-y-auto border border-white/[0.06] bg-[#0B0D11] p-2 font-mono text-[10px] text-[#8A909E]">
                          {msg.job.progress_log.map((line, i) => (
                            <p key={i} className="break-words leading-snug">
                              {line}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Specific Actionable Error Message */}
                  {msg.error && (
                    <div className="mt-2.5 flex items-start gap-2 border border-red-500/40 bg-red-500/10 p-2.5 font-mono text-[10px] text-red-300">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                      <span className="break-words">{msg.error}</span>
                    </div>
                  )}
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Bottom: Unified Chat Input (First message = Generate, Subsequent = Iterate) */}
          <form
            onSubmit={handleSendUnifiedChat}
            className="border-t border-white/[0.08] bg-[#0B0D11] p-3"
          >
            <div className="mb-1.5 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.12em]">
              <span className="text-[#E6FF2A]">
                {activeModule
                  ? `MODE ITERASI → ${activeModule.slug} (v${activeModule.version})`
                  : "MODE GENERATE MODUL BARU"}
              </span>
              {isRunningJob && (
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  {activeJob?.stage || "PROCESSING"}
                </span>
              )}
            </div>

            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                disabled={isRunningJob}
                placeholder={
                  activeModule
                    ? 'Ketik revisi, misal: "percepat kamera di detik ke-2, ganti aksen jadi cyan"...'
                    : "Deskripsikan efek / template motion graphics 60fps yang ingin dibuat..."
                }
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendUnifiedChat();
                  }
                }}
                className="min-h-[54px] flex-1 resize-none border border-white/[0.12] bg-[#161921] p-2.5 text-xs text-[#F4F5F7] placeholder:text-[#5C6270] focus:border-[#E6FF2A] focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={isRunningJob || !chatInput.trim()}
                aria-label="Kirim instruksi AI Forge"
                className="inline-flex h-[54px] w-12 shrink-0 items-center justify-center bg-[#E6FF2A] text-[#07080A] transition-colors hover:bg-[#D4F018] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isRunningJob ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </div>
          </form>
        </section>

        {/* PANEL KANAN (64%) — CLEAN TABBED STAGE [ Preview 60fps | Code .tsx | Test Slots ] */}
        <section className="flex min-h-[560px] flex-col border border-white/[0.08] bg-[#0F1115]">
          {/* Stage Tabs Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0B0D11] px-4 py-2">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: "preview" as const, label: "Preview 60fps", icon: Layers },
                  { id: "code" as const, label: "Code .tsx", icon: Code2 },
                  { id: "slots" as const, label: "Test Slots", icon: Sliders },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = rightTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setRightTab(t.id)}
                    className={cn(
                      "inline-flex h-9 items-center gap-2 border px-3.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors",
                      active
                        ? "border-[#E6FF2A] bg-[#E6FF2A] text-[#07080A]"
                        : "border-transparent text-[#8A909E] hover:border-white/[0.1] hover:text-white"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Contextual Controls per Tab */}
            {rightTab === "preview" && (
              <div className="flex items-center gap-1.5">
                <div className="flex border border-white/[0.1] bg-[#07080A]">
                  {(
                    [
                      { id: "fit" as const, label: "FIT" },
                      { id: "75" as const, label: "75%" },
                      { id: "100" as const, label: "100%" },
                    ] as const
                  ).map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setPreviewZoom(z.id)}
                      className={cn(
                        "h-7 px-2 font-mono text-[10px] font-semibold transition-colors",
                        previewZoom === z.id
                          ? "bg-[#E6FF2A] text-[#07080A]"
                          : "text-[#8A909E] hover:text-white"
                      )}
                    >
                      {z.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (isPlaying) {
                      playerRef.current?.pause();
                      setIsPlaying(false);
                    } else {
                      playerRef.current?.play();
                      setIsPlaying(true);
                    }
                  }}
                  className="inline-flex h-7 items-center gap-1 border border-white/[0.12] bg-[#07080A] px-2.5 font-mono text-[10px] text-[#F4F5F7] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                >
                  {isPlaying ? (
                    <Pause className="h-3 w-3" />
                  ) : (
                    <Play className="h-3 w-3" />
                  )}
                  <span>{isPlaying ? "PAUSE" : "PLAY"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => playerRef.current?.seekTo(0)}
                  aria-label="Reset frame ke 0"
                  className="inline-flex h-7 w-7 items-center justify-center border border-white/[0.12] bg-[#07080A] text-[#8A909E] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (isMuted) {
                      playerRef.current?.unmute();
                      setIsMuted(false);
                    } else {
                      playerRef.current?.mute();
                      setIsMuted(true);
                    }
                  }}
                  aria-label={isMuted ? "Aktifkan audio" : "Bisukan audio"}
                  className="inline-flex h-7 w-7 items-center justify-center border border-white/[0.12] bg-[#07080A] text-[#8A909E] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                >
                  {isMuted ? (
                    <VolumeX className="h-3 w-3" />
                  ) : (
                    <Volume2 className="h-3 w-3 text-[#E6FF2A]" />
                  )}
                </button>
              </div>
            )}

            {rightTab === "code" && (
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular text-[10px] text-[#5C6270]">
                  {lineCount} lines
                </span>
                <button
                  type="button"
                  disabled={compileStatus === "compiling"}
                  onClick={() => void compileCode(sourceTsx, propsSchema)}
                  className="inline-flex h-8 items-center gap-1.5 border border-[#E6FF2A]/50 bg-[#E6FF2A]/12 px-3 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#E6FF2A] hover:bg-[#E6FF2A]/22 disabled:opacity-40"
                >
                  <RefreshCw
                    className={cn(
                      "h-3 w-3",
                      compileStatus === "compiling" && "animate-spin"
                    )}
                  />
                  <span>Compile &amp; Apply</span>
                </button>
                {activeModule && (
                  <button
                    type="button"
                    disabled={savingCode}
                    onClick={() => void handleSaveManualEdit()}
                    className="inline-flex h-8 items-center gap-1.5 bg-[#E6FF2A] px-3 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#07080A] hover:bg-[#D4F018] disabled:opacity-40"
                  >
                    <Save className="h-3 w-3" />
                    <span>{savingCode ? "..." : "Simpan Versi"}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* TAB 1: PREVIEW 60FPS */}
          {rightTab === "preview" && (
            <div className="flex flex-1 flex-col items-center justify-center bg-[#07080A] p-6">
              <div
                className="w-full overflow-hidden border border-white/[0.12] bg-black shadow-2xl transition-all"
                style={{
                  width: previewStageWidthStyle,
                  aspectRatio: `${liveBlueprint.meta.width} / ${liveBlueprint.meta.height}`,
                }}
              >
                <Player
                  ref={playerRef}
                  component={MasterComposition}
                  inputProps={playerInputProps}
                  compositionWidth={liveBlueprint.meta.width}
                  compositionHeight={liveBlueprint.meta.height}
                  fps={liveBlueprint.meta.fps}
                  durationInFrames={liveBlueprint.meta.durationInFrames}
                  loop
                  autoPlay
                  initiallyMuted={isMuted}
                  controls
                  acknowledgeRemotionLicense
                  style={{ width: "100%", height: "100%" }}
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-3 font-mono text-[10px] text-[#8A909E]">
                <span>
                  CANVAS: {liveBlueprint.meta.width}×{liveBlueprint.meta.height}{" "}
                  @ {liveBlueprint.meta.fps}FPS
                </span>
                <span>·</span>
                <span>
                  DURASI: {(liveBlueprint.meta.durationInFrames / 60).toFixed(1)}s (
                  {liveBlueprint.meta.durationInFrames}f)
                </span>
                {previewAudioUrl && (
                  <>
                    <span>·</span>
                    <span className="text-[#E6FF2A]">AUDIO REFERENSI AKTIF</span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: CODE .TSX (FULL 64% WIDTH) */}
          {rightTab === "code" && (
            <div className="flex flex-1 flex-col">
              <div className="relative flex min-h-[420px] flex-1 bg-[#07080A]">
                <div
                  aria-hidden
                  className="select-none border-r border-white/[0.06] bg-[#0B0D11] px-3 py-3 text-right font-mono text-[12px] leading-[1.6] text-[#4B5160]"
                >
                  {Array.from({ length: Math.max(24, lineCount) }).map((_, i) => (
                    <div key={i}>{i + 1}</div>
                  ))}
                </div>
                <textarea
                  spellCheck={false}
                  value={sourceTsx}
                  onChange={(e) => setSourceTsx(e.target.value)}
                  onKeyDown={handleEditorKeyDown}
                  className="min-h-[420px] w-full flex-1 resize-none bg-transparent p-3.5 font-mono text-[12px] leading-[1.6] text-[#ECEEF2] focus:outline-none"
                />
              </div>

              {/* AST Security & esbuild Console */}
              <div className="border-t border-white/[0.08] bg-[#0B0D11] p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em]">
                    <ShieldCheck
                      className={cn(
                        "h-3.5 w-3.5",
                        compileStatus === "ok"
                          ? "text-[#E6FF2A]"
                          : compileStatus === "error"
                            ? "text-red-400"
                            : "text-[#8A909E]"
                      )}
                    />
                    <span className="text-[#F4F5F7]">
                      AST SECURITY &amp; ESBUILD CONSOLE
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                    {detectedImports.map((imp) => (
                      <span
                        key={imp}
                        className="border border-white/[0.08] bg-[#161921] px-1.5 py-0.5 text-[9px] text-[#A3A8B5]"
                      >
                        {imp}
                      </span>
                    ))}
                    {compileStatus === "ok" && (
                      <span className="border border-[#E6FF2A]/40 bg-[#E6FF2A]/15 px-2 py-0.5 text-[#E6FF2A]">
                        PASS · {lastCompileMs}ms
                      </span>
                    )}
                    {compileStatus === "error" && (
                      <span className="border border-red-500/40 bg-red-500/15 px-2 py-0.5 text-red-400">
                        BLOCKED / ERROR
                      </span>
                    )}
                  </div>
                </div>

                <div className="max-h-32 space-y-1 overflow-y-auto font-mono text-[11px]">
                  {consoleLogs.length === 0 ? (
                    <p className="text-[#5C6270]">
                      Siap mengompilasi TSX dengan AST whitelist scanner...
                    </p>
                  ) : (
                    consoleLogs.map((log) => (
                      <div
                        key={log.id}
                        className={cn(
                          "flex items-start gap-2",
                          log.level === "error"
                            ? "text-red-400"
                            : log.level === "warn"
                              ? "text-amber-300"
                              : log.level === "ok"
                                ? "text-[#E6FF2A]"
                                : "text-[#8A909E]"
                        )}
                      >
                        <span className="shrink-0 text-[#5C6270]">
                          [{log.time}]
                        </span>
                        <span className="break-words">{log.message}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: TEST SLOTS (REAL-TIME EDITABILITY VERIFIER) */}
          {rightTab === "slots" && (
            <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-2">
              {/* Text & Color Controls */}
              <div className="space-y-5">
                <div>
                  <p className="border-b border-white/[0.08] pb-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#E6FF2A]">
                    TEXT SLOTS ({liveBlueprint.editableSlots.texts.length})
                  </p>
                  <div className="mt-3 space-y-3">
                    {liveBlueprint.editableSlots.texts.length === 0 ? (
                      <p className="font-mono text-xs text-[#8A909E]">
                        Modul ini belum mendefinisikan text slots di propsSchema.
                      </p>
                    ) : (
                      liveBlueprint.editableSlots.texts.map((slot) => (
                        <div key={slot.slotId}>
                          <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
                            {slot.label}{" "}
                            <span className="text-[#5C6270]">
                              ({slot.slotId})
                            </span>
                          </label>
                          <input
                            type="text"
                            value={testTexts[slot.slotId] ?? slot.defaultValue}
                            onChange={(e) =>
                              setTestTexts((prev) => ({
                                ...prev,
                                [slot.slotId]: e.target.value,
                              }))
                            }
                            className="mt-1.5 h-10 w-full border border-white/[0.12] bg-[#161921] px-3 text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                          />
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <p className="border-b border-white/[0.08] pb-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#E6FF2A]">
                    WARNA &amp; CONFIG REAL-TIME
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
                        Accent Color
                      </label>
                      <div className="mt-1.5 flex items-center gap-2 border border-white/[0.12] bg-[#161921] px-2.5 py-1.5">
                        <input
                          type="color"
                          value={testAccentHex}
                          onChange={(e) => setTestAccentHex(e.target.value)}
                          className="h-6 w-8 cursor-pointer bg-transparent"
                        />
                        <span className="font-mono text-xs text-[#F4F5F7]">
                          {testAccentHex.toUpperCase()}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
                        Background Color
                      </label>
                      <div className="mt-1.5 flex items-center gap-2 border border-white/[0.12] bg-[#161921] px-2.5 py-1.5">
                        <input
                          type="color"
                          value={testBgHex}
                          onChange={(e) => setTestBgHex(e.target.value)}
                          className="h-6 w-8 cursor-pointer bg-transparent"
                        />
                        <span className="font-mono text-xs text-[#F4F5F7]">
                          {testBgHex.toUpperCase()}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Photo Slot Controls */}
              <div className="space-y-4">
                <p className="border-b border-white/[0.08] pb-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#E6FF2A]">
                  PHOTO SLOTS ({liveBlueprint.editableSlots.photos.length})
                </p>
                {liveBlueprint.editableSlots.photos.length === 0 ? (
                  <p className="font-mono text-xs text-[#8A909E]">
                    Modul ini tidak menggunakan photo slot (mode pure-typography /
                    overlay).
                  </p>
                ) : (
                  liveBlueprint.editableSlots.photos.map((slot) => (
                    <div
                      key={slot.slotId}
                      className="space-y-2.5 border border-white/[0.08] bg-[#07080A] p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#F4F5F7]">
                          {slot.label}{" "}
                          <span className="text-[#5C6270]">({slot.slotId})</span>
                        </span>
                        <label className="inline-flex cursor-pointer items-center gap-1 border border-white/[0.14] bg-[#161921] px-2 py-1 font-mono text-[9px] uppercase text-[#E6FF2A] hover:border-[#E6FF2A]">
                          <Upload className="h-3 w-3" />
                          <span>Upload Foto</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) =>
                              void handleUploadTestPhoto(e, slot.slotId)
                            }
                            className="hidden"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {SAMPLE_PHOTO_PRESETS.map((preset) => {
                          const activeUrl =
                            testPhotos[slot.slotId] ?? slot.defaultUrl;
                          const selected = activeUrl === preset.url;
                          return (
                            <button
                              key={preset.url}
                              type="button"
                              onClick={() =>
                                setTestPhotos((prev) => ({
                                  ...prev,
                                  [slot.slotId]: preset.url,
                                }))
                              }
                              className={cn(
                                "border px-2.5 py-1 font-mono text-[10px] uppercase transition-colors",
                                selected
                                  ? "border-[#E6FF2A] bg-[#E6FF2A] font-bold text-[#07080A]"
                                  : "border-white/[0.1] bg-[#0F1115] text-[#8A909E] hover:text-white"
                              )}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}

                <button
                  type="button"
                  onClick={() => setRightTab("preview")}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 bg-[#E6FF2A] font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#07080A] hover:bg-[#D4F018]"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Lihat Perubahan di Preview 60fps</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* MODAL PUBLISH KE KATALOG STORE */}
      {storeModalOpen && activeModule && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handlePromoteToStore}
            className="w-full max-w-md border border-[#E6FF2A]/40 bg-[#0F1115] text-[#F4F5F7]"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#07080A] px-5 py-4">
              <div className="flex items-center gap-2 text-[#E6FF2A]">
                <ShoppingBag className="h-4 w-4" />
                <span className="font-mono text-xs font-bold uppercase tracking-[0.12em]">
                  PUBLISH KE KATALOG STORE
                </span>
              </div>
              <button
                type="button"
                onClick={() => setStoreModalOpen(false)}
                className="text-[#8A909E] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5 p-5 text-xs">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
                  Judul Produk Store
                </label>
                <input
                  type="text"
                  required
                  value={storeTitle}
                  onChange={(e) => setStoreTitle(e.target.value)}
                  className="mt-1 h-9 w-full border border-white/[0.1] bg-[#161921] px-3 text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
                  Deskripsi Produk
                </label>
                <textarea
                  rows={2}
                  value={storeDesc}
                  onChange={(e) => setStoreDesc(e.target.value)}
                  className="mt-1 w-full border border-white/[0.1] bg-[#161921] p-2.5 text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
                    Kategori
                  </label>
                  <select
                    value={storeCategory}
                    onChange={(e) =>
                      setStoreCategory(e.target.value as TemplateCategory)
                    }
                    className="font-mono mt-1 h-9 w-full border border-white/[0.1] bg-[#161921] px-2.5 text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  >
                    <option value="SHOWCASE">SHOWCASE</option>
                    <option value="LYRICS">LYRICS</option>
                    <option value="VELOCITY">VELOCITY</option>
                    <option value="MINIMALIST">MINIMALIST</option>
                    <option value="PROMO">PROMO</option>
                  </select>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
                    Harga Jual (IDR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    required
                    value={storePrice}
                    onChange={(e) => setStorePrice(e.target.value)}
                    className="font-mono-tabular mt-1 h-9 w-full border border-white/[0.1] bg-[#161921] px-3 text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 items-end gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
                    Harga Coret (Opsional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={storeOriginalPrice}
                    onChange={(e) => setStoreOriginalPrice(e.target.value)}
                    className="font-mono-tabular mt-1 h-9 w-full border border-white/[0.1] bg-[#161921] px-3 text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  />
                </div>

                <label className="inline-flex h-9 cursor-pointer items-center gap-2 border border-white/[0.1] bg-[#07080A] px-3 font-mono text-[10px] uppercase">
                  <input
                    type="checkbox"
                    checked={storeFeatured}
                    onChange={(e) => setStoreFeatured(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#E6FF2A]"
                  />
                  <span>Badge Featured</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStoreModalOpen(false)}
                  className="h-9 border border-white/[0.12] px-4 font-mono text-[11px] uppercase text-[#8A909E] hover:text-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={promotingStore}
                  className="inline-flex h-9 items-center gap-2 bg-[#E6FF2A] px-4 font-mono text-[11px] font-bold uppercase text-[#07080A] hover:bg-[#D4F018] disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>
                    {promotingStore ? "PUBLISHING..." : "PUBLISH SEKARANG"}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
