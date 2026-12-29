import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import { bundle } from "@remotion/bundler";
import {
  openBrowser,
  renderMedia,
  renderStill,
  selectComposition,
} from "@remotion/renderer";
import {
  MotionTemplateBlueprintSchema,
  type MotionTemplateBlueprint,
} from "@oneremo/remotion/schema";
import {
  buildForgePreviewBlueprint,
  compileForgeTsx,
  type ForgeCompileRequest,
  type ForgeCompileResponse,
  type ForgePreviewFrame,
} from "./forgeCompiler.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, "../../..");

// Load root monorepo .env
dotenv.config({ path: path.resolve(REPO_ROOT, ".env") });

export const RENDER_QUEUE_NAME = "remotion-render";

export interface RenderJobPayload {
  render_job_id: string;
  blueprint_json: unknown;
  custom_props_json?: Record<string, unknown>;
  max_duration_frames?: number;
}

interface InternalStatusPayload {
  status: "QUEUED" | "RENDERING" | "DONE" | "FAILED";
  progress_percent?: number;
  output_mp4_url?: string;
  error_message?: string;
}

const API_BASE_URL = (process.env.API_URL || "http://127.0.0.1:8000").replace(
  /\/+$/,
  ""
);
const INTERNAL_API_SECRET =
  process.env.INTERNAL_API_SECRET || "dev-internal-secret";
const PUBLIC_STORAGE_BASE_URL = (
  process.env.PUBLIC_STORAGE_BASE_URL || "http://localhost:8000/storage"
).replace(/\/+$/, "");
const RENDER_STILL_PORT = Number(process.env.RENDER_STILL_PORT || 8010);

function resolveLocalStorageBaseDir(): string {
  const configured = process.env.LOCAL_STORAGE_DIR || "./local_storage";
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(REPO_ROOT, configured);
}

function resolveLocalRendersDir(): string {
  const rendersDir = path.join(resolveLocalStorageBaseDir(), "renders");
  fs.mkdirSync(rendersDir, { recursive: true });
  return rendersDir;
}

function resolveTempScrapeJobDir(jobId: string): string {
  const safeId = jobId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80) || "critic";
  const dir = path.join(resolveLocalStorageBaseDir(), "temp_scrape", safeId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function normalizeRedisUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.hostname.endsWith(".upstash.io") &&
      parsed.protocol === "redis:"
    ) {
      return `rediss://${trimmed.slice("redis://".length)}`;
    }
  } catch {
    // Keep original URL if parsing fails
  }
  return trimmed;
}

export function createRedisConnection(): IORedis {
  const rawUrl = process.env.REDIS_URL;
  if (!rawUrl) {
    throw new Error("REDIS_URL is not configured. Check your root .env file.");
  }

  const redisUrl = normalizeRedisUrl(rawUrl);
  const isTls = redisUrl.startsWith("rediss://");

  return new IORedis(redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    tls: isTls ? { rejectUnauthorized: false } : undefined,
  });
}

// =============================================================================
// Cached Remotion Bundle (bundled once per worker process for fast renders)
// =============================================================================

let cachedServeUrlPromise: Promise<string> | null = null;
let bundleReady = false;

export async function getCachedServeUrl(): Promise<string> {
  if (cachedServeUrlPromise) {
    try {
      const existing = await cachedServeUrlPromise;
      if (existing && fs.existsSync(existing)) {
        bundleReady = true;
        return existing;
      }
    } catch {
      cachedServeUrlPromise = null;
      bundleReady = false;
    }
  }

  const entryPoint = path.resolve(
    REPO_ROOT,
    "packages/remotion/src/entry.ts"
  );
  const publicDir = path.resolve(REPO_ROOT, "packages/remotion/public");

  console.log(`[render-worker] Bundling Remotion entry: ${entryPoint}`);
  const startedAt = Date.now();

  cachedServeUrlPromise = bundle({
    entryPoint,
    publicDir,
    onProgress: (pct) => {
      if (pct % 25 === 0 || pct === 100) {
        console.log(`[render-worker] Remotion bundle progress: ${pct}%`);
      }
    },
  }).then((serveUrl) => {
    bundleReady = true;
    const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
    console.log(
      `[render-worker] Remotion bundle cached in ${elapsedSec}s -> ${serveUrl}`
    );
    return serveUrl;
  });

  try {
    return await cachedServeUrlPromise;
  } catch (err) {
    cachedServeUrlPromise = null;
    throw err;
  }
}

