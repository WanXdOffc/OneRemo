import { useMemo } from "react";
import { loadFont as loadBricolageGrotesque } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as loadInstrumentSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";
import { loadFont as loadPlayfairDisplay } from "@remotion/google-fonts/PlayfairDisplay";
import { loadFont as loadPlusJakartaSans } from "@remotion/google-fonts/PlusJakartaSans";
import { loadFont as loadPoppins } from "@remotion/google-fonts/Poppins";
import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { loadFont as loadSyne } from "@remotion/google-fonts/Syne";
import type { CuratedFont } from "../schema";

const loadedFontFamilyCache = new Map<CuratedFont, string>();

const FALLBACK_STACK: Record<CuratedFont, string> = {
  "Plus Jakarta Sans": '"Plus Jakarta Sans", sans-serif',
  Inter: '"Inter", sans-serif',
  Syne: '"Syne", sans-serif',
  "Space Grotesk": '"Space Grotesk", sans-serif',
  "Playfair Display": '"Playfair Display", Georgia, serif',
  Montserrat: '"Montserrat", sans-serif',
  "Bricolage Grotesque": '"Bricolage Grotesque", sans-serif',
  "JetBrains Mono": '"JetBrains Mono", ui-monospace, monospace',
  "Instrument Serif": '"Instrument Serif", Georgia, serif',
  Poppins: '"Poppins", sans-serif',
};

export function loadCuratedFont(font: CuratedFont): string {
  if (typeof window === "undefined") {
    return FALLBACK_STACK[font];
  }
  const cached = loadedFontFamilyCache.get(font);
  if (cached) {
    return cached;
  }

  let family = FALLBACK_STACK[font];
  try {
    switch (font) {
      case "Plus Jakarta Sans":
        family = loadPlusJakartaSans("normal", {
          weights: ["400", "600", "700", "800"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Inter":
        family = loadInter("normal", {
          weights: ["400", "500", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Syne":
        family = loadSyne("normal", {
          weights: ["500", "700", "800"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Space Grotesk":
        family = loadSpaceGrotesk("normal", {
          weights: ["400", "500", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Playfair Display":
        family = loadPlayfairDisplay("normal", {
          weights: ["400", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Montserrat":
        family = loadMontserrat("normal", {
          weights: ["400", "600", "700", "800"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Bricolage Grotesque":
        family = loadBricolageGrotesque("normal", {
          weights: ["400", "600", "700", "800"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "JetBrains Mono":
        family = loadJetBrainsMono("normal", {
          weights: ["400", "500", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Instrument Serif":
        family = loadInstrumentSerif("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Poppins":
        family = loadPoppins("normal", {
          weights: ["400", "600", "700", "800"],
          subsets: ["latin"],
        }).fontFamily;
        break;
    }
  } catch {
    family = FALLBACK_STACK[font];
  }

  loadedFontFamilyCache.set(font, family);
  return family;
}

export function useCuratedFont(font: CuratedFont): string {
  return useMemo(() => loadCuratedFont(font), [font]);
}
