import React from "react";
import Link from "next/link";

export function PublicFooter() {
  return (
    <footer className="border-t border-white/[0.08] bg-[#07080A]">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-12 sm:px-6 md:flex-row md:items-end md:justify-between lg:px-8">
        <div className="space-y-3">
          <div className="flex items-baseline gap-2.5">
            <span className="font-brutal text-xl font-extrabold tracking-tight text-[#F4F5F7]">
              ONEREMO
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E6FF2A]">
              MOTION ENGINE // 60FPS
            </span>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-[#8A909E]">
            Dark Brutalist-Editorial Motion Studio berbasis Remotion. Beli
            template satuan, edit real-time di browser, atau generate blueprint
            melalui AI Studio — ekspor MP4 1080p 60fps siap tayang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 font-mono text-[11px] uppercase tracking-[0.1em] text-[#8A909E]">
          <Link href="/store" className="hover:text-[#E6FF2A]">
            Katalog
          </Link>
          <Link href="/#leaderboard" className="hover:text-[#E6FF2A]">
            Leaderboard
          </Link>
          <Link href="/#tutorial" className="hover:text-[#E6FF2A]">
            Tutorial
          </Link>
          <Link href="/pricing" className="hover:text-[#E6FF2A]">
            Harga
          </Link>
          <Link href="/create" className="hover:text-[#E6FF2A]">
            AI Studio
          </Link>
        </div>
      </div>

      <div className="border-t border-white/[0.06] px-4 py-4">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#5C6270] sm:flex-row">
          <span>© {new Date().getFullYear()} ONEREMO STUDIO</span>
          <span>1080×1920 · CFR 60.00 FPS · H.264 MP4</span>
        </div>
      </div>
    </footer>
  );
}