// =============================================================================
// Internal Callback to FastAPI (`PATCH /internal/renders/{id}/status`)
// =============================================================================

async function reportRenderStatus(
  renderJobId: string,
  payload: InternalStatusPayload
): Promise<void> {
  const url = `${API_BASE_URL}/internal/renders/${encodeURIComponent(
    renderJobId
  )}/status`;

  const response = await fetch(url, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "X-Internal-Secret": INTERNAL_API_SECRET,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const bodyText = await response.text().catch(() => "");
    console.warn(
      `[render-worker] Failed to report status (${payload.status}) for ${renderJobId}: HTTP ${response.status} ${bodyText}`
    );
  }
}

// =============================================================================
// Job Processor (`remotion-render` queue)
// =============================================================================

function stripNullFields(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripNullFields);
  }
  if (value !== null && typeof value === "object") {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== null && v !== undefined) {
        cleaned[k] = stripNullFields(v);
      }
    }
    return cleaned;
  }
  return value;
}

async function fetchCustomModulesRuntimeBundle(
  blueprint: MotionTemplateBlueprint
): Promise<Record<string, string>> {
  const needsBundle = blueprint.scenes.some(
    (s) => s.module === "CUSTOM_FORGED_MODULE" && !s.props.compiledJs
  );
  if (!needsBundle) return {};

  try {
    const res = await fetch(`${API_BASE_URL}/api/custom-modules/runtime-bundle`, {
      headers: {
        "X-Internal-Secret": INTERNAL_API_SECRET,
      },
    });
    if (!res.ok) {
      console.warn(
        `[render-worker] Failed to fetch custom-modules runtime bundle: HTTP ${res.status}`
      );
      return {};
    }
    const payload = (await res.json()) as { modules?: Record<string, string> };
    return payload?.modules ?? {};
  } catch (err) {
    console.warn(
      "[render-worker] Error fetching custom-modules runtime bundle:",
      err
    );
    return {};
  }
}

export async function processRenderJob(
  job: Job<RenderJobPayload>
): Promise<{ outputPath: string; outputUrl: string }> {
  const {
    render_job_id,
    blueprint_json,
    custom_props_json = {},
    max_duration_frames,
  } = job.data;

  const rendersDir = resolveLocalRendersDir();
  const outputFilename = `${render_job_id}.mp4`;
  const outputPath = path.join(rendersDir, outputFilename);
  const outputUrl = `${PUBLIC_STORAGE_BASE_URL}/renders/${outputFilename}`;

  console.log(
    `[render-worker] Starting job=${render_job_id} (max_duration_frames=${
      max_duration_frames ?? "full"
    })`
  );

  try {
    // 1. Validate blueprint & mark job as RENDERING
    const blueprint = MotionTemplateBlueprintSchema.parse(
      stripNullFields(blueprint_json)
    );
    await reportRenderStatus(render_job_id, {
      status: "RENDERING",
      progress_percent: 2,
    });

    // 2. Get or create cached Remotion bundle + dynamic forged custom modules
    const [serveUrl, customModulesJs] = await Promise.all([
      getCachedServeUrl(),
      fetchCustomModulesRuntimeBundle(blueprint),
    ]);
    await reportRenderStatus(render_job_id, {
      status: "RENDERING",
      progress_percent: 8,
    });

    const inputProps = {
      blueprint,
      customProps: custom_props_json,
      customModulesJs,
    };

    // 3. Resolve composition metadata (width, height, fps, durationInFrames)
    const composition = await selectComposition({
      serveUrl,
      id: "MasterComposition",
      inputProps,
    });

    const frameRange: [number, number] | undefined =
      typeof max_duration_frames === "number" && max_duration_frames > 0
        ? [
            0,
            Math.max(
              0,
              Math.min(composition.durationInFrames - 1, max_duration_frames - 1)
            ),
          ]
        : undefined;

    const totalFrames = frameRange
      ? frameRange[1] - frameRange[0] + 1
      : composition.durationInFrames;

    console.log(
      `[render-worker] Rendering "${blueprint.meta.title}" ${composition.width}x${composition.height} @ ${composition.fps}fps (${totalFrames} frames) -> ${outputPath}`
    );

    // 4. Render H.264 MP4 60fps with throttled progress updates to FastAPI
    let lastReportedPercent = 8;
    let lastReportTime = Date.now();
    let inFlightProgress: Promise<void> = Promise.resolve();

    const renderConcurrency = Math.max(
      2,
      Math.min(4, Math.floor(os.cpus().length / 2) || 2)
    );

    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      audioCodec: "aac",
      pixelFormat: "yuv420p",
      crf: 18,
      outputLocation: outputPath,
      inputProps,
      frameRange,
      concurrency: renderConcurrency,
      onProgress: ({ progress }) => {
        // Map 0..1 renderMedia progress into 10..98%
        const mappedPercent = Math.min(
          98,
          Math.max(10, Math.round(10 + progress * 88))
        );
        const now = Date.now();
        if (
          mappedPercent >= lastReportedPercent + 4 ||
          (mappedPercent > lastReportedPercent && now - lastReportTime >= 1500)
        ) {
          lastReportedPercent = mappedPercent;
          lastReportTime = now;
          void job.updateProgress(mappedPercent).catch(() => undefined);
          inFlightProgress = inFlightProgress.then(() =>
            reportRenderStatus(render_job_id, {
              status: "RENDERING",
              progress_percent: mappedPercent,
            })
          );
        }
      },
    });

    await inFlightProgress;

    if (!fs.existsSync(outputPath)) {
      throw new Error("File MP4 output tidak ditemukan setelah renderMedia selesai.");
    }

    const fileStats = fs.statSync(outputPath);
    console.log(
      `[render-worker] DONE job=${render_job_id} (${(
        fileStats.size /
        (1024 * 1024)
      ).toFixed(2)} MB) -> ${outputUrl}`
    );

    await job.updateProgress(100).catch(() => undefined);
    await reportRenderStatus(render_job_id, {
      status: "DONE",
      progress_percent: 100,
      output_mp4_url: outputUrl,
    });

    return { outputPath, outputUrl };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown render worker error";
    console.error(`[render-worker] FAILED job=${render_job_id}:`, err);

    if (fs.existsSync(outputPath)) {
      try {
        fs.unlinkSync(outputPath);
      } catch {
        // Ignore cleanup failure
      }
    }

    await reportRenderStatus(render_job_id, {
      status: "FAILED",
      error_message: message.slice(0, 1000),
    }).catch((cbErr) => {
      console.error(
        `[render-worker] Failed to send FAILED callback for ${render_job_id}:`,
        cbErr
      );
    });

    throw err;
  }
}

