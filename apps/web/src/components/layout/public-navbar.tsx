"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Crown, LayoutDashboard, LogOut, Sparkles } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/store", label: "Store" },
  { href: "/create", label: "AI Studio" },
  { href: "/pricing", label: "Pricing" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/billing", label: "Billing" },
];

export function PublicNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex items-center gap-8">
          <Link href="/" className="group flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#141413] text-[#F8F7F4] transition-transform group-hover:scale-105">
              <span className="font-display text-sm font-bold tracking-tight">
                1R
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-lg font-bold tracking-tight text-foreground">
                OneRemo
              </span>
              <span className="font-mono-tabular hidden rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground sm:inline-block">
                60FPS
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Auth Actions */}
        <div className="flex items-center gap-2.5">
          {isLoading ? (
            <div className="h-9 w-32 animate-pulse rounded-md bg-muted" />
          ) : isAuthenticated && user ? (
            <>
              <div className="hidden items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 sm:flex">
                {user.plan === "PREMIUM" ? (
                  <Badge variant="default" className="gap-1 px-2 py-0 text-[10px]">
                    <Crown className="h-2.5 w-2.5" />
                    PREMIUM
                  </Badge>
                ) : (
                  <Badge variant="muted" className="px-2 py-0 text-[10px]">
                    FREE
                  </Badge>
                )}
                <span className="font-mono-tabular text-xs font-medium text-foreground">
                  {user.render_quota_left} render
                </span>
              </div>

              <Button asChild size="sm" variant="dark">
                <Link href="/dashboard">
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  Dashboard
                </Link>
              </Button>

              <Button
                type="button"
                size="icon"
                variant="outline"
                onClick={handleLogout}
                title="Keluar"
                aria-label="Keluar"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Login</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register">
                  <Sparkles className="h-3.5 w-3.5" />
                  Sign Up
                </Link>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Mobile Nav Strip */}
      <div className="flex items-center justify-center gap-2 border-t border-border/70 px-4 py-1.5 md:hidden">
        {NAV_LINKS.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium",
                active
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground"
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
