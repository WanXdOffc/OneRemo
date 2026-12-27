import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

function loadRootPublicEnv(): Record<string, string> {
  const result: Record<string, string> = {};
  const rootEnvPath = path.resolve(process.cwd(), "../../.env");
  let appEnv = process.env.APP_ENV;

  if (fs.existsSync(rootEnvPath)) {
    const raw = fs.readFileSync(rootEnvPath, "utf-8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key === "APP_ENV" && !appEnv) {
        appEnv = val;
      }
      if (key.startsWith("NEXT_PUBLIC_") && process.env[key] === undefined) {
        result[key] = val;
      }
    }
  }

  if (!result.NEXT_PUBLIC_API_URL && !process.env.NEXT_PUBLIC_API_URL) {
    result.NEXT_PUBLIC_API_URL = "http://localhost:8000";
  }

  if (!result.NEXT_PUBLIC_DEV_MODE && !process.env.NEXT_PUBLIC_DEV_MODE) {
    result.NEXT_PUBLIC_DEV_MODE =
      (appEnv ?? process.env.NODE_ENV) === "development" ? "true" : "false";
  }

  return result;
}

const nextConfig: NextConfig = {
  transpilePackages: ["@oneremo/remotion"],
  images: {
    unoptimized: true,
  },
  env: loadRootPublicEnv(),
};

export default nextConfig;