// =============================================================================
// Fast Still Renderer for Pass 3 Visual Critic (`POST /internal/render-stills`)
// Uses the already-cached Remotion webpack bundle + single shared browser instance
// =============================================================================

export interface RenderStillsRequest {
  jobId: string;
  blueprint: unknown;
  customProps?: Record<string, unknown>;
  frames: number[];
}

export interface RenderedStillEntry {
  frame: number;
  path: string;
  sizeBytes: number;
}

let cachedBrowserPromise: Promise<Awaited<ReturnType<typeof openBrowser>>> | null = null;

async function getCachedCriticBrowser(): Promise<Awaited<ReturnType<typeof openBrowser>>> {
  if (!cachedBrowserPromise) {
    cachedBrowserPromise = openBrowser("chrome").catch((err) => {
      cachedBrowserPromise = null;
      throw err;
    });
  }
  return cachedBrowserPromise;
}

export async function renderFastCriticStills(
  req: RenderStillsRequest
): Promise<{ jobId: string; frames: RenderedStillEntry[]; tookMs: number }> {
  const startedAt = Date.now();
  const blueprint = MotionTemplateBlueprintSchema.parse(
    stripNullFields(req.blueprint)
  );
  const customProps = req.customProps ?? {};
  const maxFrame = Math.max(0, blueprint.meta.durationInFrames - 1);

  // Deduplicate & clamp to max 4 representative frames
  const targetFrames: number[] = [];
  for (const rawFrame of req.frames ?? []) {
    const clamped = Math.max(0, Math.min(maxFrame, Math.round(Number(rawFrame) || 0)));
    if (!targetFrames.includes(clamped)) {
      targetFrames.push(clamped);
    }
    if (targetFrames.length >= 4) break;
  }
  if (targetFrames.length === 0) {
    targetFrames.push(Math.floor(maxFrame / 2));
  }

  const [serveUrl, customModulesJs] = await Promise.all([
    getCachedServeUrl(),
    fetchCustomModulesRuntimeBundle(blueprint),
  ]);
  const inputProps = { blueprint, customProps, customModulesJs };
  const outDir = resolveTempScrapeJobDir(req.jobId);

  const browser = await getCachedCriticBrowser();
  const composition = await selectComposition({
    serveUrl,
    id: "MasterComposition",
    inputProps,
    puppeteerInstance: browser,
  });

  const results: RenderedStillEntry[] = [];
  for (let i = 0; i < targetFrames.length; i++) {
    const frame = targetFrames[i];
    const outPath = path.join(
      outDir,
      `our_frame_${String(i).padStart(2, "0")}.jpg`
    );
    await renderStill({
      composition,
      serveUrl,
      frame,
      output: outPath,
      inputProps,
      scale: 0.5,
      imageFormat: "jpeg",
      jpegQuality: 85,
      puppeteerInstance: browser,
    });
    const stats = fs.statSync(outPath);
    results.push({ frame, path: outPath, sizeBytes: stats.size });
  }

  const tookMs = Date.now() - startedAt;
  console.log(
    `[render-worker] Fast critic stills job=${req.jobId}: ${results.length} frames @ scale=0.5 jpeg85 in ${(
      tookMs / 1000
    ).toFixed(2)}s`
  );
  return { jobId: req.jobId, frames: results, tookMs };
}

