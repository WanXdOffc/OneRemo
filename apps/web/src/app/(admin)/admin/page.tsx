"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import {
  api,
  type AdminOverviewResponse,
  type AuditLogItem,
} from "@/lib/api";
import { formatIdr, formatRelativeDate } from "@/lib/format";

export default function AdminOverviewPage() {
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, auditRes] = await Promise.all([
        api.admin.overview(),
        api.admin.listAuditLogs({ limit: 12 }),
      ]);
      setOverview(ov);
      setLogs(auditRes.items);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat statistik Admin."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E6FF2A]">
            01 // SYSTEM TELEMETRY
          </p>
          <h1 className="font-brutal mt-2 text-3xl font-extrabold uppercase tracking-[-0.04em] text-[#F4F5F7]">
            Command Overview.
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex h-9 items-center gap-2 border border-white/[0.14] bg-[#0F1115] px-3.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#F4F5F7] hover:border-[#E6FF2A] hover:text-[#E6FF2A] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 p-4 font-mono text-xs text-red-200">
          {error}
        </div>
      )}

      {/* KPI Strip — 1px Hairline Monospace Grid */}
      {loading || !overview ? (
        <div className="grid grid-cols-1 gap-px border border-white/[0.08] bg-white/[0.08] sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-32 animate-pulse bg-[#0F1115]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-px border border-white/[0.08] bg-white/[0.08] sm:grid-cols-2 lg:grid-cols-3">
          {/* KPI 1: Users per role */}
          <div className="bg-[#0F1115] p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8A909E]">
                USERS // 3 ROLES
              </span>
              <Link
                href="/admin/users"
                className="font-mono text-[10px] text-[#E6FF2A] hover:underline"
              >
                KELOLA →
              </Link>
            </div>
            <p className="font-mono-tabular mt-2 text-3xl font-bold text-[#F4F5F7]">
              {overview.total_users}
            </p>
            <div className="mt-3 flex flex-wrap gap-3 font-mono text-[10px] text-[#8A909E]">
              <span>
                FREE:{" "}
                <strong className="text-[#F4F5F7]">
                  {overview.users_by_role.FREE}
                </strong>
              </span>
              <span>
                PREM:{" "}
                <strong className="text-[#E6FF2A]">
                  {overview.users_by_role.PREMIUM}
                </strong>
              </span>
              <span>
                ADM:{" "}
                <strong className="text-emerald-400">
                  {overview.users_by_role.ADMIN}
                </strong>
              </span>
              <span>
                BAN:{" "}
                <strong className="text-red-400">
                  {overview.active_banned_users}
                </strong>
              </span>
            </div>
          </div>

          {/* KPI 2: Revenue */}
          <div className="bg-[#0F1115] p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8A909E]">
                PENDAPATAN PAID
              </span>
              <Link
                href="/admin/pricing"
                className="font-mono text-[10px] text-[#E6FF2A] hover:underline"
              >
                HARGA →
              </Link>
            </div>
            <p className="font-mono-tabular mt-2 text-3xl font-bold text-[#E6FF2A]">
              {formatIdr(overview.total_revenue_idr)}
            </p>
            <p className="mt-3 font-mono text-[10px] text-[#8A909E]">
              <strong className="text-[#F4F5F7]">
                {overview.paid_transactions_count}
              </strong>{" "}
              TRANSAKSI LUNAS TERCATAT
            </p>
          </div>

          {/* KPI 3: Store Templates */}
          <div className="bg-[#0F1115] p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8A909E]">
                KATALOG STORE
              </span>
              <Link
                href="/admin/catalog"
                className="font-mono text-[10px] text-[#E6FF2A] hover:underline"
              >
                KATALOG →
              </Link>
            </div>
            <p className="font-mono-tabular mt-2 text-3xl font-bold text-[#F4F5F7]">
              {overview.store_templates_count}
              <span className="ml-2 text-sm font-normal text-[#8A909E]">
                / {overview.total_templates_count} total
              </span>
            </p>
            <p className="mt-3 font-mono text-[10px] text-[#8A909E]">
              TEMPLATE PUBLIK AKTIF DI STORE
            </p>
          </div>

          {/* KPI 4: AI Memory pgvector */}
          <div className="bg-[#0F1115] p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8A909E]">
                PGVECTOR AI MEMORY
              </span>
              <Link
                href="/admin/catalog?tab=recipes"
                className="font-mono text-[10px] text-[#E6FF2A] hover:underline"
              >
                RESEP →
              </Link>
            </div>
            <p className="font-mono-tabular mt-2 text-3xl font-bold text-[#F4F5F7]">
              {overview.verified_recipes_count}
              <span className="ml-2 text-sm font-normal text-[#8A909E]">
                / {overview.recipes_count} verified
              </span>
            </p>
            <p className="mt-3 font-mono text-[10px] text-[#8A909E]">
              RESEP MOTION TERVERIFIKASI AKTIF
            </p>
          </div>

          {/* KPI 5: Disk Storage Usage */}
          <div className="bg-[#0F1115] p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8A909E]">
                LOCAL_STORAGE DISK
              </span>
              <Link
                href="/admin/maintenance"
                className="font-mono text-[10px] text-[#E6FF2A] hover:underline"
              >
                CLEANER →
              </Link>
            </div>
            <p className="font-mono-tabular mt-2 text-3xl font-bold text-[#F4F5F7]">
              {overview.storage_usage_mb.toFixed(2)}
              <span className="ml-1.5 text-sm font-normal text-[#8A909E]">
                MB
              </span>
            </p>
            <p className="mt-3 font-mono text-[10px] text-[#8A909E]">
              UPLOADS + RENDERS + TEMP_SCRAPE
            </p>
          </div>

          {/* KPI 6: 24h AI & Render Jobs */}
          <div className="bg-[#0F1115] p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8A909E]">
                PIPELINE 24 JAM
              </span>
              <Link
                href="/admin/moderation"
                className="font-mono text-[10px] text-[#E6FF2A] hover:underline"
              >
                MEDIA →
              </Link>
            </div>
            <div className="mt-2 flex items-baseline gap-6">
              <div>
                <span className="font-mono-tabular text-3xl font-bold text-[#F4F5F7]">
                  {overview.ai_jobs_24h}
                </span>
                <span className="ml-1.5 font-mono text-[10px] text-[#8A909E]">
                  AI
                </span>
              </div>
              <span className="text-white/15">/</span>
              <div>
                <span className="font-mono-tabular text-3xl font-bold text-[#F4F5F7]">
                  {overview.render_jobs_24h}
                </span>
                <span className="ml-1.5 font-mono text-[10px] text-[#8A909E]">
                  RENDER
                </span>
              </div>
            </div>
            <p className="mt-3 font-mono text-[10px] text-[#8A909E]">
              TOTAL EKSEKUSI JOB 24 JAM TERAKHIR
            </p>
          </div>
        </div>
      )}

      {/* Recent Admin Audit Activity */}
      <section className="border border-white/[0.08] bg-[#0F1115]">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E6FF2A]">
              AUDIT TRAIL TERBARU
            </p>
            <h2 className="font-display text-sm font-bold text-[#F4F5F7]">
              Aktivitas Admin Terakhir
            </h2>
          </div>
          <Link
            href="/admin/audit-logs"
            className="inline-flex items-center gap-1 border border-white/[0.12] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#8A909E] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
          >
            Semua Log
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>

        {logs.length === 0 ? (
          <div className="p-10 text-center font-mono text-xs text-[#8A909E]">
            BELUM ADA AKTIVITAS ADMIN TERCATAT.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0B0D11] font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
                  <th className="px-4 py-2.5">Waktu</th>
                  <th className="px-4 py-2.5">Admin</th>
                  <th className="px-4 py-2.5">Aksi</th>
                  <th className="px-4 py-2.5">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#161921]/60">
                    <td className="font-mono-tabular whitespace-nowrap px-4 py-3 text-[11px] text-[#8A909E]">
                      {formatRelativeDate(entry.created_at)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#F4F5F7]">
                      {entry.admin_email || entry.admin_id.slice(0, 8)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="border border-white/[0.12] bg-[#161921] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#E6FF2A]">
                        {entry.action}
                      </span>
                    </td>
                    <td className="font-mono px-4 py-3 text-[11px] text-[#8A909E]">
                      {entry.target_type}
                      {entry.target_id ? ` // ${entry.target_id.slice(0, 18)}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
