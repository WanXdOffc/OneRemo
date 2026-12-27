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
      <div
        className={
          dark
            ? "flex min-h-screen flex-col items-center justify-center bg-[#0D0E11] text-[#9499A6]"
            : "flex min-h-screen flex-col items-center justify-center bg-background text-muted-foreground"
        }
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-current/25 border-t-[#FF4D2D]" />
        <p className="mt-3 text-xs font-medium">
          {isLoading ? "Memeriksa sesi login..." : "Mengarahkan ke halaman login..."}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
