"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";

export function AuthGuard({
  children,
  dark = false,
}: {
  children: React.ReactNode;
  dark?: boolean;
}) {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const next = encodeURIComponent(pathname || "/dashboard");
      router.replace(`/login?next=${next}`);
    }
  }, [isAuthenticated, isLoading, pathname, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#07080A] text-[#8A909E]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/15 border-t-[#E6FF2A]" />
        <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.1em]">
          {isLoading ? "Memeriksa sesi login..." : "Mengarahkan ke halaman login..."}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
