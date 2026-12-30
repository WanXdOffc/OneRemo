"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { CuratedFont } from "@oneremo/remotion/schema";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export const CURATED_FONT_GROUPS: { label: string; fonts: CuratedFont[] }[] = [
  {
    label: "Editorial & Luxury Serif",
    fonts: [
      "Playfair Display",
      "Instrument Serif",
      "Cormorant Garamond",
      "DM Serif Display",
      "Bodoni Moda",
    ],
  },
  {
    label: "Clean UI & Modern Sans",
    fonts: [
      "Plus Jakarta Sans",
      "Inter",
      "DM Sans",
      "Outfit",
      "Manrope",
      "Poppins",
    ],
  },
  {
    label: "Bold Display, Kinetic & Promo",
    fonts: [
      "Syne",
      "Space Grotesk",
      "Bricolage Grotesque",
      "Unbounded",
      "Anton",
      "Bebas Neue",
      "Oswald",
      "Archivo Black",
      "Montserrat",
    ],
  },
  {
    label: "Handwritten, Scrapbook & Polaroid",
    fonts: [
      "Caveat",
      "Reenie Beanie",
      "Shadows Into Light",
      "Homemade Apple",
      "Dancing Script",
      "Satisfy",
      "Allura",
      "Sacramento",
    ],
  },
  {
    label: "Tech, Coding, HUD & Cyber",
    fonts: [
      "JetBrains Mono",
      "Space Mono",
      "Fira Code",
      "Orbitron",
      "Silkscreen",
      "VT323",
    ],
  },
  {
    label: "Retro Bubble & Groovy Serif",
    fonts: [
      "Fraunces",
      "Shrikhand",
      "Berkshire Swash",
      "Lobster",
      "Pacifico",
      "Fredoka",
      "Titan One",
      "Modak",
      "Bagel Fat One",
      "Lilita One",
    ],
  },
  {
    label: "Comic, Stamp & Impact Bold",
    fonts: [
      "Bangers",
      "Bungee",
      "Rubik Mono One",
      "Black Ops One",
      "Staatliches",
      "Permanent Marker",
      "Rock Salt",
      "Special Elite",
      "Luckiest Guy",
    ],
  },
  {
    label: "Expressive Serif Italic & Magazine",
    fonts: [
      "Lora",
      "Merriweather",
      "Libre Baskerville",
      "Abril Fatface",
      "Yeseva One",
      "Newsreader",
    ],
  },
  {
    label: "Clean Geometric & Modern Kinetic",
    fonts: ["Sora", "Archivo", "Lexend", "Rubik", "Kanit"],
  },
];

const GOOGLE_FONTS_LINK_ID = "oneremo-curated-fonts-preview";

function ensurePreviewFontsStylesheet(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(GOOGLE_FONTS_LINK_ID)) return;

  const families = CURATED_FONT_GROUPS.flatMap((g) => g.fonts)
    .map((f) => `family=${encodeURIComponent(f).replace(/%20/g, "+")}`)
    .join("&");

  const link = document.createElement("link");
  link.id = GOOGLE_FONTS_LINK_ID;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
  document.head.appendChild(link);
}

export interface CuratedFontPickerProps {
  value: CuratedFont;
  onChange: (font: CuratedFont) => void;
  label?: string;
  compact?: boolean;
}

export function CuratedFontPicker({
  value,
  onChange,
  label,
  compact = false,
}: CuratedFontPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    ensurePreviewFontsStylesheet();
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CURATED_FONT_GROUPS;
    return CURATED_FONT_GROUPS.map((g) => ({
      ...g,
      fonts: g.fonts.filter(
        (f) => f.toLowerCase().includes(q) || g.label.toLowerCase().includes(q)
      ),
    })).filter((g) => g.fonts.length > 0);
  }, [query]);

  return (
    <div ref={rootRef} className="relative space-y-1">
      {label && (
        <span className="block font-mono text-[9px] uppercase tracking-[0.1em] text-[#7C8394]">
          {label}
        </span>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "flex w-full items-center justify-between gap-2 border border-[#232732] bg-[#12141A] text-left text-[#ECEEF2] transition-colors hover:border-[#E6FF2A]/60 focus:border-[#E6FF2A] focus:outline-none",
          compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-1.5 text-xs"
        )}
      >
        <span
          className="truncate"
          style={{ fontFamily: `"${value}", sans-serif` }}
        >
          {value}
        </span>
        <ChevronDown
          className={cn(
            "h-3 w-3 shrink-0 text-[#7C8394] transition-transform",
            open && "rotate-180 text-[#E6FF2A]"
          )}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 flex max-h-72 flex-col border border-[#2E3342] bg-[#0B0C0F] shadow-2xl">
          <div className="flex items-center gap-1.5 border-b border-[#232732] bg-[#12141A] px-2 py-1.5">
            <Search className="h-3 w-3 shrink-0 text-[#7C8394]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari 64 font..."
              autoFocus
              className="w-full bg-transparent text-[11px] text-[#ECEEF2] placeholder:text-[#7C8394] focus:outline-none"
            />
          </div>

          <div className="studio-scroll flex-1 overflow-y-auto p-1">
            {filteredGroups.length === 0 ? (
              <p className="px-2 py-3 text-center font-mono text-[10px] text-[#7C8394]">
                Font tidak ditemukan.
              </p>
            ) : (
              filteredGroups.map((group) => (
                <div key={group.label} className="mb-1.5 last:mb-0">
                  <div className="px-2 py-1 font-mono text-[8px] font-semibold uppercase tracking-[0.12em] text-[#7C8394]">
                    {group.label}
                  </div>
                  <div className="space-y-0.5">
                    {group.fonts.map((font) => {
                      const active = font === value;
                      return (
                        <button
                          key={font}
                          type="button"
                          onClick={() => {
                            onChange(font);
                            setOpen(false);
                            setQuery("");
                          }}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left transition-colors",
                            active
                              ? "bg-[#1A1E28] text-[#E6FF2A]"
                              : "text-[#ECEEF2] hover:bg-[#161920]"
                          )}
                        >
                          <span
                            className="truncate text-[13px] leading-tight"
                            style={{ fontFamily: `"${font}", sans-serif` }}
                          >
                            {font}
                          </span>
                          {active && <Check className="h-3 w-3 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
