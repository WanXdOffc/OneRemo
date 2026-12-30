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
import { loadFont as loadAllura } from "@remotion/google-fonts/Allura";
import { loadFont as loadCaveat } from "@remotion/google-fonts/Caveat";
import { loadFont as loadDancingScript } from "@remotion/google-fonts/DancingScript";
import { loadFont as loadHomemadeApple } from "@remotion/google-fonts/HomemadeApple";
import { loadFont as loadReenieBeanie } from "@remotion/google-fonts/ReenieBeanie";
import { loadFont as loadSacramento } from "@remotion/google-fonts/Sacramento";
import { loadFont as loadSatisfy } from "@remotion/google-fonts/Satisfy";
import { loadFont as loadShadowsIntoLight } from "@remotion/google-fonts/ShadowsIntoLight";

// Tech, Coding, HUD & Cyber
import { loadFont as loadFiraCode } from "@remotion/google-fonts/FiraCode";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadOrbitron } from "@remotion/google-fonts/Orbitron";
import { loadFont as loadSilkscreen } from "@remotion/google-fonts/Silkscreen";
import { loadFont as loadSpaceMono } from "@remotion/google-fonts/SpaceMono";
import { loadFont as loadVT323 } from "@remotion/google-fonts/VT323";

// Retro Bubble & Groovy Serif
import { loadFont as loadBagelFatOne } from "@remotion/google-fonts/BagelFatOne";
import { loadFont as loadBerkshireSwash } from "@remotion/google-fonts/BerkshireSwash";
import { loadFont as loadFraunces } from "@remotion/google-fonts/Fraunces";
import { loadFont as loadFredoka } from "@remotion/google-fonts/Fredoka";
import { loadFont as loadLilitaOne } from "@remotion/google-fonts/LilitaOne";
import { loadFont as loadLobster } from "@remotion/google-fonts/Lobster";
import { loadFont as loadModak } from "@remotion/google-fonts/Modak";
import { loadFont as loadPacifico } from "@remotion/google-fonts/Pacifico";
import { loadFont as loadShrikhand } from "@remotion/google-fonts/Shrikhand";
import { loadFont as loadTitanOne } from "@remotion/google-fonts/TitanOne";

// Comic, Stamp & Impact Bold
import { loadFont as loadBangers } from "@remotion/google-fonts/Bangers";
import { loadFont as loadBlackOpsOne } from "@remotion/google-fonts/BlackOpsOne";
import { loadFont as loadBungee } from "@remotion/google-fonts/Bungee";
import { loadFont as loadLuckiestGuy } from "@remotion/google-fonts/LuckiestGuy";
import { loadFont as loadPermanentMarker } from "@remotion/google-fonts/PermanentMarker";
import { loadFont as loadRockSalt } from "@remotion/google-fonts/RockSalt";
import { loadFont as loadRubikMonoOne } from "@remotion/google-fonts/RubikMonoOne";
import { loadFont as loadSpecialElite } from "@remotion/google-fonts/SpecialElite";
import { loadFont as loadStaatliches } from "@remotion/google-fonts/Staatliches";

// Expressive Serif Italic & Magazine
import { loadFont as loadAbrilFatface } from "@remotion/google-fonts/AbrilFatface";
import { loadFont as loadLibreBaskerville } from "@remotion/google-fonts/LibreBaskerville";
import { loadFont as loadLora } from "@remotion/google-fonts/Lora";
import { loadFont as loadMerriweather } from "@remotion/google-fonts/Merriweather";
import { loadFont as loadNewsreader } from "@remotion/google-fonts/Newsreader";
import { loadFont as loadYesevaOne } from "@remotion/google-fonts/YesevaOne";

// Clean Geometric & Modern Kinetic
import { loadFont as loadArchivo } from "@remotion/google-fonts/Archivo";
import { loadFont as loadKanit } from "@remotion/google-fonts/Kanit";
import { loadFont as loadLexend } from "@remotion/google-fonts/Lexend";
import { loadFont as loadRubik } from "@remotion/google-fonts/Rubik";
import { loadFont as loadSora } from "@remotion/google-fonts/Sora";

import type { CuratedFont } from "../schema";

