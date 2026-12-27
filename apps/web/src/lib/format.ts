import type { StoreFilterCategory, TemplateSummary } from "./api";

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  })
    .format(amount)
    .replace("Rp\u00a0", "Rp ")
    .replace("Rp", "Rp ")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatTimecode(frame: number, fps = 60): string {
  const safeFrame = Math.max(0, Math.floor(frame));
  const safeFps = Math.max(1, Math.round(fps));
  const totalSeconds = Math.floor(safeFrame / safeFps);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const remFrames = safeFrame % safeFps;

  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  const ff = String(remFrames).padStart(2, "0");
  return `${mm}:${ss}:${ff}`;
}

export function formatDurationSeconds(durationInFrames: number, fps = 60): string {
  const sec = durationInFrames / Math.max(1, fps);
  return `${sec.toFixed(1)}s`;
}

export function formatRelativeDate(iso: string): string {
  try {
    const date = new Date(iso);
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return iso;
  }
}

export function isCodeTemplate(tpl: Pick<TemplateSummary, "slug" | "title" | "description">): boolean {
  const haystack = `${tpl.slug} ${tpl.title} ${tpl.description}`.toLowerCase();
  return (
    haystack.includes("code") ||
    haystack.includes("vscode") ||
    haystack.includes("rust") ||
    haystack.includes("terminal")
  );
}

export function matchesStoreFilter(
  tpl: TemplateSummary,
  filter: StoreFilterCategory
): boolean {
  if (filter === "ALL") return true;
  if (filter === "CODE") return isCodeTemplate(tpl);
  return tpl.category === filter;
}

export function getDisplayCategoryLabel(tpl: TemplateSummary): string {
  if (isCodeTemplate(tpl)) return "CODE";
  return tpl.category;
}
