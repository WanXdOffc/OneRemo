import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import { MotionTemplateBlueprintSchema } from "@oneremo/remotion/schema";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

export interface RenderJobPayload {
  render_job_id: string;
  blueprint_json: unknown;
  custom_props_json?: Record<string, unknown>;
}

const RENDER_QUEUE_NAME = "remotion-render";

function createRedisConnection(): IORedis {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    throw new Error("REDIS_URL is not configured. Check your .env file.");
  }

  return new IORedis(redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    tls: redisUrl.startsWith("rediss://") ? {} : undefined,
  });
}

async function processRenderJob(job: Job<RenderJobPayload>): Promise<void> {
  const { render_job_id, blueprint_json } = job.data;
  const parsed = MotionTemplateBlueprintSchema.parse(blueprint_json);

  console.log(
    `[render-worker] Validated blueprint "${parsed.meta.title}" (${parsed.scenes.length} scenes) for render_job_id=${render_job_id}`
  );
  // Full @remotion/renderer pipeline implemented in Wave 1.
}

export function startRenderWorker(): Worker<RenderJobPayload> {
  const connection = createRedisConnection();
  const worker = new Worker<RenderJobPayload>(
    RENDER_QUEUE_NAME,
    processRenderJob,
    {
      connection,
      concurrency: 1,
    }
  );

  worker.on("ready", () => {
    console.log(`[render-worker] Listening on queue "${RENDER_QUEUE_NAME}"`);
  });

  worker.on("failed", (job, err) => {
    console.error(`[render-worker] Job ${job?.id ?? "unknown"} failed:`, err);
  });

  return worker;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startRenderWorker();
}
