import React from "react";
import Link from "next/link";

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#141413] text-[#F8F7F4]">
              <span className="font-display text-xs font-bold">1R</span>
            </div>
            <span className="font-display text-base font-bold text-foreground">
              OneRemo Motion Studio
            </span>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
            Marketplace & AI Studio untuk template motion graphics 9:16 & 1:1
            60fps berbasis Remotion. Edit langsung di browser, ekspor MP4 siap
            unggah untuk TikTok, Reels, dan Shorts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
          <Link href="/store" className="hover:text-foreground">
            Template Store
          </Link>
          <Link href="/pricing" className="hover:text-foreground">
            Harga & Paket
          </Link>
          <Link href="/dashboard" className="hover:text-foreground">
            Dashboard
          </Link>
          <Link href="/login" className="hover:text-foreground">
            Login
          </Link>
        </div>
      </div>

      <div className="border-t border-border/70 py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} OneRemo. Built with Remotion 60fps & FastAPI.
      </div>
    </footer>
  );
}
