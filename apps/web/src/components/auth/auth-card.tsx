"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Crown, Sparkles, Terminal, User } from "lucide-react";
import { IS_DEV_MODE, type PlanType } from "@/lib/api";
import {
  isSupabaseConfigured,
  startSupabaseGoogleSignIn,
} from "@/lib/supabase";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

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
          : "Gagal menjalankan dev-login. Pastikan backend FastAPI aktif di port 8000."
      );
      setLoadingDevPlan(null);
    }
  };

  const isLogin = mode === "login";

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-16">
      <Link href="/" className="mb-8 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#141413] text-[#F8F7F4]">
          <span className="font-display text-sm font-bold">1R</span>
        </div>
        <span className="font-display text-xl font-bold text-foreground">
          OneRemo
        </span>
      </Link>

      <Card className="w-full shadow-md">
        <CardHeader className="space-y-2 text-center">
          <div className="flex justify-center">
            <Badge variant="muted" className="gap-1">
              <Sparkles className="h-3 w-3 text-accent" />
              {isLogin ? "MASUK KE STUDIO" : "BUAT AKUN BARU"}
            </Badge>
          </div>
          <CardTitle className="text-2xl">
            {isLogin ? "Selamat Datang Kembali" : "Daftar Akun OneRemo"}
          </CardTitle>
          <CardDescription>
            {isLogin
              ? "Lanjutkan mengedit template 60fps, kelola proyek, dan ekspor MP4 Anda."
              : "Mulai gratis dengan akun Google. Beli template satuan atau aktifkan AI Studio kapan saja."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Primary Google Auth via Supabase */}
          <div className="space-y-2">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full justify-center border-[#D8D5CD] bg-white font-semibold text-[#141413] hover:bg-[#F3F1EC]"
              onClick={handleGoogleSignIn}
              disabled={loadingGoogle || loadingDevPlan !== null}
            >
              <GoogleGlyph />
              {loadingGoogle
                ? "Menghubungkan ke Supabase Google..."
                : "Continue with Google"}
            </Button>

            {!supabaseReady && (
              <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
                Supabase Google OAuth siap dipakai setelah{" "}
                <code className="font-mono text-[10px]">
                  NEXT_PUBLIC_SUPABASE_URL
                </code>{" "}
                &amp;{" "}
                <code className="font-mono text-[10px]">
                  NEXT_PUBLIC_SUPABASE_ANON_KEY
                </code>{" "}
                diisi di <code className="font-mono text-[10px]">.env</code>.
              </p>
            )}
          </div>

          {/* Development Mode Quick Login (Strictly gated by NEXT_PUBLIC_DEV_MODE=true) */}
          {IS_DEV_MODE && (
            <>
              <div className="relative flex items-center py-1">
                <Separator className="flex-1" />
                <span className="px-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  DEV QUICK LOGIN
                </span>
                <Separator className="flex-1" />
              </div>

              <div className="rounded-xl border border-dashed border-accent/40 bg-accent/[0.04] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Terminal className="h-3.5 w-3.5 text-accent" />
                    Mode Development Aktif
                  </span>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    NEXT_PUBLIC_DEV_MODE=true
                  </Badge>
                </div>
                <p className="mb-3 text-[11px] leading-relaxed text-muted-foreground">
                  Masuk instan via{" "}
                  <code className="font-mono text-[10px]">
                    POST /api/auth/dev-login
                  </code>{" "}
                  dengan 5 template Store langsung tersedia di Dashboard.
                </p>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleDevLogin("PREMIUM")}
                    disabled={loadingDevPlan !== null || loadingGoogle}
                    className="w-full"
                  >
                    <Crown className="h-3.5 w-3.5" />
                    {loadingDevPlan === "PREMIUM"
                      ? "Masuk..."
                      : "Quick Dev Premium"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleDevLogin("FREE")}
                    disabled={loadingDevPlan !== null || loadingGoogle}
                    className="w-full"
                  >
                    <User className="h-3.5 w-3.5" />
                    {loadingDevPlan === "FREE" ? "Masuk..." : "Quick Dev Free"}
                  </Button>
                </div>
              </div>
            </>
          )}

          <p className="pt-2 text-center text-xs text-muted-foreground">
            {isLogin ? (
              <>
                Belum punya akun?{" "}
                <Link
                  href={`/register${nextPath !== "/dashboard" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
                  className="font-semibold text-secondary hover:underline"
                >
                  Daftar sekarang
                </Link>
              </>
            ) : (
              <>
                Sudah punya akun?{" "}
                <Link
                  href={`/login${nextPath !== "/dashboard" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
                  className="font-semibold text-secondary hover:underline"
                >
                  Login di sini
                </Link>
              </>
            )}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
