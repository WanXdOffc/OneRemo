"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";

function AuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const { loginWithToken } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function completeAuth() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        if (active) setError("Konfigurasi Supabase belum tersedia.");
        return;
      }

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        if (active) {
          setError(
            sessionError?.message ||
              "Sesi OAuth Google tidak ditemukan. Silakan ulangi login."
          );
        }
        return;
      }

      try {
        const res = await api.auth.googleLogin(session.access_token);
        await loginWithToken(res.access_token, res.user);
        if (active) {
          router.replace(nextPath);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memverifikasi token Google ke backend API."
          );
        }
      }
    }

    void completeAuth();
    return () => {
      active = false;
    };
  }, [loginWithToken, nextPath, router]);

  if (error) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-border bg-surface p-8 text-center shadow-sm">
        <h1 className="font-display text-xl font-bold text-foreground">
          Autentikasi Google Gagal
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{error}</p>
        <Button asChild className="mt-6">
          <Link href="/login">Kembali ke Login</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center text-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-accent" />
      <p className="mt-4 font-display text-base font-semibold text-foreground">
        Menyelesaikan login Google...
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Menyinkronkan sesi Supabase dengan OneRemo API.
      </p>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Suspense
        fallback={
          <div className="text-xs text-muted-foreground">Memproses...</div>
        }
      >
        <AuthCallbackInner />
      </Suspense>
    </div>
  );
}
