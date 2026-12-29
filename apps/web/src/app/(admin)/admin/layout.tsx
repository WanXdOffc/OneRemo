"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  FileText,
  HardDrive,
  Layers,
  LayoutGrid,
  Lock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  Sliders,
  Terminal,
  Users,
  X,
} from "lucide-react";
import { useAuthModal } from "@/components/auth/auth-modal-context";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";

interface AdminNavItem {
  href: string;
  label: string;
  code: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { href: "/admin", label: "Overview", code: "01", icon: LayoutGrid, exact: true },
  { href: "/admin/forge", label: "AI Code Forge", code: "02", icon: Terminal },
  { href: "/admin/catalog", label: "Katalog & Memori AI", code: "03", icon: Layers },
  { href: "/admin/users", label: "Users & Billing", code: "04", icon: Users },
  { href: "/admin/pricing", label: "Harga & Voucher", code: "05", icon: Sliders },
  { href: "/admin/moderation", label: "Moderasi Media", code: "06", icon: Shield },
  { href: "/admin/maintenance", label: "DB & Storage Cleaner", code: "07", icon: HardDrive },
  { href: "/admin/audit-logs", label: "Audit Log", code: "08", icon: FileText },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { openAuthModal } = useAuthModal();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isForgeRoute = pathname.startsWith("/admin/forge");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(isForgeRoute);

