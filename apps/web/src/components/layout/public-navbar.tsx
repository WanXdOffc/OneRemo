"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUpRight, Lock, LogOut } from "lucide-react";
import { useAuthModal } from "@/components/auth/auth-modal-context";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";

const PUBLIC_NAV_LINKS = [
  { href: "/store", homeAnchor: "/#katalog", label: "Katalog" },
  { href: "/#leaderboard", homeAnchor: "/#leaderboard", label: "Leaderboard" },
  { href: "/#tutorial", homeAnchor: "/#tutorial", label: "Tutorial" },
  { href: "/pricing", homeAnchor: "/pricing", label: "Harga" },
];

export function PublicNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { openAuthModal } = useAuthModal();

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#07080A]/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Sharp Typographic Wordmark */}
        <Link href="/" className="group flex items-baseline gap-2.5">
          <span className="font-brutal text-lg font-extrabold tracking-[-0.04em] text-[#F4F5F7] transition-colors group-hover:text-[#E6FF2A]">
            ONEREMO
          </span>
          <span className="font-mono-tabular hidden text-[10px] font-medium tracking-[0.14em] text-[#8A909E] sm:inline">
            // 60FPS
          </span>
        </Link>

        {/* Primary Navigation Links */}
        <nav className="hidden items-center gap-7 md:flex">
          {PUBLIC_NAV_LINKS.map((item) => {
            const targetHref =
              pathname === "/" ? item.homeAnchor : item.href;
            const active =
              item.href !== "/#leaderboard" &&
              item.href !== "/#tutorial" &&
              (pathname === item.href || pathname.startsWith(`${item.href}/`));

            return (
              <Link
                key={item.label}
                href={targetHref}
                className={cn(
                  "font-mono text-[11px] font-medium uppercase tracking-[0.12em] transition-colors",
                  active
                    ? "text-[#E6FF2A]"
                    : "text-[#8A909E] hover:text-[#F4F5F7]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
          {isAuthenticated && (
            <Link
              href="/create"
              className={cn(
                "font-mono text-[11px] font-medium uppercase tracking-[0.12em] transition-colors",
                pathname === "/create"
                  ? "text-[#E6FF2A]"
                  : "text-[#8A909E] hover:text-[#F4F5F7]"
              )}
            >
              AI Studio
            </Link>
          )}
          {isAuthenticated && user?.role === "ADMIN" && (
            <Link
              href="/admin"
              className={cn(
                "inline-flex items-center gap-1.5 border border-white/[0.1] bg-[#0F1115] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors",
                pathname.startsWith("/admin")
                  ? "border-[#E6FF2A] text-[#E6FF2A]"
                  : "text-[#8A909E] hover:border-white/25 hover:text-[#F4F5F7]"
              )}
            >
              <Lock className="h-2.5 w-2.5" />
              Admin Panel
            </Link>
          )}
        </nav>

        {/* Minimal Right Action */}
        <div className="flex items-center gap-2.5">
          {isLoading ? (
            <div className="h-8 w-20 animate-pulse bg-[#14171E]" />
          ) : isAuthenticated && user ? (
            <>
              <Link
                href="/billing"
                className="font-mono-tabular hidden items-center gap-2 border border-white/[0.08] bg-[#0F1115] px-2.5 py-1.5 text-[10px] tracking-[0.08em] text-[#D7DAE2] transition-colors hover:border-white/25 sm:inline-flex"
              >
                <span
                  className={
                    user.plan === "PREMIUM" ? "text-[#E6FF2A]" : "text-[#8A909E]"
                  }
                >
                  {user.plan}
                </span>
                <span className="text-white/20">/</span>
                <span>{user.render_quota_left} RND</span>
              </Link>

              <Link
                href="/dashboard"
                className="inline-flex h-9 items-center gap-1.5 bg-[#E6FF2A] px-3.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#07080A] transition-colors hover:bg-[#D4F018]"
              >
                <span>Dashboard</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                title="Keluar"
                aria-label="Keluar"
                className="flex h-9 w-9 items-center justify-center border border-white/[0.1] bg-[#0F1115] text-[#8A909E] transition-colors hover:border-white/25 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() =>
                openAuthModal({
                  tab: "login",
                  nextPath: pathname === "/" ? "/dashboard" : pathname,
                })
              }
              className="inline-flex h-9 items-center border border-white/25 bg-transparent px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F4F5F7] transition-all hover:border-[#E6FF2A] hover:bg-[#E6FF2A] hover:text-[#07080A]"
            >
              Masuk
            </button>
          )}
        </div>
      </div>

      {/* Mobile Nav Strip */}
      <div className="flex items-center justify-center gap-5 border-t border-white/[0.06] px-4 py-2 md:hidden">
        {PUBLIC_NAV_LINKS.map((item) => (
          <Link
            key={item.label}
            href={pathname === "/" ? item.homeAnchor : item.href}
            className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A909E] hover:text-white"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </header>
  );
}
