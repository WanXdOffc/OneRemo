import path from "node:path";
import { fileURLToPath } from "node:url";
import { startRenderWorker } from "./worker.js";

export * from "./worker.js";

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  startRenderWorker();
}
