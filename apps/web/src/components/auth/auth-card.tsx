"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Terminal } from "lucide-react";
import { IS_DEV_MODE, type PlanType } from "@/lib/api";
import {
  isSupabaseConfigured,
  startSupabaseGoogleSignIn,
} from "@/lib/supabase";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";

function GoogleGlyph() {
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

export function AuthCard({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const { isAuthenticated, devLogin } = useAuth();

  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingDevPlan, setLoadingDevPlan] = useState<PlanType | null>(null);
  const [error, setError] = useState<string | null>(null);

  const supabaseReady = isSupabaseConfigured();

  useEffect(() => {
    if (isAuthenticated) {
      router.replace(nextPath);
    }
  }, [isAuthenticated, nextPath, router]);

  const handleGoogleSignIn = async () => {
    setError(null);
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

  const handleDevLogin = async (plan: PlanType) => {
    setError(null);
    setLoadingDevPlan(plan);
    try {
      await devLogin(plan);
      router.push(nextPath);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menjalankan dev-login. Pastikan backend FastAPI aktif."
      );
      setLoadingDevPlan(null);
    }
  };

  const isLogin = mode === "login";

  return (
    <div className="mx-auto w-full max-w-md px-4 py-16">
      <div className="border border-white/[0.1] bg-[#0F1115] p-6 sm:p-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E6FF2A]">
          ONEREMO // {isLogin ? "LOGIN" : "REGISTER"}
        </p>
        <h1 className="font-brutal mt-2 text-2xl font-extrabold uppercase text-white">
          {isLogin ? "Masuk ke Studio" : "Buat Akun Studio"}
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#8A909E]">
          {isLogin
            ? "Akses proyek editor 60fps, riwayat render MP4, dan koleksi template Anda."
            : "Daftar instan dengan Google. Beli satuan atau aktifkan AI Studio kapan saja."}
        </p>

        <div className="mt-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loadingGoogle || loadingDevPlan !== null}
            className="flex h-11 w-full items-center justify-center gap-3 bg-[#F4F5F7] px-4 text-xs font-semibold uppercase tracking-[0.06em] text-[#07080A] transition-colors hover:bg-white disabled:opacity-50"
          >
            <GoogleGlyph />
            <span>
              {loadingGoogle
                ? "Menghubungkan Supabase Google..."
                : "Lanjutkan dengan Google"}
            </span>
          </button>

          {!supabaseReady && (
            <p className="font-mono text-[10px] text-[#8A909E]">
              Supabase Google OAuth aktif setelah NEXT_PUBLIC_SUPABASE_URL &amp;
              ANON_KEY diisi di .env.
            </p>
          )}

          {IS_DEV_MODE && (
            <div className="border border-white/[0.08] bg-[#07080A] p-4">
              <div className="mb-3 flex items-center justify-between font-mono text-[10px] text-[#8A909E]">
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
                  disabled={loadingDevPlan !== null || loadingGoogle}
                >
                  {loadingDevPlan === "PREMIUM" ? "..." : "Dev Premium"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleDevLogin("FREE")}
                  disabled={loadingDevPlan !== null || loadingGoogle}
                >
                  {loadingDevPlan === "FREE" ? "..." : "Dev Free"}
                </Button>
              </div>
            </div>
          )}

          <p className="pt-2 text-center font-mono text-[11px] text-[#8A909E]">
            {isLogin ? (
              <>
                Belum punya akun?{" "}
                <Link
                  href={`/register${nextPath !== "/dashboard" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
                  className="text-[#E6FF2A] hover:underline"
                >
                  Daftar
                </Link>
              </>
            ) : (
              <>
                Sudah punya akun?{" "}
                <Link
                  href={`/login${nextPath !== "/dashboard" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
                  className="text-[#E6FF2A] hover:underline"
                >
                  Masuk
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
