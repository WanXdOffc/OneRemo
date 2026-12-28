import { useMemo } from "react";

// Editorial & Luxury Serif
import { loadFont as loadBodoniModa } from "@remotion/google-fonts/BodoniModa";
import { loadFont as loadCormorantGaramond } from "@remotion/google-fonts/CormorantGaramond";
import { loadFont as loadDMSerifDisplay } from "@remotion/google-fonts/DMSerifDisplay";
import { loadFont as loadInstrumentSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadPlayfairDisplay } from "@remotion/google-fonts/PlayfairDisplay";

// Clean UI & Modern Sans
import { loadFont as loadDMSans } from "@remotion/google-fonts/DMSans";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadManrope } from "@remotion/google-fonts/Manrope";
import { loadFont as loadOutfit } from "@remotion/google-fonts/Outfit";
import { loadFont as loadPlusJakartaSans } from "@remotion/google-fonts/PlusJakartaSans";
import { loadFont as loadPoppins } from "@remotion/google-fonts/Poppins";

// Bold Display, Kinetic & Promo
import { loadFont as loadAnton } from "@remotion/google-fonts/Anton";
import { loadFont as loadArchivoBlack } from "@remotion/google-fonts/ArchivoBlack";
import { loadFont as loadBebasNeue } from "@remotion/google-fonts/BebasNeue";
import { loadFont as loadBricolageGrotesque } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";
import { loadFont as loadOswald } from "@remotion/google-fonts/Oswald";
import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { loadFont as loadSyne } from "@remotion/google-fonts/Syne";
import { loadFont as loadUnbounded } from "@remotion/google-fonts/Unbounded";

// Handwritten, Scrapbook & Polaroid
import { loadFont as loadCaveat } from "@remotion/google-fonts/Caveat";
import { loadFont as loadDancingScript } from "@remotion/google-fonts/DancingScript";
import { loadFont as loadHomemadeApple } from "@remotion/google-fonts/HomemadeApple";
import { loadFont as loadReenieBeanie } from "@remotion/google-fonts/ReenieBeanie";
import { loadFont as loadSatisfy } from "@remotion/google-fonts/Satisfy";
import { loadFont as loadShadowsIntoLight } from "@remotion/google-fonts/ShadowsIntoLight";

// Tech, Coding, HUD & Cyber
import { loadFont as loadFiraCode } from "@remotion/google-fonts/FiraCode";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadOrbitron } from "@remotion/google-fonts/Orbitron";
import { loadFont as loadSilkscreen } from "@remotion/google-fonts/Silkscreen";
import { loadFont as loadSpaceMono } from "@remotion/google-fonts/SpaceMono";
import { loadFont as loadVT323 } from "@remotion/google-fonts/VT323";

import type { CuratedFont } from "../schema";

export type FontCategoryId =
  | "editorial_serif"
  | "modern_sans"
  | "bold_display"
  | "handwritten"
  | "tech_mono";

export interface FontCategoryGroup {
  id: FontCategoryId;
  label: string;
  fonts: readonly CuratedFont[];
}