export async function compileAndVerifyForgeModule(
  req: ForgeCompileRequest
): Promise<ForgeCompileResponse> {
  const compiled = await compileForgeTsx(req.sourceTsx || "");
  if (!compiled.ok) {
    return {
      ...compiled,
      previewFrames: [],
    };
  }

  const shouldRenderPreviews = req.renderPreviews !== false;
  if (!shouldRenderPreviews) {
    return {
      ...compiled,
      previewFrames: [],
    };
  }

  const previewFrames: ForgePreviewFrame[] = [];
  const runtimeErrors: string[] = [];

  try {
    const slug = (req.slug || "forge-preview").slice(0, 80);
    const blueprint = buildForgePreviewBlueprint({
      slug,
      compiledJs: compiled.compiledJs,
      propsSchema: req.propsSchema,
      sampleProps: req.sampleProps,
      width: req.width,
      height: req.height,
      fps: req.fps,
      durationInFrames: req.durationInFrames,
    });

    const sampleCustomProps =
      req.sampleProps && typeof req.sampleProps === "object"
        ? {
            photos: (req.sampleProps.photos as Record<string, string>) ?? {},
            texts: (req.sampleProps.texts as Record<string, string>) ?? {},
            assets: (req.sampleProps.assets as Record<string, string>) ?? {},
          }
        : {};

    const serveUrl = await getCachedServeUrl();
    const browser = await getCachedCriticBrowser();
    const inputProps = {
      blueprint,
      customProps: sampleCustomProps,
      customModulesJs: { [slug]: compiled.compiledJs },
    };

    const composition = await selectComposition({
      serveUrl,
      id: "MasterComposition",
      inputProps,
      puppeteerInstance: browser,
    });

    const maxFrame = Math.max(1, composition.durationInFrames - 1);
    const framesToRender = [
      Math.max(0, Math.min(maxFrame, Math.floor(composition.durationInFrames * 0.25))),
      Math.max(0, Math.min(maxFrame, Math.floor(composition.durationInFrames * 0.65))),
    ];

    const tmpDir = resolveTempScrapeJobDir(`forge_${Date.now()}`);
    for (let i = 0; i < framesToRender.length; i++) {
      const frame = framesToRender[i];
      const outPath = path.join(tmpDir, `forge_frame_${i}.png`);
      await renderStill({
        composition,
        serveUrl,
        frame,
        output: outPath,
        inputProps,
        scale: 0.5,
        imageFormat: "png",
        puppeteerInstance: browser,
      });
      const buf = fs.readFileSync(outPath);
      previewFrames.push({
        frame,
        dataUrl: `data:image/png;base64,${buf.toString("base64")}`,
        sizeBytes: buf.length,
      });
      try {
        fs.unlinkSync(outPath);
      } catch {
        // ignore cleanup
      }
    }
    try {
      fs.rmdirSync(tmpDir);
    } catch {
      // ignore cleanup
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    runtimeErrors.push(`PREVIEW_RUNTIME: ${msg.slice(0, 600)}`);
  }

  if (runtimeErrors.length > 0) {
    return {
      ok: false,
      compiledJs: compiled.compiledJs,
      errors: runtimeErrors,
      warnings: compiled.warnings,
      imports: compiled.imports,
      compileMs: compiled.compileMs,
      previewFrames,
    };
  }

  return {
    ...compiled,
    previewFrames,
  };
}

function readJsonBody(
  req: http.IncomingMessage,
  maxBytes = 10 * 1024 * 1024
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf-8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

export function startStillCriticServer(
  port = RENDER_STILL_PORT
): http.Server {
  const server = http.createServer(async (req, res) => {
    const urlPath = (req.url || "").split("?")[0];

    if (req.method === "GET" && urlPath === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          status: "ok",
          bundleCached: cachedServeUrlPromise !== null,
          bundleReady,
        })
      );
      return;
    }

    if (req.method === "POST" && urlPath === "/internal/render-stills") {
      const secret = req.headers["x-internal-secret"];
      if (secret !== INTERNAL_API_SECRET) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Invalid X-Internal-Secret" }));
        return;
      }

      try {
        const body = (await readJsonBody(req)) as RenderStillsRequest;
        if (!body || !body.jobId || !body.blueprint) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({ error: "Missing jobId or blueprint in payload" })
          );
          return;
        }
        const result = await renderFastCriticStills(body);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(result));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error("[render-worker] /internal/render-stills error:", msg);
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: msg.slice(0, 800) }));
      }
      return;
    }

    if (req.method === "POST" && urlPath === "/internal/forge/compile") {
      const secret = req.headers["x-internal-secret"];
      if (secret !== INTERNAL_API_SECRET) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Invalid X-Internal-Secret" }));
        return;
      }

      try {
        const body = (await readJsonBody(req)) as ForgeCompileRequest;
        if (!body || typeof body.sourceTsx !== "string") {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({ ok: false, errors: ["Missing sourceTsx in payload"] })
          );
          return;
        }
        const result = await compileAndVerifyForgeModule(body);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(result));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error("[render-worker] /internal/forge/compile error:", msg);
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            ok: false,
            compiledJs: "",
            errors: [msg.slice(0, 800)],
            warnings: [],
            imports: [],
            compileMs: 0,
            previewFrames: [],
          })
        );
      }
      return;
    }

    if (req.method === "POST" && urlPath === "/internal/forge/scan") {
      const secret = req.headers["x-internal-secret"];
      if (secret !== INTERNAL_API_SECRET) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Invalid X-Internal-Secret" }));
        return;
      }

      try {
        const body = (await readJsonBody(req)) as ForgeCompileRequest;
        if (!body || typeof body.sourceTsx !== "string") {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({ ok: false, errors: ["Missing sourceTsx in payload"] })
          );
          return;
        }
        const result = await compileForgeTsx(body.sourceTsx);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ...result, previewFrames: [] }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            ok: false,
            compiledJs: "",
            errors: [msg.slice(0, 800)],
            warnings: [],
            imports: [],
            compileMs: 0,
            previewFrames: [],
          })
        );
      }
      return;
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Not found" }));
  });

  server.listen(port, "127.0.0.1", () => {
    console.log(
      `[render-worker] Fast Still Critic HTTP server listening on http://127.0.0.1:${port}/internal/render-stills`
    );
  });

  return server;
}