  useEffect(() => {
    setSidebarCollapsed(pathname.startsWith("/admin/forge"));
  }, [pathname]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07080A] text-[#F4F5F7]">
        <div className="border border-white/[0.08] bg-[#0F1115] px-8 py-6 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#E6FF2A]">
            ADMIN_GATE // VERIFYING CLEARANCE
          </p>
          <div className="mt-4 h-1 w-48 overflow-hidden bg-[#161921]">
            <div className="h-full w-1/2 animate-pulse bg-[#E6FF2A]" />
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user || user.role !== "ADMIN") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#07080A] px-4 text-[#F4F5F7]">
        <div className="w-full max-w-lg border border-white/[0.1] bg-[#0F1115] p-8">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-red-400">
              HTTP 403 // FORBIDDEN
            </span>
            <Lock className="h-4 w-4 text-red-400" />
          </div>
          <h1 className="font-brutal mt-6 text-3xl font-extrabold uppercase tracking-[-0.04em] text-[#F4F5F7]">
            Akses Khusus Admin.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#8A909E]">
            Halaman <code className="font-mono text-xs text-[#F4F5F7]">/admin</code>{" "}
            dilindungi RBAC ketat untuk akun ber-role{" "}
            <code className="font-mono text-xs text-[#E6FF2A]">ADMIN</code>.{" "}
            {user
              ? `Akun aktif Anda (${user.email}) saat ini ber-role ${user.role}.`
              : "Silakan masuk menggunakan akun Administrator terdaftar."}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {!isAuthenticated ? (
              <button
                type="button"
                onClick={() => openAuthModal({ tab: "login", nextPath: pathname })}
                className="inline-flex h-10 items-center bg-[#E6FF2A] px-5 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#07080A] hover:bg-[#D4F018]"
              >
                Masuk Akun Admin
              </button>
            ) : (
              <Link
                href="/dashboard"
                className="inline-flex h-10 items-center gap-2 bg-[#E6FF2A] px-5 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#07080A] hover:bg-[#D4F018]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali ke Dashboard
              </Link>
            )}
            <Link
              href="/"
              className="inline-flex h-10 items-center border border-white/[0.14] px-4 font-mono text-xs uppercase tracking-[0.1em] text-[#8A909E] hover:border-white/30 hover:text-white"
            >
              Homepage
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  return (
    <div className="flex min-h-screen bg-[#07080A] text-[#F4F5F7]">
      {/* Desktop Left Precision Sidebar (auto-collapses on /admin/forge) */}
      <aside
        className={cn(
          "hidden shrink-0 flex-col border-r border-white/[0.08] bg-[#0B0D11] transition-all duration-200 lg:flex",
          sidebarCollapsed ? "w-0 overflow-hidden border-r-0" : "w-60"
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-white/[0.08] px-4">
          <Link href="/admin" className="flex items-baseline gap-2">
            <span className="font-brutal text-base font-extrabold tracking-[-0.04em] text-[#F4F5F7]">
              ONEREMO
            </span>
            <span className="bg-[#E6FF2A] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[#07080A]">
              ADMIN
            </span>
          </Link>
          <span className="font-mono text-[9px] text-[#5C6270]">CMD_V1</span>
        </div>

        <nav className="flex-1 space-y-0.5 p-2.5">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "group relative flex items-center justify-between border px-3 py-2.5 transition-colors",
                  active
                    ? "border-[#E6FF2A]/60 bg-[#E6FF2A]/[0.08] text-[#E6FF2A]"
                    : "border-transparent text-[#8A909E] hover:border-white/[0.08] hover:bg-[#0F1115] hover:text-[#F4F5F7]"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em]">
                    {item.label}
                  </span>
                </span>
                <span className="font-mono-tabular text-[9px] opacity-55">
                  {item.code}
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/[0.08] p-3">
          <div className="border border-white/[0.08] bg-[#0F1115] p-2.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#8A909E]">
              OPERATOR AKTIF
            </p>
            <p className="mt-1 truncate text-xs font-semibold text-[#F4F5F7]">
              {user.name}
            </p>
            <p className="truncate font-mono text-[10px] text-[#8A909E]">
              {user.email}
            </p>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
            <Link
              href="/dashboard"
              className="flex h-8 items-center justify-center gap-1 border border-white/[0.1] bg-[#0F1115] font-mono text-[10px] uppercase tracking-[0.08em] text-[#8A909E] hover:border-white/25 hover:text-white"
            >
              <ArrowLeft className="h-3 w-3" />
              App
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-8 items-center justify-center gap-1 border border-white/[0.1] bg-[#0F1115] font-mono text-[10px] uppercase tracking-[0.08em] text-[#8A909E] hover:border-red-500/50 hover:text-red-300"
            >
              <LogOut className="h-3 w-3" />
              Keluar
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Command Header */}
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#07080A]/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              aria-label={sidebarCollapsed ? "Tampilkan Sidebar Admin" : "Sembunyikan Sidebar Admin"}
              title={sidebarCollapsed ? "Tampilkan Sidebar" : "Sembunyikan Sidebar"}
              className="hidden h-8 w-8 items-center justify-center border border-white/[0.12] bg-[#0F1115] text-[#8A909E] transition-colors hover:border-[#E6FF2A] hover:text-[#E6FF2A] lg:flex"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu Admin"
              className="flex h-8 w-8 items-center justify-center border border-white/[0.12] bg-[#0F1115] text-[#F4F5F7] lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8A909E]">
              COMMAND CENTER <span className="text-white/20">//</span>{" "}
              <span className="text-[#F4F5F7]">
                {ADMIN_NAV_ITEMS.find((i) =>
                  i.exact
                    ? pathname === i.href
                    : pathname === i.href || pathname.startsWith(`${i.href}/`)
                )?.label ?? "ADMIN"}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden border border-[#E6FF2A]/40 bg-[#E6FF2A]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#E6FF2A] sm:inline-block">
              RBAC: ADMIN
            </span>
            <Link
              href="/store"
              className="border border-white/[0.1] bg-[#0F1115] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#8A909E] hover:border-white/25 hover:text-white"
            >
              Store
            </Link>
          </div>
        </header>

        {/* Mobile Drawer Nav */}
        {mobileMenuOpen && (
          <div className="border-b border-white/[0.08] bg-[#0B0D11] p-3 lg:hidden">
            <div className="grid grid-cols-2 gap-1.5">
              {ADMIN_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.exact
                  ? pathname === item.href
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-2 border px-2.5 py-2 font-mono text-[10px] uppercase tracking-[0.06em]",
                      active
                        ? "border-[#E6FF2A] bg-[#E6FF2A]/10 text-[#E6FF2A]"
                        : "border-white/[0.08] bg-[#0F1115] text-[#8A909E]"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