export const CURATED_FONT_GROUPS: readonly FontCategoryGroup[] = [
  {
    id: "editorial_serif",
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
    id: "modern_sans",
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
    id: "bold_display",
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
    id: "handwritten",
    label: "Handwritten, Scrapbook & Polaroid",
    fonts: [
      "Caveat",
      "Reenie Beanie",
      "Shadows Into Light",
      "Homemade Apple",
      "Dancing Script",
      "Satisfy",
    ],
  },
  {
    id: "tech_mono",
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
] as const;

export const ALL_CURATED_FONTS: readonly CuratedFont[] = CURATED_FONT_GROUPS.flatMap(
  (g) => g.fonts
);

const FALLBACK_STACK: Record<CuratedFont, string> = {
  // Editorial & Luxury Serif
  "Playfair Display": '"Playfair Display", Georgia, serif',
  "Instrument Serif": '"Instrument Serif", Georgia, serif',
  "Cormorant Garamond": '"Cormorant Garamond", Georgia, serif',
  "DM Serif Display": '"DM Serif Display", Georgia, serif',
  "Bodoni Moda": '"Bodoni Moda", Georgia, serif',

  // Clean UI & Modern Sans
  "Plus Jakarta Sans": '"Plus Jakarta Sans", sans-serif',
  Inter: '"Inter", sans-serif',
  "DM Sans": '"DM Sans", sans-serif',
  Outfit: '"Outfit", sans-serif',
  Manrope: '"Manrope", sans-serif',
  Poppins: '"Poppins", sans-serif',

  // Bold Display, Kinetic & Promo
  Syne: '"Syne", sans-serif',
  "Space Grotesk": '"Space Grotesk", sans-serif',
  "Bricolage Grotesque": '"Bricolage Grotesque", sans-serif',
  Unbounded: '"Unbounded", sans-serif',
  Anton: '"Anton", Impact, sans-serif',
  "Bebas Neue": '"Bebas Neue", Impact, sans-serif',
  Oswald: '"Oswald", sans-serif',
  "Archivo Black": '"Archivo Black", Impact, sans-serif',
  Montserrat: '"Montserrat", sans-serif',

  // Handwritten, Scrapbook & Polaroid
  Caveat: '"Caveat", cursive',
  "Reenie Beanie": '"Reenie Beanie", cursive',
  "Shadows Into Light": '"Shadows Into Light", cursive',
  "Homemade Apple": '"Homemade Apple", cursive',
  "Dancing Script": '"Dancing Script", cursive',
  Satisfy: '"Satisfy", cursive',

  // Tech, Coding, HUD & Cyber
  "JetBrains Mono": '"JetBrains Mono", ui-monospace, monospace',
  "Space Mono": '"Space Mono", ui-monospace, monospace',
  "Fira Code": '"Fira Code", ui-monospace, monospace',
  Orbitron: '"Orbitron", sans-serif',
  Silkscreen: '"Silkscreen", ui-monospace, monospace',
  VT323: '"VT323", ui-monospace, monospace',
};

const loadedFontFamilyCache = new Map<CuratedFont, string>();

/**
 * On-demand Google Font loader powered by `@remotion/google-fonts`.
 * Loads only the requested font once and caches the resolved CSS fontFamily.
 */
export function loadCuratedFont(font: CuratedFont): string {
  if (typeof window === "undefined") {
    return FALLBACK_STACK[font] ?? '"Plus Jakarta Sans", sans-serif';
  }
  const cached = loadedFontFamilyCache.get(font);
  if (cached) {
    return cached;
  }

  let family = FALLBACK_STACK[font] ?? '"Plus Jakarta Sans", sans-serif';
  try {
    switch (font) {
      // Editorial & Luxury Serif
      case "Playfair Display":
        family = loadPlayfairDisplay("normal", {
          weights: ["400", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Instrument Serif":
        family = loadInstrumentSerif("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Cormorant Garamond":
        family = loadCormorantGaramond("normal", {
          weights: ["400", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "DM Serif Display":
        family = loadDMSerifDisplay("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Bodoni Moda":
        family = loadBodoniModa("normal", {
          weights: ["400", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;

      // Clean UI & Modern Sans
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
      case "DM Sans":
        family = loadDMSans("normal", {
          weights: ["400", "500", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Outfit":
        family = loadOutfit("normal", {
          weights: ["400", "600", "700", "800"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Manrope":
        family = loadManrope("normal", {
          weights: ["400", "600", "700", "800"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Poppins":
        family = loadPoppins("normal", {
          weights: ["400", "600", "700", "800"],
          subsets: ["latin"],
        }).fontFamily;
        break;

      // Bold Display, Kinetic & Promo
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
      case "Bricolage Grotesque":
        family = loadBricolageGrotesque("normal", {
          weights: ["400", "600", "700", "800"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Unbounded":
        family = loadUnbounded("normal", {
          weights: ["400", "600", "700", "800"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Anton":
        family = loadAnton("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Bebas Neue":
        family = loadBebasNeue("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Oswald":
        family = loadOswald("normal", {
          weights: ["400", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Archivo Black":
        family = loadArchivoBlack("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Montserrat":
        family = loadMontserrat("normal", {
          weights: ["400", "600", "700", "800"],
          subsets: ["latin"],
        }).fontFamily;
        break;

      // Handwritten, Scrapbook & Polaroid
      case "Caveat":
        family = loadCaveat("normal", {
          weights: ["400", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Reenie Beanie":
        family = loadReenieBeanie("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Shadows Into Light":
        family = loadShadowsIntoLight("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Homemade Apple":
        family = loadHomemadeApple("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Dancing Script":
        family = loadDancingScript("normal", {
          weights: ["400", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Satisfy":
        family = loadSatisfy("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;

      // Tech, Coding, HUD & Cyber
      case "JetBrains Mono":
        family = loadJetBrainsMono("normal", {
          weights: ["400", "500", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Space Mono":
        family = loadSpaceMono("normal", {
          weights: ["400", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Fira Code":
        family = loadFiraCode("normal", {
          weights: ["400", "500", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Orbitron":
        family = loadOrbitron("normal", {
          weights: ["500", "700", "800"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Silkscreen":
        family = loadSilkscreen("normal", {
          weights: ["400", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "VT323":
        family = loadVT323("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
    }
  } catch {
    family = FALLBACK_STACK[font] ?? '"Plus Jakarta Sans", sans-serif';
  }

  loadedFontFamilyCache.set(font, family);
  return family;
}

export function useCuratedFont(font: CuratedFont): string {
  return useMemo(() => loadCuratedFont(font), [font]);
}
