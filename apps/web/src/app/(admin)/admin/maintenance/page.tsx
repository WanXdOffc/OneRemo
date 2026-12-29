"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileWarning,
  FolderX,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  api,
  type MaintenanceCleanupResponse,
  type StorageAuditResponse,
} from "@/lib/api";
import { cn } from "@/lib/utils";

export default function AdminMaintenancePage() {
  const [audit, setAudit] = useState<StorageAuditResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [cleaning, setCleaning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<MaintenanceCleanupResponse | null>(null);

  const [cleanTempScrape, setCleanTempScrape] = useState(true);
  const [cleanExpiredRenders, setCleanExpiredRenders] = useState(true);
  const [cleanOrphanFiles, setCleanOrphanFiles] = useState(false);
  const [cleanOldFailedJobs, setCleanOldFailedJobs] = useState(true);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.admin.storageAudit();
      setAudit(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menjalankan audit storage & database."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

  const anySelected =
    cleanTempScrape ||
    cleanExpiredRenders ||
    cleanOrphanFiles ||
    cleanOldFailedJobs;

  const handleRunCleanup = async () => {
    if (!anySelected) return;
    setCleaning(true);
    setError(null);
    setReport(null);
    try {
      const res = await api.admin.runCleanup({
        clean_temp_scrape: cleanTempScrape,
        clean_expired_renders: cleanExpiredRenders,
        clean_orphan_files: cleanOrphanFiles,
        clean_old_failed_jobs: cleanOldFailedJobs,
      });
      setReport(res);
      await loadAudit();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menjalankan pembersihan storage & database."
      );
    } finally {
      setCleaning(false);
    }
  };

  const oldFailedTotal =
    (audit?.old_failed_ai_jobs_count ?? 0) +
    (audit?.old_failed_render_jobs_count ?? 0);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#E6FF2A]">
            SYSTEM_HYGIENE // STORAGE &amp; DATABASE CLEANER
          </p>
          <h1 className="font-brutal mt-2 text-2xl font-extrabold uppercase tracking-[-0.03em] text-[#F4F5F7] sm:text-3xl">
            DB &amp; Storage Hygiene Cleaner
          </h1>
          <p className="mt-1 text-xs text-[#8A909E]">
            Audit live direktori{" "}
            <code className="font-mono text-[#D7DAE2]">local_storage/</code>{" "}
            dan tabel job gagal untuk membebaskan kapasitas disk secara aman.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAudit()}
          disabled={loading || cleaning}
          className="inline-flex h-9 items-center gap-2 border border-white/[0.12] bg-[#0F1115] px-3.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#F4F5F7] transition-colors hover:border-[#E6FF2A] hover:text-[#E6FF2A] disabled:opacity-50"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          <span>Audit Ulang</span>
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2.5 border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Cleanup Report Panel */}
      {report && (
        <div className="border border-[#E6FF2A] bg-[#E6FF2A]/10 p-5">
          <div className="flex items-center gap-2 text-[#E6FF2A]">
            <CheckCircle2 className="h-4 w-4" />
            <span className="font-mono text-xs font-bold uppercase tracking-[0.14em]">
              PEMBERSIHAN SELESAI — TERCATAT DI AUDIT LOG
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="border border-white/[0.1] bg-[#07080A] p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                FILE DIHAPUS
              </p>
              <p className="font-mono-tabular mt-1 text-2xl font-bold text-[#F4F5F7]">
                {report.deleted_files_count}
              </p>
            </div>
            <div className="border border-white/[0.1] bg-[#07080A] p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                RUANG DISK DIBEBASKAN
              </p>
              <p className="font-mono-tabular mt-1 text-2xl font-bold text-[#E6FF2A]">
                {report.freed_mb.toFixed(2)} MB
              </p>
            </div>
            <div className="border border-white/[0.1] bg-[#07080A] p-3.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                BARIS DB DIBERSIHKAN
              </p>
              <p className="font-mono-tabular mt-1 text-2xl font-bold text-[#F4F5F7]">
                {report.deleted_db_rows}
              </p>
            </div>
          </div>

          {report.details && Object.keys(report.details).length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(report.details).map(([k, v]) => (
                <span
                  key={k}
                  className="border border-white/[0.1] bg-[#07080A] px-2.5 py-1 font-mono text-[10px] text-[#D7DAE2]"
                >
                  {k}: <strong className="text-[#E6FF2A]">{v}</strong>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Reclaimable Summary Banner */}
      <div className="flex flex-col justify-between gap-4 border border-white/[0.08] bg-[#0F1115] p-5 sm:flex-row sm:items-center">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8A909E]">
            TOTAL ESTIMASI RUANG DAPAT DIBEBASKAN
          </p>
          <p className="font-mono-tabular mt-1 text-3xl font-bold text-[#E6FF2A]">
            {loading || !audit
              ? "..."
              : `${audit.total_reclaimable_mb.toFixed(2)} MB`}
          </p>
        </div>

        {audit && (
          <div className="flex flex-wrap gap-3 font-mono text-[10px] text-[#8A909E]">
            <span className="border border-white/[0.1] bg-[#07080A] px-3 py-1.5">
              MP4 RETENTION:{" "}
              <strong className="text-[#F4F5F7]">
                {audit.retention_policy.render_mp4_hours} JAM
              </strong>
            </span>
            <span className="border border-white/[0.1] bg-[#07080A] px-3 py-1.5">
              FAILED JOBS RETENTION:{" "}
              <strong className="text-[#F4F5F7]">
                {audit.retention_policy.failed_jobs_days} HARI
              </strong>
            </span>
          </div>
        )}
      </div>

      {/* 4 Audit Cards with Interactive Selection */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Card 1: temp_scrape */}
        <label
          className={cn(
            "flex cursor-pointer flex-col justify-between border bg-[#0F1115] p-5 transition-colors",
            cleanTempScrape
              ? "border-[#E6FF2A]"
              : "border-white/[0.08] hover:border-white/20"
          )}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <FolderX className="h-4 w-4 text-[#E6FF2A]" />
                <span className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#F4F5F7]">
                  temp_scrape/
                </span>
              </div>
              <input
                type="checkbox"
                checked={cleanTempScrape}
                onChange={(e) => setCleanTempScrape(e.target.checked)}
                className="h-4 w-4 accent-[#E6FF2A]"
              />
            </div>

            <p className="mt-2 text-xs text-[#8A909E]">
              Sisa file unduhan sementara TikTok / yt-dlp yang tidak lagi
              dibutuhkan setelah analisis AI selesai.
            </p>

            <div className="mt-4 flex items-baseline gap-4 border-t border-white/[0.06] pt-4">
              <div>
                <p className="font-mono text-[9px] uppercase text-[#5C6270]">
                  FILE
                </p>
                <p className="font-mono-tabular text-xl font-bold text-[#F4F5F7]">
                  {audit?.temp_scrape.count ?? "—"}
                </p>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase text-[#5C6270]">
                  UKURAN
                </p>
                <p className="font-mono-tabular text-xl font-bold text-[#E6FF2A]">
                  {audit ? `${audit.temp_scrape.size_mb.toFixed(2)} MB` : "—"}
                </p>
              </div>
            </div>
          </div>

          {audit && audit.temp_scrape.sample_paths.length > 0 && (
            <div className="mt-4 border-t border-white/[0.06] pt-3 font-mono text-[10px] text-[#5C6270]">
              {audit.temp_scrape.sample_paths.slice(0, 2).map((p) => (
                <p key={p} className="truncate">
                  {p}
                </p>
              ))}
            </div>
          )}
        </label>

        {/* Card 2: Expired MP4 renders */}
        <label
          className={cn(
            "flex cursor-pointer flex-col justify-between border bg-[#0F1115] p-5 transition-colors",
            cleanExpiredRenders
              ? "border-[#E6FF2A]"
              : "border-white/[0.08] hover:border-white/20"
          )}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-[#E6FF2A]" />
                <span className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#F4F5F7]">
                  Render MP4 Kadaluwarsa
                </span>
              </div>
              <input
                type="checkbox"
                checked={cleanExpiredRenders}
                onChange={(e) => setCleanExpiredRenders(e.target.checked)}
                className="h-4 w-4 accent-[#E6FF2A]"
              />
            </div>

            <p className="mt-2 text-xs text-[#8A909E]">
              Hasil render MP4 yang sudah melewati batas retensi (
              {audit?.retention_policy.render_mp4_hours ?? 48} jam).
            </p>

            <div className="mt-4 flex items-baseline gap-4 border-t border-white/[0.06] pt-4">
              <div>
                <p className="font-mono text-[9px] uppercase text-[#5C6270]">
                  FILE
                </p>
                <p className="font-mono-tabular text-xl font-bold text-[#F4F5F7]">
                  {audit?.expired_renders.count ?? "—"}
                </p>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase text-[#5C6270]">
                  UKURAN
                </p>
                <p className="font-mono-tabular text-xl font-bold text-[#E6FF2A]">
                  {audit
                    ? `${audit.expired_renders.size_mb.toFixed(2)} MB`
                    : "—"}
                </p>
              </div>
            </div>
          </div>

          {audit && audit.expired_renders.sample_paths.length > 0 && (
            <div className="mt-4 border-t border-white/[0.06] pt-3 font-mono text-[10px] text-[#5C6270]">
              {audit.expired_renders.sample_paths.slice(0, 2).map((p) => (
                <p key={p} className="truncate">
                  {p}
                </p>
              ))}
            </div>
          )}
        </label>

        {/* Card 3: Orphan files */}
        <label
          className={cn(
            "flex cursor-pointer flex-col justify-between border bg-[#0F1115] p-5 transition-colors",
            cleanOrphanFiles
              ? "border-[#E6FF2A]"
              : "border-white/[0.08] hover:border-white/20"
          )}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileWarning className="h-4 w-4 text-amber-400" />
                <span className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#F4F5F7]">
                  File Orphan (Tak Terdaftar DB)
                </span>
              </div>
              <input
                type="checkbox"
                checked={cleanOrphanFiles}
                onChange={(e) => setCleanOrphanFiles(e.target.checked)}
                className="h-4 w-4 accent-[#E6FF2A]"
              />
            </div>

            <p className="mt-2 text-xs text-[#8A909E]">
              File fisik di disk yang tidak direferensikan oleh tabel{" "}
              <code className="font-mono text-[#D7DAE2]">user_assets</code>,{" "}
              <code className="font-mono text-[#D7DAE2]">projects</code>,{" "}
              <code className="font-mono text-[#D7DAE2]">templates</code>, atau{" "}
              <code className="font-mono text-[#D7DAE2]">render_jobs</code>.
            </p>

            <div className="mt-4 flex items-baseline gap-4 border-t border-white/[0.06] pt-4">
              <div>
                <p className="font-mono text-[9px] uppercase text-[#5C6270]">
                  FILE
                </p>
                <p className="font-mono-tabular text-xl font-bold text-[#F4F5F7]">
                  {audit?.orphan_files.count ?? "—"}
                </p>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase text-[#5C6270]">
                  UKURAN
                </p>
                <p className="font-mono-tabular text-xl font-bold text-[#E6FF2A]">
                  {audit ? `${audit.orphan_files.size_mb.toFixed(2)} MB` : "—"}
                </p>
              </div>
            </div>
          </div>

          {audit && audit.orphan_files.sample_paths.length > 0 && (
            <div className="mt-4 border-t border-white/[0.06] pt-3 font-mono text-[10px] text-[#5C6270]">
              {audit.orphan_files.sample_paths.slice(0, 2).map((p) => (
                <p key={p} className="truncate">
                  {p}
                </p>
              ))}
            </div>
          )}
        </label>

        {/* Card 4: Old Failed / Cancelled Jobs */}
        <label
          className={cn(
            "flex cursor-pointer flex-col justify-between border bg-[#0F1115] p-5 transition-colors",
            cleanOldFailedJobs
              ? "border-[#E6FF2A]"
              : "border-white/[0.08] hover:border-white/20"
          )}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-[#E6FF2A]" />
                <span className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#F4F5F7]">
                  Log Job Gagal / Batal Lama
                </span>
              </div>
              <input
                type="checkbox"
                checked={cleanOldFailedJobs}
                onChange={(e) => setCleanOldFailedJobs(e.target.checked)}
                className="h-4 w-4 accent-[#E6FF2A]"
              />
            </div>

            <p className="mt-2 text-xs text-[#8A909E]">
              Record{" "}
              <code className="font-mono text-[#D7DAE2]">ai_jobs</code> &amp;{" "}
              <code className="font-mono text-[#D7DAE2]">render_jobs</code>{" "}
              berstatus FAILED/CANCELLED lebih tua dari{" "}
              {audit?.retention_policy.failed_jobs_days ?? 14} hari.
            </p>

            <div className="mt-4 flex items-baseline gap-6 border-t border-white/[0.06] pt-4">
              <div>
                <p className="font-mono text-[9px] uppercase text-[#5C6270]">
                  TOTAL BARIS
                </p>
                <p className="font-mono-tabular text-xl font-bold text-[#E6FF2A]">
                  {audit ? oldFailedTotal : "—"}
                </p>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase text-[#5C6270]">
                  AI JOBS
                </p>
                <p className="font-mono-tabular text-base font-semibold text-[#F4F5F7]">
                  {audit?.old_failed_ai_jobs_count ?? "—"}
                </p>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase text-[#5C6270]">
                  RENDER JOBS
                </p>
                <p className="font-mono-tabular text-base font-semibold text-[#F4F5F7]">
                  {audit?.old_failed_render_jobs_count ?? "—"}
                </p>
              </div>
            </div>
          </div>
        </label>
      </div>

      {/* Action Footer */}
      <div className="flex flex-col justify-between gap-4 border border-white/[0.08] bg-[#0F1115] p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-2.5 text-xs text-[#8A909E]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#E6FF2A]" />
          <span>
            <strong className="text-[#F4F5F7]">Proteksi Aset Aktif:</strong>{" "}
            Direktori <code className="font-mono text-[#D7DAE2]">defaults/</code>{" "}
            serta audio &amp; foto milik proyek aktif tidak akan pernah tersentuh
            oleh pembersih ini.
          </span>
        </div>

        <button
          type="button"
          disabled={!anySelected || cleaning || loading}
          onClick={() => void handleRunCleanup()}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 bg-[#E6FF2A] px-6 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#07080A] transition-colors hover:bg-[#D4F018] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {cleaning ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <Trash2 className="h-4 w-4" />
          )}
          <span>
            {cleaning ? "MEMBERSIHKAN..." : "JALANKAN PEMBERSIHAN"}
          </span>
        </button>
      </div>
    </div>
  );
}
