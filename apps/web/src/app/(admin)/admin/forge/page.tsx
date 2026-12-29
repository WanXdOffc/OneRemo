"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, Terminal } from "lucide-react";

export default function AdminCodeForgePage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E6FF2A]">
          02 // REM-ENGINE COMPILER
        </p>
        <h1 className="font-brutal mt-2 text-3xl font-extrabold uppercase tracking-[-0.04em] text-[#F4F5F7]">
          AI Code Forge.
        </h1>
      </div>

      <div className="border border-white/[0.08] bg-[#0F1115] p-8">
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#E6FF2A]/40 bg-[#E6FF2A]/10 text-[#E6FF2A]">
            <Terminal className="h-5 w-5" />
          </div>
          <div className="space-y-3">
            <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#E6FF2A]">
              READY FOR PROMPT 4 // CODE-TO-BLUEPRINT FORGE
            </p>
            <p className="max-w-2xl text-sm leading-relaxed text-[#8A909E]">
              Slot navigasi ini telah terhubung dengan proteksi RBAC{" "}
              <code className="font-mono text-xs text-[#F4F5F7]">ADMIN</code>{" "}
              untuk pengembangan Admin AI Code Forge (synthesizer modul Remotion
              dan publikasi langsung ke Katalog Store).
            </p>
            <div className="pt-2">
              <Link
                href="/admin/catalog"
                className="inline-flex h-9 items-center gap-2 border border-white/[0.14] bg-[#07080A] px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-[#F4F5F7] hover:border-[#E6FF2A] hover:text-[#E6FF2A]"
              >
                Kelola Katalog &amp; Memori AI
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