export type FontCategoryId =
  | "editorial_serif"
  | "modern_sans"
  | "bold_display"
  | "handwritten"
  | "tech_mono"
  | "retro_bubble"
  | "comic_stamp"
  | "expressive_magazine"
  | "geometric_kinetic";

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
      "Allura",
      "Sacramento",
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
  {
    id: "retro_bubble",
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
    id: "comic_stamp",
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
    id: "expressive_magazine",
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
    id: "geometric_kinetic",
    label: "Clean Geometric & Modern Kinetic",
    fonts: ["Sora", "Archivo", "Lexend", "Rubik", "Kanit"],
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
  Allura: '"Allura", cursive',
  Sacramento: '"Sacramento", cursive',

  // Tech, Coding, HUD & Cyber
  "JetBrains Mono": '"JetBrains Mono", ui-monospace, monospace',
  "Space Mono": '"Space Mono", ui-monospace, monospace',
  "Fira Code": '"Fira Code", ui-monospace, monospace',
  Orbitron: '"Orbitron", sans-serif',
  Silkscreen: '"Silkscreen", ui-monospace, monospace',
  VT323: '"VT323", ui-monospace, monospace',

  // Retro Bubble & Groovy Serif
  Fraunces: '"Fraunces", Georgia, serif',
  Shrikhand: '"Shrikhand", cursive',
  "Berkshire Swash": '"Berkshire Swash", cursive',
  Lobster: '"Lobster", cursive',
  Pacifico: '"Pacifico", cursive',
  Fredoka: '"Fredoka", sans-serif',
  "Titan One": '"Titan One", Impact, sans-serif',
  Modak: '"Modak", cursive',
  "Bagel Fat One": '"Bagel Fat One", cursive',
  "Lilita One": '"Lilita One", Impact, sans-serif',

  // Comic, Stamp & Impact Bold
  Bangers: '"Bangers", Impact, sans-serif',
  Bungee: '"Bungee", Impact, sans-serif',
  "Rubik Mono One": '"Rubik Mono One", Impact, sans-serif',
  "Black Ops One": '"Black Ops One", Impact, sans-serif',
  Staatliches: '"Staatliches", Impact, sans-serif',
  "Permanent Marker": '"Permanent Marker", cursive',
  "Rock Salt": '"Rock Salt", cursive',
  "Special Elite": '"Special Elite", ui-monospace, monospace',
  "Luckiest Guy": '"Luckiest Guy", Impact, sans-serif',

  // Expressive Serif Italic & Magazine
  Lora: '"Lora", Georgia, serif',
  Merriweather: '"Merriweather", Georgia, serif',
  "Libre Baskerville": '"Libre Baskerville", Georgia, serif',
  "Abril Fatface": '"Abril Fatface", Georgia, serif',
  "Yeseva One": '"Yeseva One", Georgia, serif',
  Newsreader: '"Newsreader", Georgia, serif',

  // Clean Geometric & Modern Kinetic
  Sora: '"Sora", sans-serif',
  Archivo: '"Archivo", sans-serif',
  Lexend: '"Lexend", sans-serif',
  Rubik: '"Rubik", sans-serif',
  Kanit: '"Kanit", sans-serif',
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
      case "Allura":
        family = loadAllura("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Sacramento":
        family = loadSacramento("normal", {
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

      // Retro Bubble & Groovy Serif
      case "Fraunces":
        family = loadFraunces("normal", {
          weights: ["400", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Shrikhand":
        family = loadShrikhand("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Berkshire Swash":
        family = loadBerkshireSwash("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Lobster":
        family = loadLobster("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Pacifico":
        family = loadPacifico("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Fredoka":
        family = loadFredoka("normal", {
          weights: ["400", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Titan One":
        family = loadTitanOne("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Modak":
        family = loadModak("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Bagel Fat One":
        family = loadBagelFatOne("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Lilita One":
        family = loadLilitaOne("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;

      // Comic, Stamp & Impact Bold
      case "Bangers":
        family = loadBangers("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Bungee":
        family = loadBungee("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Rubik Mono One":
        family = loadRubikMonoOne("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Black Ops One":
        family = loadBlackOpsOne("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Staatliches":
        family = loadStaatliches("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Permanent Marker":
        family = loadPermanentMarker("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Rock Salt":
        family = loadRockSalt("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Special Elite":
        family = loadSpecialElite("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Luckiest Guy":
        family = loadLuckiestGuy("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;

      // Expressive Serif Italic & Magazine
      case "Lora":
        family = loadLora("normal", {
          weights: ["400", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Merriweather":
        family = loadMerriweather("normal", {
          weights: ["400", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Libre Baskerville":
        family = loadLibreBaskerville("normal", {
          weights: ["400", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Abril Fatface":
        family = loadAbrilFatface("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Yeseva One":
        family = loadYesevaOne("normal", {
          weights: ["400"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Newsreader":
        family = loadNewsreader("normal", {
          weights: ["400", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;

      // Clean Geometric & Modern Kinetic
      case "Sora":
        family = loadSora("normal", {
          weights: ["400", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Archivo":
        family = loadArchivo("normal", {
          weights: ["400", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Lexend":
        family = loadLexend("normal", {
          weights: ["400", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Rubik":
        family = loadRubik("normal", {
          weights: ["400", "600", "700"],
          subsets: ["latin"],
        }).fontFamily;
        break;
      case "Kanit":
        family = loadKanit("normal", {
          weights: ["400", "600", "700", "800"],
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