export function startRenderWorker(): Worker<RenderJobPayload> {
  const connection = createRedisConnection();
  const stillServer = startStillCriticServer(RENDER_STILL_PORT);

  // Warm the Remotion webpack bundle in the background on startup
  void getCachedServeUrl().catch((err) => {
    console.error("[render-worker] Startup bundle warmup failed:", err);
  });

  const worker = new Worker<RenderJobPayload>(
    RENDER_QUEUE_NAME,
    processRenderJob,
    {
      connection,
      concurrency: 1,
      lockDuration: 120_000,
    }
  );

  worker.on("ready", () => {
    console.log(
      `[render-worker] Listening on BullMQ queue "${RENDER_QUEUE_NAME}" (API=${API_BASE_URL})`
    );
  });

  worker.on("completed", (job) => {
    console.log(`[render-worker] BullMQ job ${job.id} completed.`);
  });

  worker.on("failed", (job, err) => {
    console.error(
      `[render-worker] BullMQ job ${job?.id ?? "unknown"} failed:`,
      err.message
    );
  });

  worker.on("error", (err) => {
    console.error("[render-worker] Worker error:", err);
  });

  const shutdown = async () => {
    console.log("[render-worker] Shutting down gracefully...");
    stillServer.close();
    if (cachedBrowserPromise) {
      const b = await cachedBrowserPromise.catch(() => null);
      if (b) await b.close({ silent: true }).catch(() => undefined);
    }
    await worker.close();
    await connection.quit().catch(() => undefined);
    process.exit(0);
  };

  process.once("SIGINT", () => void shutdown());
  process.once("SIGTERM", () => void shutdown());

  return worker;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  startRenderWorker();
}
