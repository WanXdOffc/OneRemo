"use client";

import { useEffect, useMemo, useState } from "react";
import type { MotionTemplateBlueprint } from "@oneremo/remotion/schema";
import { API_BASE_URL } from "@/lib/api";

let cachedRuntimeBundle: Record<string, string> | null = null;
let inflightPromise: Promise<Record<string, string>> | null = null;

export async function fetchCustomModulesRuntimeBundle(
  force = false
): Promise<Record<string, string>> {
  if (!force && cachedRuntimeBundle) {
    return cachedRuntimeBundle;
  }
  if (!force && inflightPromise) {
    return inflightPromise;
  }
  inflightPromise = fetch(`${API_BASE_URL}/api/custom-modules/runtime-bundle`, {
    cache: "no-store",
  })
    .then(async (res) => {
      if (!res.ok) return {};
      const data = (await res.json()) as { modules?: Record<string, string> };
      const map = data?.modules ?? {};
      cachedRuntimeBundle = map;
      return map;
    })
    .catch(() => ({}))
    .finally(() => {
      inflightPromise = null;
    });
  return inflightPromise;
}

export function invalidateCustomModulesRuntimeBundle(): void {
  cachedRuntimeBundle = null;
}

export function useCustomModulesJs(
  blueprint: MotionTemplateBlueprint,
  explicitBundle?: Record<string, string>
): Record<string, string> | undefined {
  const neededSlugs = useMemo(() => {
    const slugs: string[] = [];
    for (const scene of blueprint.scenes) {
      if (scene.module === "CUSTOM_FORGED_MODULE") {
        const slug = scene.props.customModuleSlug;
        const hasInline = Boolean(scene.props.compiledJs?.trim());
        const hasExplicit = Boolean(explicitBundle?.[slug]);
        if (!hasInline && !hasExplicit && !slugs.includes(slug)) {
          slugs.push(slug);
        }
      }
    }
    return slugs;
  }, [blueprint.scenes, explicitBundle]);

  const [fetched, setFetched] = useState<Record<string, string>>(
    () => cachedRuntimeBundle ?? {}
  );

  useEffect(() => {
    if (neededSlugs.length === 0) return;
    let active = true;
    const missingFromCache = neededSlugs.some((slug) => !fetched[slug]);
    void fetchCustomModulesRuntimeBundle(missingFromCache).then((bundle) => {
      if (active) setFetched(bundle);
    });
    return () => {
      active = false;
    };
  }, [neededSlugs, fetched]);

  return useMemo(() => {
    if (!explicitBundle && Object.keys(fetched).length === 0) {
      return undefined;
    }
    return {
      ...fetched,
      ...(explicitBundle ?? {}),
    };
  }, [fetched, explicitBundle]);
}
