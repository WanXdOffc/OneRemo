"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Ban, Check, RefreshCw, Search, Sliders, X } from "lucide-react";
import { api, type UserResponse } from "@/lib/api";
import { formatRelativeDate } from "@/lib/format";
import { cn } from "@/lib/utils";

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | "FREE" | "PREMIUM" | "ADMIN">("");
  const [banFilter, setBanFilter] = useState<"" | "active" | "banned">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Edit Drawer state
  const [selected, setSelected] = useState<UserResponse | null>(null);
  const [editRole, setEditRole] = useState<"FREE" | "PREMIUM" | "ADMIN">("FREE");
  const [editAiQuota, setEditAiQuota] = useState(0);
  const [editRenderQuota, setEditRenderQuota] = useState(0);
  const [editExpiry, setEditExpiry] = useState("");
  const [banReason, setBanReason] = useState("");
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.admin.listUsers({
        page,
        page_size: 20,
        q: q.trim() || undefined,
        role: roleFilter || undefined,
        is_banned:
          banFilter === "banned"
            ? true
            : banFilter === "active"
              ? false
              : undefined,
      });
      setUsers(res.items);
      setTotal(res.total);
      setTotalPages(res.total_pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat daftar user.");
    } finally {
      setLoading(false);
    }
  }, [page, q, roleFilter, banFilter]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const openDrawer = (u: UserResponse) => {
    setSelected(u);
    const normalizedRole: "FREE" | "PREMIUM" | "ADMIN" =
      u.role === "ADMIN"
        ? "ADMIN"
        : u.role === "PREMIUM" || u.plan === "PREMIUM"
          ? "PREMIUM"
          : "FREE";
    setEditRole(normalizedRole);
    setEditAiQuota(u.ai_quota_left);
    setEditRenderQuota(u.render_quota_left);
    setEditExpiry(toDatetimeLocalValue(u.premium_expires_at || u.plan_expires_at));
    setBanReason(u.ban_reason || "");
  };

  const handleSaveUser = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      const isoExpiry = editExpiry ? new Date(editExpiry).toISOString() : null;
      const updated = await api.admin.updateUser(selected.id, {
        role: editRole,
        ai_quota_left: Math.max(0, Number(editAiQuota) || 0),
        render_quota_left: Math.max(0, Number(editRenderQuota) || 0),
        premium_expires_at: isoExpiry,
      });
      setSelected(updated);
      setToast(`User ${updated.email} berhasil diperbarui.`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui user.");
    } finally {
      setSaving(false);
    }
  };

  const handleBan = async () => {
    if (!selected) return;
    const reason = banReason.trim() || "Pelanggaran ketentuan layanan OneRemo.";
    setSaving(true);
    setError(null);
    try {
      const updated = await api.admin.banUser(selected.id, reason);
      setSelected(updated);
      setToast(`Akun ${updated.email} telah diblokir (BANNED).`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memblokir user.");
    } finally {
      setSaving(false);
    }
  };

  const handleUnban = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await api.admin.unbanUser(selected.id);
      setSelected(updated);
      setBanReason("");
      setToast(`Blokir akun ${updated.email} berhasil dicabut.`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencabut blokir user.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E6FF2A]">
            04 // RBAC &amp; QUOTA CONTROL
          </p>
          <h1 className="font-brutal mt-2 text-3xl font-extrabold uppercase tracking-[-0.04em] text-[#F4F5F7]">
            Users, Role &amp; Kuota.
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void loadUsers()}
          className="inline-flex h-9 items-center gap-2 border border-white/[0.14] bg-[#0F1115] px-3.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#F4F5F7] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {toast && (
        <div className="flex items-center justify-between border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 font-mono text-xs text-emerald-300">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-3 font-mono text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="grid grid-cols-1 gap-3 border border-white/[0.08] bg-[#0F1115] p-4 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8A909E]" />
          <input
            type="text"
            placeholder="Cari email atau nama user..."
            value={q}
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
            className="h-9 w-full border border-white/[0.12] bg-[#07080A] pl-9 pr-3 text-xs text-[#F4F5F7] placeholder:text-[#5C6270] focus:border-[#E6FF2A] focus:outline-none"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => {
            setPage(1);
            setRoleFilter(e.target.value as "" | "FREE" | "PREMIUM" | "ADMIN");
          }}
          className="h-9 border border-white/[0.12] bg-[#07080A] px-3 font-mono text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
        >
          <option value="">SEMUA ROLE</option>
          <option value="FREE">FREE</option>
          <option value="PREMIUM">PREMIUM</option>
          <option value="ADMIN">ADMIN</option>
        </select>

        <select
          value={banFilter}
          onChange={(e) => {
            setPage(1);
            setBanFilter(e.target.value as "" | "active" | "banned");
          }}
          className="h-9 border border-white/[0.12] bg-[#07080A] px-3 font-mono text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
        >
          <option value="">SEMUA STATUS</option>
          <option value="active">ACTIVE ONLY</option>
          <option value="banned">BANNED ONLY</option>
        </select>
      </div>

      {/* Users Table */}
      <div className="border border-white/[0.08] bg-[#0F1115]">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
          <span>DIRECTORY</span>
          <span className="font-mono-tabular">
            TOTAL: <strong className="text-[#F4F5F7]">{total}</strong> USER
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center font-mono text-xs text-[#8A909E]">
            MEMUAT DATA USER...
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center font-mono text-xs text-[#8A909E]">
            TIDAK ADA USER DITEMUKAN.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0B0D11] font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Kuota (AI / RND)</th>
                  <th className="px-4 py-3">Premium Exp</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {users.map((u) => {
                  const effRole =
                    u.role === "ADMIN"
                      ? "ADMIN"
                      : u.role === "PREMIUM" || u.plan === "PREMIUM"
                        ? "PREMIUM"
                        : "FREE";
                  const exp = u.premium_expires_at || u.plan_expires_at;
                  return (
                    <tr key={u.id} className="hover:bg-[#161921]/60">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#F4F5F7]">{u.name}</p>
                        <p className="font-mono text-[11px] text-[#8A909E]">
                          {u.email}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "border px-2 py-0.5 font-mono text-[10px] font-bold uppercase",
                            effRole === "ADMIN"
                              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                              : effRole === "PREMIUM"
                                ? "border-[#E6FF2A]/50 bg-[#E6FF2A]/10 text-[#E6FF2A]"
                                : "border-white/[0.12] bg-[#07080A] text-[#8A909E]"
                          )}
                        >
                          {effRole}
                        </span>
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-[#F4F5F7]">
                        <span className="text-[#E6FF2A]">{u.ai_quota_left}</span>{" "}
                        <span className="text-white/20">/</span>{" "}
                        <span>{u.render_quota_left}</span>
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-[11px] text-[#8A909E]">
                        {exp ? formatRelativeDate(exp) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {u.is_banned ? (
                          <span className="border border-red-500/40 bg-red-500/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-red-400">
                            BANNED
                          </span>
                        ) : (
                          <span className="border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] uppercase text-emerald-400">
                            ACTIVE
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openDrawer(u)}
                          className="inline-flex h-8 items-center gap-1.5 border border-white/[0.14] bg-[#07080A] px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#F4F5F7] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                        >
                          <Sliders className="h-3 w-3" />
                          Kelola
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between font-mono text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="border border-white/[0.12] bg-[#0F1115] px-3 py-1.5 text-[#F4F5F7] disabled:opacity-40"
          >
            ← Prev
          </button>
          <span className="font-mono-tabular text-[#8A909E]">
            HALAMAN {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="border border-white/[0.12] bg-[#0F1115] px-3 py-1.5 text-[#F4F5F7] disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      )}

      {/* Slide-Over Edit & Ban Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-md flex-col border-l border-white/[0.12] bg-[#0B0D11] text-[#F4F5F7]">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E6FF2A]">
                  USER EDITOR // RBAC
                </p>
                <p className="mt-0.5 text-sm font-bold">{selected.name}</p>
                <p className="font-mono text-[11px] text-[#8A909E]">
                  {selected.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="flex h-8 w-8 items-center justify-center border border-white/[0.12] text-[#8A909E] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-5">
              {/* Role & Quota Form */}
              <div className="space-y-4 border border-white/[0.08] bg-[#0F1115] p-4">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#8A909E]">
                  ROLE &amp; KUOTA
                </p>

                <label className="block space-y-1.5">
                  <span className="font-mono text-[10px] uppercase text-[#8A909E]">
                    Role Akun
                  </span>
                  <select
                    value={editRole}
                    onChange={(e) =>
                      setEditRole(
                        e.target.value as "FREE" | "PREMIUM" | "ADMIN"
                      )
                    }
                    className="h-9 w-full border border-white/[0.12] bg-[#07080A] px-3 font-mono text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  >
                    <option value="FREE">FREE</option>
                    <option value="PREMIUM">PREMIUM</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="font-mono text-[10px] uppercase text-[#8A909E]">
                      AI Quota Left
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={editAiQuota}
                      onChange={(e) => setEditAiQuota(Number(e.target.value))}
                      className="font-mono-tabular h-9 w-full border border-white/[0.12] bg-[#07080A] px-3 text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                    />
                    <div className="flex gap-1">
                      {[10, 50].map((inc) => (
                        <button
                          key={inc}
                          type="button"
                          onClick={() => setEditAiQuota((v) => v + inc)}
                          className="border border-white/[0.1] bg-[#07080A] px-1.5 py-0.5 font-mono text-[9px] text-[#8A909E] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                        >
                          +{inc}
                        </button>
                      ))}
                    </div>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="font-mono text-[10px] uppercase text-[#8A909E]">
                      Render Quota Left
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={editRenderQuota}
                      onChange={(e) =>
                        setEditRenderQuota(Number(e.target.value))
                      }
                      className="font-mono-tabular h-9 w-full border border-white/[0.12] bg-[#07080A] px-3 text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                    />
                    <div className="flex gap-1">
                      {[10, 50].map((inc) => (
                        <button
                          key={inc}
                          type="button"
                          onClick={() => setEditRenderQuota((v) => v + inc)}
                          className="border border-white/[0.1] bg-[#07080A] px-1.5 py-0.5 font-mono text-[9px] text-[#8A909E] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                        >
                          +{inc}
                        </button>
                      ))}
                    </div>
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="font-mono text-[10px] uppercase text-[#8A909E]">
                    Premium Expires At
                  </span>
                  <input
                    type="datetime-local"
                    value={editExpiry}
                    onChange={(e) => setEditExpiry(e.target.value)}
                    className="font-mono-tabular h-9 w-full border border-white/[0.12] bg-[#07080A] px-3 text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const dt = new Date(
                          Date.now() + 30 * 24 * 60 * 60 * 1000
                        );
                        setEditExpiry(toDatetimeLocalValue(dt.toISOString()));
                      }}
                      className="border border-white/[0.1] bg-[#07080A] px-2 py-0.5 font-mono text-[9px] uppercase text-[#8A909E] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
                    >
                      +30 Hari
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditExpiry("")}
                      className="border border-white/[0.1] bg-[#07080A] px-2 py-0.5 font-mono text-[9px] uppercase text-[#8A909E] hover:text-white"
                    >
                      Kosongkan
                    </button>
                  </div>
                </label>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveUser()}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 bg-[#E6FF2A] font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#07080A] hover:bg-[#D4F018] disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  {saving ? "Menyimpan..." : "Simpan Perubahan User"}
                </button>
              </div>

              {/* Real-Time Ban / Unban Section */}
              <div className="space-y-3 border border-red-500/30 bg-red-500/[0.04] p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-red-400">
                    REAL-TIME BAN CONTROL
                  </span>
                  {selected.is_banned && (
                    <span className="border border-red-500/40 bg-red-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-red-300">
                      CURRENTLY BANNED
                    </span>
                  )}
                </div>

                {selected.is_banned ? (
                  <>
                    <p className="font-mono text-xs text-red-200">
                      Alasan: {selected.ban_reason || "—"}
                    </p>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleUnban()}
                      className="inline-flex h-9 w-full items-center justify-center gap-2 border border-emerald-500/50 bg-emerald-500/15 font-mono text-xs font-bold uppercase tracking-[0.08em] text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
                    >
                      Unban User
                    </button>
                  </>
                ) : (
                  <>
                    <label className="block space-y-1.5">
                      <span className="font-mono text-[10px] uppercase text-[#8A909E]">
                        Alasan Pemblokiran
                      </span>
                      <textarea
                        rows={3}
                        placeholder="Misal: Upload media melanggar ketentuan / spam..."
                        value={banReason}
                        onChange={(e) => setBanReason(e.target.value)}
                        className="w-full border border-white/[0.12] bg-[#07080A] p-2.5 text-xs text-[#F4F5F7] placeholder:text-[#5C6270] focus:border-red-400 focus:outline-none"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleBan()}
                      className="inline-flex h-9 w-full items-center justify-center gap-2 border border-red-500/60 bg-red-500/20 font-mono text-xs font-bold uppercase tracking-[0.08em] text-red-300 hover:bg-red-500/30 disabled:opacity-50"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Ban User Sekarang
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
