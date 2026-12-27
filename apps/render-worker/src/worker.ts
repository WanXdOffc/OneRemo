import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { MotionTemplateBlueprintSchema } from "@oneremo/remotion/schema";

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

function resolveLocalRendersDir(): string {
  const configured = process.env.LOCAL_STORAGE_DIR || "./local_storage";
  const baseDir = path.isAbsolute(configured)
    ? configured
    : path.resolve(REPO_ROOT, configured);
  const rendersDir = path.join(baseDir, "renders");
  fs.mkdirSync(rendersDir, { recursive: true });
  return rendersDir;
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

export async function getCachedServeUrl(): Promise<string> {
  if (cachedServeUrlPromise) {
    try {
      const existing = await cachedServeUrlPromise;
      if (existing && fs.existsSync(existing)) {
        return existing;
      }
    } catch {
      cachedServeUrlPromise = null;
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

    // 2. Get or create cached Remotion bundle
    const serveUrl = await getCachedServeUrl();
    await reportRenderStatus(render_job_id, {
      status: "RENDERING",
      progress_percent: 8,
    });

    const inputProps = {
      blueprint,
      customProps: custom_props_json,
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

export function startRenderWorker(): Worker<RenderJobPayload> {
  const connection = createRedisConnection();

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
