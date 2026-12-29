"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Percent,
  Plus,
  RefreshCw,
  Save,
  Sliders,
  Tag,
  Ticket,
  Trash2,
} from "lucide-react";
import {
  api,
  type AdminVoucherItem,
  type FreeDefaultsPricing,
  type PremiumMonthlyPricing,
  type RetentionPolicyConfig,
  type VoucherDiscountType,
} from "@/lib/api";
import { formatIdr, formatRelativeDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const DEFAULT_PREMIUM: PremiumMonthlyPricing = {
  price_idr: 149000,
  original_price_idr: 199000,
  ai_quota: 50,
  render_quota: 50,
  max_duration_sec: 60,
  is_active: true,
};

const DEFAULT_FREE: FreeDefaultsPricing = {
  ai_quota: 1,
  render_quota: 3,
  max_duration_sec: 30,
};

const DEFAULT_RETENTION: RetentionPolicyConfig = {
  render_mp4_hours: 48,
  failed_jobs_days: 14,
};

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminPricingPage() {
  const [premium, setPremium] = useState<PremiumMonthlyPricing>(DEFAULT_PREMIUM);
  const [freeDefaults, setFreeDefaults] =
    useState<FreeDefaultsPricing>(DEFAULT_FREE);
  const [retention, setRetention] =
    useState<RetentionPolicyConfig>(DEFAULT_RETENTION);
  const [vouchers, setVouchers] = useState<AdminVoucherItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create voucher form
  const [newCode, setNewCode] = useState("");
  const [newType, setNewType] = useState<VoucherDiscountType>("PERCENT");
  const [newValue, setNewValue] = useState("20");
  const [newMaxUses, setNewMaxUses] = useState("");
  const [newExpiresAt, setNewExpiresAt] = useState("");
  const [newActive, setNewActive] = useState(true);
  const [creatingVoucher, setCreatingVoucher] = useState(false);
  const [busyVoucherId, setBusyVoucherId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [settingsRes, vouchersRes] = await Promise.all([
        api.admin.getSettings(),
        api.admin.listVouchers(),
      ]);

      const rawPrem = settingsRes.settings?.pricing_premium_monthly as
        | Partial<PremiumMonthlyPricing>
        | undefined;
      if (rawPrem) {
        setPremium({
          price_idr: Number(rawPrem.price_idr ?? DEFAULT_PREMIUM.price_idr),
          original_price_idr: Number(
            rawPrem.original_price_idr ?? DEFAULT_PREMIUM.original_price_idr
          ),
          ai_quota: Number(rawPrem.ai_quota ?? DEFAULT_PREMIUM.ai_quota),
          render_quota: Number(
            rawPrem.render_quota ?? DEFAULT_PREMIUM.render_quota
          ),
          max_duration_sec: Number(
            rawPrem.max_duration_sec ?? DEFAULT_PREMIUM.max_duration_sec
          ),
          is_active:
            typeof rawPrem.is_active === "boolean" ? rawPrem.is_active : true,
        });
      }

      const rawFree = settingsRes.settings?.pricing_free_defaults as
        | Partial<FreeDefaultsPricing>
        | undefined;
      if (rawFree) {
        setFreeDefaults({
          ai_quota: Number(rawFree.ai_quota ?? DEFAULT_FREE.ai_quota),
          render_quota: Number(
            rawFree.render_quota ?? DEFAULT_FREE.render_quota
          ),
          max_duration_sec: Number(
            rawFree.max_duration_sec ?? DEFAULT_FREE.max_duration_sec
          ),
        });
      }

      const rawRet = settingsRes.settings?.retention_policy as
        | Partial<RetentionPolicyConfig>
        | undefined;
      if (rawRet) {
        setRetention({
          render_mp4_hours: Number(
            rawRet.render_mp4_hours ?? DEFAULT_RETENTION.render_mp4_hours
          ),
          failed_jobs_days: Number(
            rawRet.failed_jobs_days ?? DEFAULT_RETENTION.failed_jobs_days
          ),
        });
      }

      setVouchers(vouchersRes);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat konfigurasi harga dan voucher."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setError(null);
    setNotice(null);
    try {
      await api.admin.updateSettings({
        settings: {
          pricing_premium_monthly: {
            price_idr: Math.max(0, Math.round(premium.price_idr)),
            original_price_idr: Math.max(
              0,
              Math.round(premium.original_price_idr)
            ),
            ai_quota: Math.max(0, Math.round(premium.ai_quota)),
            render_quota: Math.max(0, Math.round(premium.render_quota)),
            max_duration_sec: Math.max(5, Math.round(premium.max_duration_sec)),
            is_active: premium.is_active,
          },
          pricing_free_defaults: {
            ai_quota: Math.max(0, Math.round(freeDefaults.ai_quota)),
            render_quota: Math.max(0, Math.round(freeDefaults.render_quota)),
            max_duration_sec: Math.max(
              5,
              Math.round(freeDefaults.max_duration_sec)
            ),
          },
          retention_policy: {
            render_mp4_hours: Math.max(1, Math.round(retention.render_mp4_hours)),
            failed_jobs_days: Math.max(1, Math.round(retention.failed_jobs_days)),
          },
        },
      });
      setNotice(
        "Konfigurasi harga & kuota berhasil disimpan. Homepage, /pricing, dan /billing kini membaca nilai terbaru."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan pengaturan sistem."
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = newCode.trim().toUpperCase();
    const parsedVal = Number(newValue);
    if (!cleanedCode) {
      setError("Kode voucher wajib diisi.");
      return;
    }
    if (!Number.isFinite(parsedVal) || parsedVal <= 0) {
      setError("Nilai diskon harus lebih besar dari 0.");
      return;
    }
    if (newType === "PERCENT" && parsedVal > 100) {
      setError("Diskon persen tidak boleh melebihi 100%.");
      return;
    }

    setCreatingVoucher(true);
    setError(null);
    setNotice(null);
    try {
      const created = await api.admin.createVoucher({
        code: cleanedCode,
        discount_type: newType,
        discount_value: Math.round(parsedVal),
        max_uses: newMaxUses.trim() ? Math.max(1, Number(newMaxUses)) : null,
        expires_at: newExpiresAt ? new Date(newExpiresAt).toISOString() : null,
        is_active: newActive,
      });
      setVouchers((prev) => [created, ...prev]);
      setNewCode("");
      setNewValue(newType === "PERCENT" ? "20" : "25000");
      setNewMaxUses("");
      setNewExpiresAt("");
      setNewActive(true);
      setNotice(`Voucher ${created.code} berhasil dibuat.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal membuat kode voucher."
      );
    } finally {
      setCreatingVoucher(false);
    }
  };

  const handleToggleVoucher = async (voucher: AdminVoucherItem) => {
    setBusyVoucherId(voucher.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.admin.updateVoucher(voucher.id, {
        is_active: !voucher.is_active,
      });
      setVouchers((prev) =>
        prev.map((item) => (item.id === voucher.id ? updated : item))
      );
      setNotice(
        `Voucher ${updated.code} kini ${updated.is_active ? "AKTIF" : "NONAKTIF"}.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memperbarui status voucher."
      );
    } finally {
      setBusyVoucherId(null);
    }
  };

  const handleDeleteVoucher = async (voucher: AdminVoucherItem) => {
    if (!window.confirm(`Hapus permanen voucher ${voucher.code}?`)) return;
    setBusyVoucherId(voucher.id);
    setError(null);
    setNotice(null);
    try {
      await api.admin.deleteVoucher(voucher.id);
      setVouchers((prev) => prev.filter((item) => item.id !== voucher.id));
      setNotice(`Voucher ${voucher.code} berhasil dihapus.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menghapus kode voucher."
      );
    } finally {
      setBusyVoucherId(null);
    }
  };

  const discountPercentPreview =
    premium.original_price_idr > premium.price_idr &&
    premium.original_price_idr > 0
      ? Math.round(
          ((premium.original_price_idr - premium.price_idr) /
            premium.original_price_idr) *
            100
        )
      : 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#E6FF2A]">
            LIVE_CONFIG // PRICING &amp; PROMO ENGINE
          </p>
          <h1 className="font-brutal mt-2 text-2xl font-extrabold uppercase tracking-[-0.03em] text-[#F4F5F7] sm:text-3xl">
            Harga Paket &amp; Voucher
          </h1>
          <p className="mt-1 text-xs text-[#8A909E]">
            Setiap perubahan harga disimpan ke{" "}
            <code className="font-mono text-[#D7DAE2]">system_settings</code>{" "}
            dan langsung tersinkron ke Homepage, /pricing, dan /billing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="inline-flex h-9 items-center gap-2 border border-white/[0.12] bg-[#0F1115] px-3.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#F4F5F7] transition-colors hover:border-[#E6FF2A] hover:text-[#E6FF2A] disabled:opacity-50"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* Banners */}
      {error && (
        <div className="flex items-start gap-2.5 border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-2.5 border border-[#E6FF2A]/40 bg-[#E6FF2A]/10 px-4 py-3 text-xs text-[#E6FF2A]">
          <Check className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* SECTION 1: LIVE PRICING & DEFAULTS FORM */}
      <form onSubmit={handleSaveSettings} className="space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Premium Monthly Card */}
          <div className="border border-white/[0.08] bg-[#0F1115]">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-[#E6FF2A]" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#F4F5F7]">
                  pricing_premium_monthly
                </span>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
                <input
                  type="checkbox"
                  checked={premium.is_active}
                  onChange={(e) =>
                    setPremium((p) => ({ ...p, is_active: e.target.checked }))
                  }
                  className="h-3.5 w-3.5 accent-[#E6FF2A]"
                />
                <span
                  className={
                    premium.is_active ? "text-[#E6FF2A]" : "text-[#8A909E]"
                  }
                >
                  {premium.is_active ? "AKTIF" : "NONAKTIF"}
                </span>
              </label>
            </div>

            <div className="space-y-4 p-5">
              {/* Live Price Preview Strip */}
              <div className="flex flex-wrap items-baseline justify-between gap-2 border border-white/[0.08] bg-[#07080A] px-4 py-3">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8A909E]">
                    PREVIEW HARGA PUBLIK
                  </p>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="font-mono-tabular text-2xl font-bold text-[#E6FF2A]">
                      {formatIdr(premium.price_idr)}
                    </span>
                    {premium.original_price_idr > premium.price_idr && (
                      <span className="font-mono-tabular text-xs text-[#8A909E] line-through">
                        {formatIdr(premium.original_price_idr)}
                      </span>
                    )}
                  </div>
                </div>
                {discountPercentPreview > 0 && (
                  <span className="border border-[#E6FF2A]/40 bg-[#E6FF2A]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#E6FF2A]">
                    HEMAT {discountPercentPreview}%
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                    Harga Bulanan (IDR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={premium.price_idr}
                    onChange={(e) =>
                      setPremium((p) => ({
                        ...p,
                        price_idr: Number(e.target.value),
                      }))
                    }
                    className="font-mono-tabular mt-1.5 h-10 w-full border border-white/[0.1] bg-[#161921] px-3 text-sm text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                    Harga Coret (IDR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={premium.original_price_idr}
                    onChange={(e) =>
                      setPremium((p) => ({
                        ...p,
                        original_price_idr: Number(e.target.value),
                      }))
                    }
                    className="font-mono-tabular mt-1.5 h-10 w-full border border-white/[0.1] bg-[#161921] px-3 text-sm text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                    Kuota AI / Bulan
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={premium.ai_quota}
                    onChange={(e) =>
                      setPremium((p) => ({
                        ...p,
                        ai_quota: Number(e.target.value),
                      }))
                    }
                    className="font-mono-tabular mt-1.5 h-10 w-full border border-white/[0.1] bg-[#161921] px-3 text-sm text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                    Kuota Render MP4 / Bulan
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={premium.render_quota}
                    onChange={(e) =>
                      setPremium((p) => ({
                        ...p,
                        render_quota: Number(e.target.value),
                      }))
                    }
                    className="font-mono-tabular mt-1.5 h-10 w-full border border-white/[0.1] bg-[#161921] px-3 text-sm text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                    Maksimal Durasi Video (Detik)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={premium.max_duration_sec}
                    onChange={(e) =>
                      setPremium((p) => ({
                        ...p,
                        max_duration_sec: Number(e.target.value),
                      }))
                    }
                    className="font-mono-tabular mt-1.5 h-10 w-full border border-white/[0.1] bg-[#161921] px-3 text-sm text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Free Defaults & Retention Policy */}
          <div className="flex flex-col justify-between gap-6">
            <div className="border border-white/[0.08] bg-[#0F1115]">
              <div className="flex items-center gap-2 border-b border-white/[0.08] px-5 py-3.5">
                <Sliders className="h-4 w-4 text-[#E6FF2A]" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#F4F5F7]">
                  pricing_free_defaults
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                    Kuota AI Awal
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={freeDefaults.ai_quota}
                    onChange={(e) =>
                      setFreeDefaults((f) => ({
                        ...f,
                        ai_quota: Number(e.target.value),
                      }))
                    }
                    className="font-mono-tabular mt-1.5 h-10 w-full border border-white/[0.1] bg-[#161921] px-3 text-sm text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                    Kuota Render Awal
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={freeDefaults.render_quota}
                    onChange={(e) =>
                      setFreeDefaults((f) => ({
                        ...f,
                        render_quota: Number(e.target.value),
                      }))
                    }
                    className="font-mono-tabular mt-1.5 h-10 w-full border border-white/[0.1] bg-[#161921] px-3 text-sm text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                    Maks Durasi (dtk)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={freeDefaults.max_duration_sec}
                    onChange={(e) =>
                      setFreeDefaults((f) => ({
                        ...f,
                        max_duration_sec: Number(e.target.value),
                      }))
                    }
                    className="font-mono-tabular mt-1.5 h-10 w-full border border-white/[0.1] bg-[#161921] px-3 text-sm text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="border border-white/[0.08] bg-[#0F1115]">
              <div className="flex items-center gap-2 border-b border-white/[0.08] px-5 py-3.5">
                <Sliders className="h-4 w-4 text-[#8A909E]" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#F4F5F7]">
                  retention_policy
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                    Retensi Render MP4 (Jam)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={720}
                    value={retention.render_mp4_hours}
                    onChange={(e) =>
                      setRetention((r) => ({
                        ...r,
                        render_mp4_hours: Number(e.target.value),
                      }))
                    }
                    className="font-mono-tabular mt-1.5 h-10 w-full border border-white/[0.1] bg-[#161921] px-3 text-sm text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                    Retensi Job Gagal (Hari)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={retention.failed_jobs_days}
                    onChange={(e) =>
                      setRetention((r) => ({
                        ...r,
                        failed_jobs_days: Number(e.target.value),
                      }))
                    }
                    className="font-mono-tabular mt-1.5 h-10 w-full border border-white/[0.1] bg-[#161921] px-3 text-sm text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings || loading}
              className="inline-flex h-11 w-full items-center justify-center gap-2 bg-[#E6FF2A] px-5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#07080A] transition-colors hover:bg-[#D4F018] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>
                {savingSettings
                  ? "MENYIMPAN KONFIGURASI..."
                  : "SIMPAN HARGA & KEBIJAKAN LIVE"}
              </span>
            </button>
          </div>
        </div>
      </form>

      {/* SECTION 2: DISCOUNT VOUCHERS CRUD */}
      <section className="border border-white/[0.08] bg-[#0F1115]">
        <div className="flex flex-col justify-between gap-2 border-b border-white/[0.08] px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 text-[#E6FF2A]" />
            <h2 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#F4F5F7]">
              VOUCHER DISKON ({vouchers.length})
            </h2>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
            TERINTEGRASI OTOMATIS DI CHECKOUT
          </span>
        </div>

        {/* Create Voucher Form */}
        <form
          onSubmit={handleCreateVoucher}
          className="grid grid-cols-1 gap-3 border-b border-white/[0.08] bg-[#07080A]/60 p-5 md:grid-cols-6"
        >
          <div className="md:col-span-1">
            <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
              Kode Promo
            </label>
            <input
              type="text"
              required
              placeholder="PROMO20"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.toUpperCase())}
              className="font-mono mt-1 h-9 w-full border border-white/[0.1] bg-[#161921] px-2.5 text-xs uppercase text-[#F4F5F7] placeholder:text-[#5C6270] focus:border-[#E6FF2A] focus:outline-none"
            />
          </div>

          <div className="md:col-span-1">
            <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
              Tipe Diskon
            </label>
            <select
              value={newType}
              onChange={(e) =>
                setNewType(e.target.value as VoucherDiscountType)
              }
              className="font-mono mt-1 h-9 w-full border border-white/[0.1] bg-[#161921] px-2.5 text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
            >
              <option value="PERCENT">PERCENT (%)</option>
              <option value="FIXED_IDR">FIXED_IDR (Rp)</option>
            </select>
          </div>

          <div className="md:col-span-1">
            <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
              Nilai ({newType === "PERCENT" ? "%" : "IDR"})
            </label>
            <input
              type="number"
              required
              min={1}
              max={newType === "PERCENT" ? 100 : undefined}
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              className="font-mono-tabular mt-1 h-9 w-full border border-white/[0.1] bg-[#161921] px-2.5 text-xs text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
            />
          </div>

          <div className="md:col-span-1">
            <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
              Batas Pakai
            </label>
            <input
              type="number"
              min={1}
              placeholder="Unlimited"
              value={newMaxUses}
              onChange={(e) => setNewMaxUses(e.target.value)}
              className="font-mono-tabular mt-1 h-9 w-full border border-white/[0.1] bg-[#161921] px-2.5 text-xs text-[#F4F5F7] placeholder:text-[#5C6270] focus:border-[#E6FF2A] focus:outline-none"
            />
          </div>

          <div className="md:col-span-1">
            <label className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E]">
              Kadaluwarsa
            </label>
            <input
              type="datetime-local"
              value={newExpiresAt}
              onChange={(e) => setNewExpiresAt(e.target.value)}
              className="font-mono mt-1 h-9 w-full border border-white/[0.1] bg-[#161921] px-2 text-[11px] text-[#F4F5F7] focus:border-[#E6FF2A] focus:outline-none"
            />
          </div>

          <div className="flex items-end md:col-span-1">
            <button
              type="submit"
              disabled={creatingVoucher}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 bg-[#E6FF2A] px-3 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#07080A] transition-colors hover:bg-[#D4F018] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{creatingVoucher ? "..." : "Tambah"}</span>
            </button>
          </div>
        </form>

        {/* Voucher Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#07080A] font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A909E]">
                <th className="px-5 py-3">Kode</th>
                <th className="px-4 py-3">Diskon</th>
                <th className="px-4 py-3">Pemakaian</th>
                <th className="px-4 py-3">Kadaluwarsa</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center font-mono text-xs text-[#8A909E]"
                  >
                    MEMUAT DATA VOUCHER...
                  </td>
                </tr>
              ) : vouchers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center font-mono text-xs text-[#8A909E]"
                  >
                    BELUM ADA KODE VOUCHER. BUAT VOUCHER PERTAMA DI FORM ATAS.
                  </td>
                </tr>
              ) : (
                vouchers.map((v) => {
                  const busy = busyVoucherId === v.id;
                  const isExpired =
                    v.expires_at !== null &&
                    new Date(v.expires_at).getTime() < Date.now();
                  return (
                    <tr
                      key={v.id}
                      className="transition-colors hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1.5 border border-white/[0.12] bg-[#161921] px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-[#F4F5F7]">
                          <Percent className="h-3 w-3 text-[#E6FF2A]" />
                          {v.code}
                        </span>
                      </td>
                      <td className="font-mono-tabular px-4 py-3.5 font-semibold text-[#E6FF2A]">
                        {v.discount_type === "PERCENT"
                          ? `${v.discount_value}%`
                          : formatIdr(v.discount_value)}
                        <span className="ml-1.5 text-[10px] font-normal text-[#8A909E]">
                          ({v.discount_type})
                        </span>
                      </td>
                      <td className="font-mono-tabular px-4 py-3.5 text-[#D7DAE2]">
                        {v.used_count} / {v.max_uses ?? "∞"}
                      </td>
                      <td className="font-mono px-4 py-3.5 text-[11px] text-[#8A909E]">
                        {v.expires_at ? (
                          <span
                            title={toDatetimeLocalValue(v.expires_at)}
                            className={cn(isExpired && "text-red-400")}
                          >
                            {formatRelativeDate(v.expires_at)}
                            {isExpired ? " (EXP)" : ""}
                          </span>
                        ) : (
                          "TIDAK ADA BATAS"
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleToggleVoucher(v)}
                          className={cn(
                            "border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] transition-colors disabled:opacity-50",
                            v.is_active
                              ? "border-[#E6FF2A]/50 bg-[#E6FF2A]/15 text-[#E6FF2A] hover:bg-[#E6FF2A]/25"
                              : "border-white/[0.12] bg-[#161921] text-[#8A909E] hover:text-white"
                          )}
                        >
                          {v.is_active ? "ACTIVE" : "INACTIVE"}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDeleteVoucher(v)}
                          aria-label={`Hapus voucher ${v.code}`}
                          className="inline-flex h-8 w-8 items-center justify-center border border-red-500/30 bg-red-500/10 text-red-400 transition-colors hover:border-red-400 hover:bg-red-500/20 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
