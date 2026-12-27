"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Check, Lock, Terminal, X } from "lucide-react";
import { api, IS_DEV_MODE, type PlanType } from "@/lib/api";
import {
  isSupabaseConfigured,
  signInWithSupabaseEmail,
  startSupabaseGoogleSignIn,
} from "@/lib/supabase";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function OfficialGoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28a7.2 7.2 0 0 1 0-4.56V6.63H1.29a12 12 0 0 0 0 10.74l3.99-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.59 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.63l3.99 3.09C6.23 6.88 8.88 4.77 12 4.77z"
      />
    </svg>
  );
}

export interface AuthModalProps {
  open: boolean;
  initialTab?: "login" | "register";
  nextPath?: string;
  onClose: () => void;
}

export function AuthModal({
  open,
  initialTab = "login",
  nextPath = "/dashboard",
  onClose,
}: AuthModalProps) {
  const router = useRouter();
  const { devLogin, loginWithToken } = useAuth();

  const [tab, setTab] = useState<"login" | "register">(initialTab);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [loadingDev, setLoadingDev] = useState<PlanType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const supabaseReady = isSupabaseConfigured();

  useEffect(() => {
    setTab(initialTab);
    setError(null);
    setInfoMsg(null);
  }, [initialTab, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleGoogleSignIn = async () => {
    setError(null);
    setInfoMsg(null);
    setLoadingGoogle(true);
    try {
      await startSupabaseGoogleSignIn(nextPath);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memulai Google OAuth melalui Supabase."
      );
      setLoadingGoogle(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      setError("Masukkan email valid dan password minimal 6 karakter.");
      return;
    }
    setError(null);
    setInfoMsg(null);
    setLoadingEmail(true);
    try {
      const result = await signInWithSupabaseEmail(
        email.trim(),
        password,
        tab
      );
      if (result.needsEmailConfirmation) {
        setInfoMsg(
          "Link konfirmasi telah dikirim ke email Anda. Silakan cek inbox untuk mengaktifkan akun."
        );
        return;
      }
      if (result.accessToken) {
        const res = await api.auth.googleLogin(result.accessToken);
        await loginWithToken(res.access_token, res.user);
        onClose();
        router.push(nextPath);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Autentikasi email gagal."
      );
    } finally {
      setLoadingEmail(false);
    }
  };

  const handleDevLogin = async (plan: PlanType) => {
    setError(null);
    setInfoMsg(null);
    setLoadingDev(plan);
    try {
      await devLogin(plan);
      onClose();
      if (nextPath && nextPath !== window.location.pathname) {
        router.push(nextPath);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Dev login gagal. Pastikan FastAPI berjalan di port 8000."
      );
    } finally {
      setLoadingDev(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-heading"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#040507]/80 backdrop-blur-md"
          />

          {/* Spring Modal Panel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: "spring", damping: 26, stiffness: 340, mass: 0.8 }}
            className="relative z-10 w-full max-w-md border border-white/[0.12] bg-[#0F1115] text-[#F4F5F7] shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
          >
            {/* Top Technical Bar */}
            <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="font-brutal text-sm font-extrabold tracking-tight text-white">
                  ONEREMO
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8A909E]">
                  // AUTH
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup dialog login"
                className="flex h-7 w-7 items-center justify-center border border-white/[0.08] text-[#8A909E] transition-colors hover:border-white/25 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Mode Tabs: Masuk / Daftar */}
            <div className="grid grid-cols-2 border-b border-white/[0.08]">
              {(
                [
                  { id: "login", label: "Masuk" },
                  { id: "register", label: "Daftar" },
                ] as const
              ).map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setError(null);
                      setInfoMsg(null);
                    }}
                    className={cn(
                      "relative py-3 font-mono text-xs font-semibold uppercase tracking-[0.1em] transition-colors",
                      active
                        ? "bg-[#151820] text-[#E6FF2A]"
                        : "text-[#8A909E] hover:text-white"
                    )}
                  >
                    {item.label}
                    {active && (
                      <motion.div
                        layoutId="auth-modal-tab-line"
                        className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E6FF2A]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Modal Content */}
            <div className="space-y-5 p-6">
              <div>
                <h2
                  id="auth-modal-heading"
                  className="font-display text-xl font-bold text-white"
                >
                  {tab === "login"
                    ? "Akses Studio & Koleksi Anda"
                    : "Buat Akun Studio Baru"}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#8A909E]">
                  {tab === "login"
                    ? "Masuk untuk membuka proyek editor 60fps, riwayat render MP4, dan lisensi template."
                    : "Daftar instan dengan Google. Beli satuan atau upgrade Premium kapan saja."}
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              {infoMsg && (
                <div className="flex items-start gap-2.5 border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {/* Primary Official Google OAuth via Supabase */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loadingGoogle || loadingEmail || loadingDev !== null}
                  className="flex h-11 w-full items-center justify-center gap-3 bg-[#F4F5F7] px-4 text-xs font-semibold uppercase tracking-[0.06em] text-[#07080A] transition-colors hover:bg-white disabled:opacity-50"
                >
                  <OfficialGoogleLogo />
                  <span>
                    {loadingGoogle
                      ? "Menghubungkan Supabase Google..."
                      : "Lanjutkan dengan Google"}
                  </span>
                </button>
                {!supabaseReady && (
                  <p className="font-mono text-[10px] leading-relaxed text-[#8A909E]">
                    Supabase OAuth aktif setelah NEXT_PUBLIC_SUPABASE_URL &amp;
                    ANON_KEY diisi di .env.
                  </p>
                )}
              </div>

              {/* Optional Email / Password Toggle */}
              <div className="border-t border-white/[0.08] pt-4">
                {!showEmailForm ? (
                  <button
                    type="button"
                    onClick={() => setShowEmailForm(true)}
                    className="flex w-full items-center justify-between border border-white/[0.08] bg-[#07080A] px-3.5 py-2.5 font-mono text-[11px] text-[#8A909E] transition-colors hover:border-white/25 hover:text-white"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Lock className="h-3.5 w-3.5" />
                      Gunakan Email &amp; Password (Opsional)
                    </span>
                    <span>+</span>
                  </button>
                ) : (
                  <form onSubmit={handleEmailSubmit} className="space-y-3">
                    <div className="space-y-1">
                      <label className="font-mono text-[10px] uppercase tracking-wider text-[#8A909E]">
                        Email
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@domain.com"
                        className="h-10 w-full border border-white/[0.1] bg-[#07080A] px-3 text-xs text-white placeholder:text-[#565C6B] focus:border-[#E6FF2A]/70 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-mono text-[10px] uppercase tracking-wider text-[#8A909E]">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="h-10 w-full border border-white/[0.1] bg-[#07080A] px-3 text-xs text-white placeholder:text-[#565C6B] focus:border-[#E6FF2A]/70 focus:outline-none"
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="outline"
                      className="w-full"
                      disabled={loadingEmail}
                    >
                      {loadingEmail
                        ? "Memproses..."
                        : tab === "login"
                          ? "Masuk dengan Email"
                          : "Daftar dengan Email"}
                    </Button>
                  </form>
                )}
              </div>

              {/* Clean Local Dev Quick Login Strip */}
              {IS_DEV_MODE && (
                <div className="border border-white/[0.08] bg-[#07080A] p-3.5">
                  <div className="mb-2.5 flex items-center justify-between font-mono text-[10px] text-[#8A909E]">
                    <span className="inline-flex items-center gap-1.5 text-[#E6FF2A]">
                      <Terminal className="h-3 w-3" />
                      DEV_MODE ACCESS
                    </span>
                    <span>LOCALHOST</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleDevLogin("PREMIUM")}
                      disabled={loadingDev !== null}
                    >
                      {loadingDev === "PREMIUM" ? "..." : "Dev Premium"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleDevLogin("FREE")}
                      disabled={loadingDev !== null}
                    >
                      {loadingDev === "FREE" ? "..." : "Dev Free"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
