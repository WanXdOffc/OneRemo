"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChevronDown, ChevronRight, RefreshCw } from "lucide-react";
import { api, type AuditLogItem } from "@/lib/api";
import { formatRelativeDate } from "@/lib/format";

export default function AdminAuditLogsPage() {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [actionFilter, setActionFilter] = useState("");
  const [targetFilter, setTargetFilter] = useState("");
  const [offset, setOffset] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const limit = 30;

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.admin.listAuditLogs({
        action: actionFilter || undefined,
        target_type: targetFilter || undefined,
        limit,
        offset,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat Audit Log.");
    } finally {
      setLoading(false);
    }
  }, [actionFilter, targetFilter, offset]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E6FF2A]">
            08 // IMMUTABLE TRAIL
          </p>
          <h1 className="font-brutal mt-2 text-3xl font-extrabold uppercase tracking-[-0.04em] text-[#F4F5F7]">
            Admin Audit Log.
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void loadLogs()}
          className="inline-flex h-9 items-center gap-2 border border-white/[0.14] bg-[#0F1115] px-3.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#F4F5F7] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 border border-white/[0.08] bg-[#0F1115] p-4 sm:grid-cols-3">
        <select
          value={actionFilter}
          onChange={(e) => {
            setOffset(0);
            setActionFilter(e.target.value);
          }}
          className="h-9 border border-white/[0.12] bg-[#07080A] px-3 font-mono text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
        >
          <option value="">SEMUA AKSI</option>
          <option value="USER_UPDATE">USER_UPDATE</option>
          <option value="USER_BAN">USER_BAN</option>
          <option value="USER_UNBAN">USER_UNBAN</option>
          <option value="TEMPLATE_CREATE">TEMPLATE_CREATE</option>
          <option value="TEMPLATE_UPDATE">TEMPLATE_UPDATE</option>
          <option value="TEMPLATE_DELETE">TEMPLATE_DELETE</option>
          <option value="SETTINGS_UPDATE">SETTINGS_UPDATE</option>
          <option value="VOUCHER_CREATE">VOUCHER_CREATE</option>
          <option value="VOUCHER_UPDATE">VOUCHER_UPDATE</option>
          <option value="VOUCHER_DELETE">VOUCHER_DELETE</option>
          <option value="RECIPE_UPDATE">RECIPE_UPDATE</option>
          <option value="RECIPE_DELETE">RECIPE_DELETE</option>
          <option value="MODERATION_DELETE_PROJECT">MODERATION_DELETE_PROJECT</option>
          <option value="MODERATION_DELETE_ASSET">MODERATION_DELETE_ASSET</option>
          <option value="MAINTENANCE_CLEANUP">MAINTENANCE_CLEANUP</option>
        </select>

        <select
          value={targetFilter}
          onChange={(e) => {
            setOffset(0);
            setTargetFilter(e.target.value);
          }}
          className="h-9 border border-white/[0.12] bg-[#07080A] px-3 font-mono text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
        >
          <option value="">SEMUA TARGET</option>
          <option value="user">user</option>
          <option value="template">template</option>
          <option value="system_setting">system_setting</option>
          <option value="voucher">voucher</option>
          <option value="ai_motion_recipe">ai_motion_recipe</option>
          <option value="project">project</option>
          <option value="user_asset">user_asset</option>
          <option value="system">system</option>
        </select>

        <div className="flex items-center justify-end font-mono-tabular text-xs text-[#8A909E]">
          TOTAL: <strong className="ml-1.5 text-[#F4F5F7]">{total}</strong> LOG
        </div>
      </div>

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 p-4 font-mono text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="border border-white/[0.08] bg-[#0F1115]">
        {loading ? (
          <div className="p-10 text-center font-mono text-xs text-[#8A909E]">
            MEMUAT AUDIT LOG...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center font-mono text-xs text-[#8A909E]">
            TIDAK ADA LOG SESUAI FILTER.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {items.map((item) => {
              const isOpen = expandedId === item.id;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : item.id)}
                    className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-[#161921]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {isOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#E6FF2A]" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#8A909E]" />
                      )}
                      <span className="border border-white/[0.12] bg-[#07080A] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#E6FF2A]">
                        {item.action}
                      </span>
                      <span className="truncate font-mono text-xs text-[#F4F5F7]">
                        {item.target_type}
                        {item.target_id ? ` // ${item.target_id}` : ""}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-4 font-mono text-[11px] text-[#8A909E]">
                      <span className="hidden sm:inline">
                        {item.admin_email || item.admin_id.slice(0, 8)}
                      </span>
                      <span className="font-mono-tabular">
                        {formatRelativeDate(item.created_at)}
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="grid grid-cols-1 gap-4 border-t border-white/[0.06] bg-[#07080A] p-4 md:grid-cols-2">
                      <div>
                        <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                          BEFORE_JSON
                        </p>
                        <pre className="max-h-60 overflow-auto border border-white/[0.08] bg-[#0F1115] p-3 font-mono text-[11px] text-[#A3A8B5]">
                          {item.before_json
                            ? JSON.stringify(item.before_json, null, 2)
                            : "null"}
                        </pre>
                      </div>
                      <div>
                        <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#E6FF2A]">
                          AFTER_JSON
                        </p>
                        <pre className="max-h-60 overflow-auto border border-white/[0.08] bg-[#0F1115] p-3 font-mono text-[11px] text-[#F4F5F7]">
                          {item.after_json
                            ? JSON.stringify(item.after_json, null, 2)
                            : "null"}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination */}
      {total > limit && (
        <div className="flex items-center justify-between font-mono text-xs">
          <button
            type="button"
            disabled={offset === 0}
            onClick={() => setOffset((o) => Math.max(0, o - limit))}
            className="border border-white/[0.12] bg-[#0F1115] px-3 py-1.5 text-[#F4F5F7] disabled:opacity-40"
          >
            ← Prev
          </button>
          <span className="font-mono-tabular text-[#8A909E]">
            {offset + 1}–{Math.min(offset + limit, total)} / {total}
          </span>
          <button
            type="button"
            disabled={offset + limit >= total}
            onClick={() => setOffset((o) => o + limit)}
            className="border border-white/[0.12] bg-[#0F1115] px-3 py-1.5 text-[#F4F5F7] disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
