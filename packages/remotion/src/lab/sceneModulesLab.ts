import {
  MotionTemplateBlueprintSchema,
  type MotionTemplateBlueprint,
  type MotionTemplateBlueprintInput,
} from "../schema";

export interface SceneLabEntry {
  id: string;
  blueprint: MotionTemplateBlueprint;
}

const DEFAULT_PHOTOS = [
  {
    slotId: "photo_1",
    label: "Hero Photo 1",
    defaultUrl: "/defaults/negoro-angin/photo-main.jpg",
    aspectHint: "portrait" as const,
  },
  {
    slotId: "photo_2",
    label: "Hero Photo 2",
    defaultUrl: "/defaults/jedag-jedug/photo-1.png",
    aspectHint: "portrait" as const,
  },
  {
    slotId: "photo_3",
    label: "Hero Photo 3",
    defaultUrl: "/defaults/jedag-jedug/photo-2.png",
    aspectHint: "portrait" as const,
  },
  {
    slotId: "photo_4",
    label: "Hero Photo 4",
    defaultUrl: "/defaults/jedag-jedug/photo-3.png",
    aspectHint: "portrait" as const,
  },
  {
    slotId: "photo_5",
    label: "Hero Photo 5",
    defaultUrl: "/defaults/jj-timur/photo-1.png",
    aspectHint: "portrait" as const,
  },
  {
    slotId: "photo_6",
    label: "Hero Photo 6",
    defaultUrl: "/defaults/jj-timur/photo-2.png",
    aspectHint: "portrait" as const,
  },
];

const DEFAULT_BEATS_240 = [0, 30, 60, 90, 120, 150, 180, 210];
const DEFAULT_BEATS_270 = [0, 30, 60, 90, 120, 150, 180, 210, 240];

function makeLabEntry(
  id: string,
  input: MotionTemplateBlueprintInput
): SceneLabEntry {
  return {
    id,
    blueprint: MotionTemplateBlueprintSchema.parse(input),
  };
}

export const SCENE_MODULES_LAB: SceneLabEntry[] = [
  // =========================================================================
  // PACK A — Motion Graphics, UI & Aesthetic Storytelling (7 Modules)
  // =========================================================================
  makeLabEntry("Lab-IosChatNotification", {
    version: "1.0",
    meta: {
      title: "Lab: iOS Chat Notification",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 270,
      bpm: 120,
      beatFrames: DEFAULT_BEATS_270,
    },
    theme: {
      lightBackground: "#F7F4EF",
      darkBackground: "#0A0C12",
      primaryTextLight: "#FFFFFF",
      primaryTextDark: "#14161A",
      accentColor: "#38BDF8",
      secondaryAccent: "#6366F1",
      fontHeading: "Plus Jakarta Sans",
      fontBody: "Inter",
    },
    editableSlots: {
      photos: DEFAULT_PHOTOS.slice(0, 1),
      texts: [
        { slotId: "chat_header", label: "Contact Name", defaultValue: "Alya · Today" },
        { slotId: "msg_1", label: "Message 1", defaultValue: "Masih bangun jam segini?" },
        { slotId: "msg_2", label: "Message 2", defaultValue: "Baru selesai render video baru nih." },
        { slotId: "msg_3", label: "Message 3", defaultValue: "Kirim hasilnya dong, penasaran!" },
      ],
      assets: [],
      audio: null,
    },
    globalFx: {
      vignette: 0.3,
      filmGrain: 0.14,
      lightLeak: "cool_cyan",
    },
    scenes: [
      {
        id: "lab_ios_chat",
        module: "IOS_CHAT_NOTIFICATION",
        startFrame: 0,
        durationInFrames: 270,
        backgroundTheme: "dark",
        camera: { zoomFrom: 1.0, zoomTo: 1.03, shakePreset: "dreamy_float", easing: "easeOut" },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          bgPhotoSlot: "photo_1",
          headerTitleSlot: "chat_header",
          style: "imessage",
          messages: [
            { sender: "Alya", text: "Masih bangun jam segini?", textSlotId: "msg_1", atFrame: 24, isMe: false, timeLabel: "23:41" },
            { sender: "Me", text: "Baru selesai render video baru nih.", textSlotId: "msg_2", atFrame: 96, isMe: true, timeLabel: "23:42" },
            { sender: "Alya", text: "Kirim hasilnya dong, penasaran!", textSlotId: "msg_3", atFrame: 168, isMe: false, timeLabel: "23:42" },
          ],
        },
      },
    ],
  }),

  makeLabEntry("Lab-FilmStripRoll", {
    version: "1.0",
    meta: {
      title: "Lab: 35mm Film Strip Roll",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 270,
      bpm: 112,
      beatFrames: DEFAULT_BEATS_270,
    },
    theme: {
      lightBackground: "#F4EDE2",
      darkBackground: "#100E0C",
      primaryTextLight: "#FAF6F0",
      primaryTextDark: "#1B1612",
      accentColor: "#F59E0B",
      secondaryAccent: "#D97706",
      fontHeading: "Cormorant Garamond",
      fontBody: "Caveat",
    },
    editableSlots: {
      photos: DEFAULT_PHOTOS.slice(0, 4),
      texts: [],
      assets: [],
      audio: null,
    },
    globalFx: {
      filmGrain: 0.28,
      vignette: 0.35,
      lightLeak: "warm_amber",
    },
    colorGrade: "warm_kodak",
    scenes: [
      {
        id: "lab_film_strip",
        module: "FILM_STRIP_ROLL",
        startFrame: 0,
        durationInFrames: 270,
        backgroundTheme: "dark",
        camera: { zoomFrom: 1.0, zoomTo: 1.04, shakePreset: "subtle_handheld", easing: "expoOut" },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          photoSlots: ["photo_1", "photo_2", "photo_3", "photo_4"],
          orientation: "vertical",
          filmStockLabel: "KODAK PORTRA 400",
          stopDurationFrames: 64,
          words: [
            { text: "analog memories", atFrame: 12, endFrame: 130, animation: "blur_reveal", highlight: false },
            { text: "frame by frame", atFrame: 135, endFrame: 265, animation: "fade_tracking_expand", highlight: true },
          ],
        },
      },
    ],
  }),

  makeLabEntry("Lab-NewspaperMagazineCollage", {
    version: "1.0",
    meta: {
      title: "Lab: Newspaper Magazine Collage",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 270,
      bpm: 118,
      beatFrames: DEFAULT_BEATS_270,
    },
    theme: {
      lightBackground: "#F2ECE1",
      darkBackground: "#121214",
      primaryTextLight: "#F7F4EE",
      primaryTextDark: "#191715",
      accentColor: "#F4D35E",
      secondaryAccent: "#D64527",
      fontHeading: "Playfair Display",
      fontBody: "DM Sans",
    },
    editableSlots: {
      photos: DEFAULT_PHOTOS.slice(0, 3),
      texts: [
        { slotId: "masthead", label: "Masthead", defaultValue: "THE SUNDAY CHRONICLE" },
        { slotId: "issue_date", label: "Issue Date", defaultValue: "VOL. 26 · DEC 2026" },
        { slotId: "headline", label: "Headline", defaultValue: "MOTION CRAFTED IN 60 FRAMES" },
      ],
      assets: [],
      audio: null,
    },
    globalFx: {
      paperTexture: 0.32,
      filmGrain: 0.16,
      vignette: 0.2,
    },
    colorGrade: "muted_film",
    scenes: [
      {
        id: "lab_newspaper",
        module: "NEWSPAPER_MAGAZINE_COLLAGE",
        startFrame: 0,
        durationInFrames: 270,
        backgroundTheme: "light",
        camera: { zoomFrom: 1.0, zoomTo: 1.04, shakePreset: "dreamy_float", easing: "easeOut" },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          mastheadSlot: "masthead",
          issueDateSlot: "issue_date",
          headlineSlot: "headline",
          photoSlots: ["photo_1", "photo_2", "photo_3"],
          highlightColor: "#F4D35E",
          paperTone: "newsprint_warm",
          words: [
            { text: "Headline Edition", atFrame: 20, endFrame: 250, animation: "highlighter_sweep", highlight: true },
          ],
        },
      },
    ],
  }),

  makeLabEntry("Lab-NotesStoryTyping", {
    version: "1.0",
    meta: {
      title: "Lab: Notes Story Typing",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 270,
      bpm: 100,
      beatFrames: DEFAULT_BEATS_270,
    },
    theme: {
      lightBackground: "#FAF7F0",
      darkBackground: "#161618",
      primaryTextLight: "#F5F5F7",
      primaryTextDark: "#1E1C1A",
      accentColor: "#EAB308",
      secondaryAccent: "#D97706",
      fontHeading: "Instrument Serif",
      fontBody: "Inter",
    },
    editableSlots: {
      photos: DEFAULT_PHOTOS.slice(0, 1),
      texts: [
        { slotId: "notes_date", label: "Date Header", defaultValue: "28 December 2026 at 22:14" },
        { slotId: "notes_title", label: "Note Title", defaultValue: "Things I Never Sent" },
        { slotId: "note_l1", label: "Line 1", defaultValue: "Some chapters stay warm in quiet frames." },
        { slotId: "note_l2", label: "Line 2", defaultValue: "Every second matters when light slows down." },
        { slotId: "note_l3", label: "Line 3", defaultValue: "Keep the ones that feel like home." },
      ],
      assets: [],
      audio: null,
    },
    globalFx: {
      paperTexture: 0.18,
      goboShadow: "window_blinds",
    },
    scenes: [
      {
        id: "lab_notes",
        module: "NOTES_STORY_TYPING",
        startFrame: 0,
        durationInFrames: 270,
        backgroundTheme: "light",
        camera: { zoomFrom: 1.0, zoomTo: 1.03, shakePreset: "none", easing: "easeOut" },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          dateHeaderSlot: "notes_date",
          titleSlot: "notes_title",
          photoSlot: "photo_1",
          paperStyle: "apple_notes_light",
          lines: [
            { text: "Some chapters stay warm in quiet frames.", textSlotId: "note_l1", startFrame: 12, endFrame: 90, emphasis: "underline_handdrawn" },
            { text: "Every second matters when light slows down.", textSlotId: "note_l2", startFrame: 96, endFrame: 174, emphasis: "highlight" },
            { text: "Keep the ones that feel like home.", textSlotId: "note_l3", startFrame: 180, endFrame: 255, emphasis: "circle_handdrawn" },
          ],
        },
      },
    ],
  }),

  makeLabEntry("Lab-SpotifyWrappedCard", {
    version: "1.0",
    meta: {
      title: "Lab: Spotify Wrapped Card",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 270,
      bpm: 124,
      beatFrames: DEFAULT_BEATS_270,
    },
    theme: {
      lightBackground: "#F7F7FA",
      darkBackground: "#0B0D14",
      primaryTextLight: "#FFFFFF",
      primaryTextDark: "#101218",
      accentColor: "#FF3B5C",
      secondaryAccent: "#7B2FF7",
      fontHeading: "Bricolage Grotesque",
      fontBody: "Manrope",
    },
    editableSlots: {
      photos: DEFAULT_PHOTOS.slice(1, 2),
      texts: [
        { slotId: "wrap_title", label: "Track / Card Title", defaultValue: "MIDNIGHT DRIVE" },
        { slotId: "wrap_sub", label: "Subtitle", defaultValue: "TOP ARTIST · 2026 WRAPPED" },
        { slotId: "wrap_stat", label: "Stat Number", defaultValue: "4,820" },
        { slotId: "wrap_label", label: "Stat Label", defaultValue: "MINUTES LISTENED" },
      ],
      assets: [],
      audio: null,
    },
    globalFx: {
      filmGrain: 0.12,
      lightLeak: "prism_rainbow",
    },
    scenes: [
      {
        id: "lab_wrapped",
        module: "SPOTIFY_WRAPPED_CARD",
        startFrame: 0,
        durationInFrames: 270,
        backgroundTheme: "dark",
        camera: { zoomFrom: 1.0, zoomTo: 1.04, shakePreset: "dreamy_float", easing: "expoOut" },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          coverPhotoSlot: "photo_2",
          titleSlot: "wrap_title",
          subtitleSlot: "wrap_sub",
          statNumberSlot: "wrap_stat",
          statLabelSlot: "wrap_label",
          gradientColors: ["#FF3B5C", "#7B2FF7", "#0E101A"],
          tiltDeg: -5,
          words: [
            { text: "Top 0.5% Listener", atFrame: 42, endFrame: 250, animation: "char_stagger_3d", highlight: true },
          ],
        },
      },
    ],
  }),

  makeLabEntry("Lab-CelebrationGreetingStage", {
    version: "1.0",
    meta: {
      title: "Lab: Celebration Greeting Stage",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 270,
      bpm: 108,
      beatFrames: DEFAULT_BEATS_270,
    },
    theme: {
      lightBackground: "#F8F3EC",
      darkBackground: "#191513",
      primaryTextLight: "#FFFBF5",
      primaryTextDark: "#241D18",
      accentColor: "#C89D5C",
      secondaryAccent: "#9C5B46",
      fontHeading: "Bodoni Moda",
      fontBody: "Plus Jakarta Sans",
    },
    editableSlots: {
      photos: DEFAULT_PHOTOS.slice(0, 3),
      texts: [
        { slotId: "greet_badge", label: "Top Badge", defaultValue: "28 DEC · 2026" },
        { slotId: "greet_title", label: "Main Title", defaultValue: "Season of Warmth" },
        { slotId: "greet_sub", label: "Subtitle", defaultValue: "Wishing you timeless moments ahead" },
      ],
      assets: [],
      audio: null,
    },
    globalFx: {
      particles: "bokeh_warm",
      vignette: 0.22,
    },
    colorGrade: "sunset_golden",
    scenes: [
      {
        id: "lab_celebration",
        module: "CELEBRATION_GREETING_STAGE",
        startFrame: 0,
        durationInFrames: 270,
        backgroundTheme: "light",
        camera: { zoomFrom: 1.0, zoomTo: 1.04, shakePreset: "dreamy_float", easing: "easeOut" },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          badgeTopSlot: "greet_badge",
          mainTitleSlot: "greet_title",
          subtitleSlot: "greet_sub",
          photoSlots: ["photo_1", "photo_2", "photo_3"],
          frameShape: "arch",
          mood: "minimal_luxury",
        },
      },
    ],
  }),

  makeLabEntry("Lab-GlassAlbumShowcase", {
    version: "1.0",
    meta: {
      title: "Lab: Glass Album Showcase",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 270,
      bpm: 116,
      beatFrames: DEFAULT_BEATS_270,
    },
    theme: {
      lightBackground: "#F6F7FB",
      darkBackground: "#0A0B12",
      primaryTextLight: "#FFFFFF",
      primaryTextDark: "#14161F",
      accentColor: "#818CF8",
      secondaryAccent: "#38BDF8",
      fontHeading: "Outfit",
      fontBody: "DM Sans",
    },
    editableSlots: {
      photos: DEFAULT_PHOTOS.slice(0, 1),
      texts: [
        { slotId: "album_title", label: "Album Title", defaultValue: "Velvet Horizon" },
        { slotId: "album_artist", label: "Artist / Tag", defaultValue: "SOLO EDITION · 2026" },
      ],
      assets: [
        {
          slotId: "badge_sticker",
          role: "LOGO",
          label: "Corner Badge",
          defaultUrl: "/defaults/assets/oneremo-logo.svg",
        },
      ],
      audio: null,
    },
    globalFx: {
      filmGrain: 0.12,
      particles: "floating_dust",
    },
    scenes: [
      {
        id: "lab_glass_album",
        module: "GLASS_ALBUM_SHOWCASE",
        startFrame: 0,
        durationInFrames: 270,
        backgroundTheme: "dark",
        camera: { zoomFrom: 1.0, zoomTo: 1.04, shakePreset: "orbit_tilt", easing: "easeOut" },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          photoSlot: "photo_1",
          titleSlot: "album_title",
          artistOrTagSlot: "album_artist",
          stickerAssetSlot: "badge_sticker",
          showWaveform: true,
          words: [
            { text: "playing through midnight", atFrame: 20, endFrame: 250, animation: "karaoke_fill", highlight: true },
          ],
        },
      },
    ],
  }),

  // =========================================================================
  // PACK B — Jedag-Jedug/Velocity, 3D Kinetic Typography & Viral Motion (7)
  // =========================================================================
  makeLabEntry("Lab-JjMulticamVelocity", {
    version: "1.0",
    meta: {
      title: "Lab: JJ Multicam Velocity",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 240,
      bpm: 132,
      beatFrames: DEFAULT_BEATS_240,
    },
    theme: {
      lightBackground: "#F5F5F5",
      darkBackground: "#06070B",
      primaryTextLight: "#FFFFFF",
      primaryTextDark: "#0E0F14",
      accentColor: "#E6FF2A",
      secondaryAccent: "#FF2438",
      fontHeading: "Unbounded",
      fontBody: "Space Grotesk",
    },
    editableSlots: {
      photos: DEFAULT_PHOTOS.slice(1, 5),
      texts: [],
      assets: [],
      audio: null,
    },
    globalFx: {
      vignette: 0.35,
      chromaticEdge: 0.25,
    },
    scenes: [
      {
        id: "lab_jj_multicam",
        module: "JJ_MULTICAM_VELOCITY",
        startFrame: 0,
        durationInFrames: 240,
        backgroundTheme: "dark",
        camera: { zoomFrom: 1.0, zoomTo: 1.04, shakePreset: "none", easing: "expoOut" },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          photoSlots: ["photo_2", "photo_3", "photo_4", "photo_5"],
          cutFrames: [0, 60, 120, 180],
          choreography: "alight_4step",
          flashIntensity: 0.6,
          rgbSplitOnBeat: true,
          blurIntensity: 0.75,
          words: [
            { text: "VELOCITY DROP", atFrame: 10, endFrame: 118, animation: "tilt_slam", highlight: true },
            { text: "ALIGHT 60FPS", atFrame: 122, endFrame: 235, animation: "kinetic_stretch", highlight: false },
          ],
        },
      },
    ],
  }),

  makeLabEntry("Lab-SplitScreenBentoBeat", {
    version: "1.0",
    meta: {
      title: "Lab: Split Screen Bento Beat",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 240,
      bpm: 128,
      beatFrames: DEFAULT_BEATS_240,
    },
    theme: {
      lightBackground: "#F4F4F6",
      darkBackground: "#090A0F",
      primaryTextLight: "#FFFFFF",
      primaryTextDark: "#0F1016",
      accentColor: "#FF4D2D",
      secondaryAccent: "#E6FF2A",
      fontHeading: "Syne",
      fontBody: "JetBrains Mono",
    },
    editableSlots: {
      photos: DEFAULT_PHOTOS.slice(0, 4),
      texts: [],
      assets: [],
      audio: null,
    },
    globalFx: {
      vignette: 0.25,
    },
    scenes: [
      {
        id: "lab_bento_beat",
        module: "SPLIT_SCREEN_BENTO_BEAT",
        startFrame: 0,
        durationInFrames: 240,
        backgroundTheme: "dark",
        camera: { zoomFrom: 1.0, zoomTo: 1.02, shakePreset: "none", easing: "expoOut" },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          photoSlots: ["photo_1", "photo_2", "photo_3", "photo_4"],
          layout: "bento_4",
          animateOnBeat: true,
          gapPx: 12,
          words: [
            { text: "MULTI FRAME PULSE", atFrame: 16, endFrame: 230, animation: "spring_pop", highlight: true },
          ],
        },
      },
    ],
  }),

  makeLabEntry("Lab-ThreeDCardCarousel", {
    version: "1.0",
    meta: {
      title: "Lab: 3D Card Carousel",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 270,
      bpm: 120,
      beatFrames: DEFAULT_BEATS_270,
    },
    theme: {
      lightBackground: "#F5F4F8",
      darkBackground: "#090910",
      primaryTextLight: "#FFFFFF",
      primaryTextDark: "#12121A",
      accentColor: "#A855F7",
      secondaryAccent: "#38BDF8",
      fontHeading: "Space Grotesk",
      fontBody: "Inter",
    },
    editableSlots: {
      photos: DEFAULT_PHOTOS.slice(0, 5),
      texts: [],
      assets: [],
      audio: null,
    },
    globalFx: {
      vignette: 0.3,
      particles: "floating_dust",
    },
    scenes: [
      {
        id: "lab_3d_carousel",
        module: "THREE_D_CARD_CAROUSEL",
        startFrame: 0,
        durationInFrames: 270,
        backgroundTheme: "dark",
        camera: { zoomFrom: 1.0, zoomTo: 1.03, shakePreset: "dreamy_float", easing: "expoOut" },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          photoSlots: ["photo_1", "photo_2", "photo_3", "photo_4", "photo_5"],
          arrangement: "curved_arc",
          switchEveryFrames: 54,
          words: [
            { text: "3D PERSPECTIVE DECK", atFrame: 15, endFrame: 255, animation: "slide_mask_up", highlight: true },
          ],
        },
      },
    ],
  }),

  makeLabEntry("Lab-Kinetic3DGridStage", {
    version: "1.0",
    meta: {
      title: "Lab: Kinetic 3D Grid Stage",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 240,
      bpm: 130,
      beatFrames: DEFAULT_BEATS_240,
    },
    theme: {
      lightBackground: "#F5F7FA",
      darkBackground: "#070910",
      primaryTextLight: "#FFFFFF",
      primaryTextDark: "#0E1016",
      accentColor: "#FF2438",
      secondaryAccent: "#5CE1FF",
      fontHeading: "Archivo Black",
      fontBody: "JetBrains Mono",
    },
    editableSlots: {
      photos: [],
      texts: [],
      assets: [],
      audio: null,
    },
    globalFx: {
      scanlines: 0.16,
      vignette: 0.35,
    },
    colorGrade: "cyber_neon",
    scenes: [
      {
        id: "lab_3d_grid",
        module: "KINETIC_3D_GRID_STAGE",
        startFrame: 0,
        durationInFrames: 240,
        backgroundTheme: "dark",
        camera: { zoomFrom: 1.0, zoomTo: 1.05, shakePreset: "impact_micro", easing: "expoOut" },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          gridMood: "aggressive_red",
          showFloorGrid: true,
          showRedTiles3D: true,
          marqueeText: "ONEREMO KINETIC 3D • 60FPS ENGINE",
          hudCode: "04 / 08",
          rgbGlitchFrames: [30, 90, 150, 210],
          words: [
            { text: "OVERDRIVE", atFrame: 8, endFrame: 118, animation: "rgb_glitch_in", highlight: true },
            { text: "NO LIMITS", atFrame: 122, endFrame: 235, animation: "tilt_slam", highlight: false },
          ],
        },
      },
    ],
  }),

  makeLabEntry("Lab-VhsRetroCamcorder", {
    version: "1.0",
    meta: {
      title: "Lab: VHS Retro Camcorder",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 240,
      bpm: 118,
      beatFrames: DEFAULT_BEATS_240,
    },
    theme: {
      lightBackground: "#F3EFE8",
      darkBackground: "#08090C",
      primaryTextLight: "#F3F5F8",
      primaryTextDark: "#121318",
      accentColor: "#FFE39A",
      secondaryAccent: "#FF2A2A",
      fontHeading: "VT323",
      fontBody: "Space Mono",
    },
    editableSlots: {
      photos: DEFAULT_PHOTOS.slice(0, 3),
      texts: [],
      assets: [],
      audio: null,
    },
    globalFx: {
      filmGrain: 0.35,
      vignette: 0.3,
    },
    colorGrade: "muted_film",
    scenes: [
      {
        id: "lab_vhs_cam",
        module: "VHS_RETRO_CAMCORDER",
        startFrame: 0,
        durationInFrames: 240,
        backgroundTheme: "dark",
        camera: { zoomFrom: 1.0, zoomTo: 1.02, shakePreset: "none", easing: "easeOut" },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          photoSlots: ["photo_1", "photo_2", "photo_3"],
          cutFrames: [0, 80, 160],
          dateStamp: "DEC 28 2026",
          camLabel: "SP · 60FPS",
          showRecBlink: true,
          trackingGlitchIntensity: 0.55,
          words: [
            { text: "ARCHIVED TAPE 98", atFrame: 18, endFrame: 225, animation: "typewriter", highlight: false },
          ],
        },
      },
    ],
  }),

  makeLabEntry("Lab-MangaHalftonePanel", {
    version: "1.0",
    meta: {
      title: "Lab: Manga Halftone Panel",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 240,
      bpm: 134,
      beatFrames: DEFAULT_BEATS_240,
    },
    theme: {
      lightBackground: "#F3EFE6",
      darkBackground: "#111216",
      primaryTextLight: "#FFFFFF",
      primaryTextDark: "#0D0E12",
      accentColor: "#FF2438",
      secondaryAccent: "#E6FF2A",
      fontHeading: "Anton",
      fontBody: "Bebas Neue",
    },
    editableSlots: {
      photos: DEFAULT_PHOTOS.slice(1, 4),
      texts: [],
      assets: [],
      audio: null,
    },
    globalFx: {
      halftoneDots: 0.14,
      vignette: 0.22,
    },
    scenes: [
      {
        id: "lab_manga_panel",
        module: "MANGA_HALFTONE_PANEL",
        startFrame: 0,
        durationInFrames: 240,
        backgroundTheme: "light",
        camera: { zoomFrom: 1.0, zoomTo: 1.04, shakePreset: "none", easing: "expoOut" },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          photoSlots: ["photo_2", "photo_3", "photo_4"],
          panelAngleDeg: -6,
          accentColor: "#FF2438",
          showSpeedlines: true,
          words: [
            { text: "FULL IMPACT!", atFrame: 14, endFrame: 228, animation: "tilt_slam", highlight: true },
          ],
        },
      },
    ],
  }),

  makeLabEntry("Lab-AudioSpectrumStage", {
    version: "1.0",
    meta: {
      title: "Lab: Audio Spectrum Stage",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 240,
      bpm: 126,
      beatFrames: DEFAULT_BEATS_240,
    },
    theme: {
      lightBackground: "#F5F7FA",
      darkBackground: "#07080D",
      primaryTextLight: "#FFFFFF",
      primaryTextDark: "#0F1118",
      accentColor: "#E6FF2A",
      secondaryAccent: "#22D3EE",
      fontHeading: "Orbitron",
      fontBody: "JetBrains Mono",
    },
    editableSlots: {
      photos: DEFAULT_PHOTOS.slice(0, 1),
      texts: [
        { slotId: "spec_title", label: "Track Title", defaultValue: "NEON PULSE · 60FPS" },
      ],
      assets: [],
      audio: null,
    },
    globalFx: {
      vignette: 0.32,
      particles: "embers_spark",
    },
    scenes: [
      {
        id: "lab_audio_spectrum",
        module: "AUDIO_SPECTRUM_STAGE",
        startFrame: 0,
        durationInFrames: 240,
        backgroundTheme: "dark",
        camera: { zoomFrom: 1.0, zoomTo: 1.03, shakePreset: "dreamy_float", easing: "expoOut" },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          centerPhotoSlot: "photo_1",
          titleSlot: "spec_title",
          visualizerType: "circular_radar",
          accentColor: "#E6FF2A",
          words: [
            { text: "FEEL THE FREQUENCY", atFrame: 18, endFrame: 228, animation: "fade_tracking_expand", highlight: true },
          ],
        },
      },
    ],
  }),

  // =========================================================================
  // UNIVERSAL DECLARATIVE KEYFRAME ENGINE — FREEFORM_MOTION_CANVAS
  // =========================================================================
  makeLabEntry("FreeformMotionLab", {
    version: "1.0",
    meta: {
      title: "Lab: Freeform Motion Canvas (5-Layer Keyframe Test)",
      width: 1080,
      height: 1920,
      fps: 60,
      durationInFrames: 270,
      bpm: 120,
      beatFrames: DEFAULT_BEATS_270,
    },
    theme: {
      lightBackground: "#F6F1E7",
      darkBackground: "#07080D",
      primaryTextLight: "#FAF7F2",
      primaryTextDark: "#121318",
      accentColor: "#E6FF2A",
      secondaryAccent: "#F4B860",
      fontHeading: "Cormorant Garamond",
      fontBody: "JetBrains Mono",
    },
    editableSlots: {
      photos: DEFAULT_PHOTOS.slice(0, 1),
      texts: [
        {
          slotId: "hero_headline",
          label: "Freeform Headline",
          defaultValue: "Boundless\nMotion Craft",
        },
        {
          slotId: "card_label",
          label: "Glass Card Label",
          defaultValue: "FREEFORM ENGINE · 60FPS KEYFRAMES",
        },
      ],
      assets: [],
      audio: null,
    },
    globalFx: {
      filmGrain: 0.16,
      vignette: 0.34,
      lightLeak: "warm_amber",
    },
    colorGrade: "warm_kodak",
    scenes: [
      {
        id: "lab_freeform_canvas",
        module: "FREEFORM_MOTION_CANVAS",
        startFrame: 0,
        durationInFrames: 270,
        backgroundTheme: "dark",
        camera: {
          zoomFrom: 1.0,
          zoomTo: 1.0,
          shakePreset: "none",
          easing: "linear",
        },
        transitionOut: { type: "cut", durationFrames: 0 },
        props: {
          canvasBackground: {
            type: "radial_gradient",
            colors: ["#1B1F2E", "#0B0D14", "#050609"],
            angleDeg: 135,
          },
          perspectivePx: 1200,
          cameraKeyframes: [
            { frame: 0, x: 0, y: 18, z: 0, scale: 1.06, rotateY: -4, rotateX: 2 },
            { frame: 135, x: 0, y: 0, z: 24, scale: 1.0, rotateY: 2.5, rotateX: -1.5, easing: [0.16, 1, 0.3, 1] },
            { frame: 270, x: 0, y: -10, z: 40, scale: 1.05, rotateY: -1.5, rotateX: 1, easing: "easeInOut" },
          ],
          layers: [
            {
              id: "bg_hero_photo",
              type: "image",
              zIndex: 1,
              startFrame: 0,
              endFrame: 270,
              photoSlotId: "photo_1",
              style: {
                widthPct: 100,
                heightPct: 100,
                useMotionTile: true,
                objectFit: "cover",
              },
              keyframes: [
                { frame: 0, xPct: 50, yPct: 50, scale: 1.04, opacity: 0.72, brightness: 0.84 },
                { frame: 135, xPct: 50, yPct: 48, scale: 1.1, opacity: 0.82, brightness: 0.92, easing: [0.16, 1, 0.3, 1] },
                { frame: 270, xPct: 50, yPct: 51, scale: 1.06, opacity: 0.78, brightness: 0.88, easing: "easeInOut" },
              ],
              beatReaction: {
                enabled: true,
                scaleBoost: 0.12,
                yKickPx: -16,
                rotateKickDeg: 2.8,
                blurKickPx: 4,
                flashBoost: 0.32,
                decayFrames: 4.5,
              },
            },
            {
              id: "ambient_orb",
              type: "gradient_orb",
              zIndex: 2,
              startFrame: 0,
              endFrame: 270,
              style: {
                widthPct: 72,
                heightPct: 42,
                color: "#F4B860",
                blendMode: "screen",
              },
              keyframes: [
                { frame: 0, xPct: 24, yPct: 26, scale: 0.85, opacity: 0.32 },
                { frame: 135, xPct: 74, yPct: 38, scale: 1.15, opacity: 0.45, easing: [0.16, 1, 0.3, 1] },
                { frame: 270, xPct: 42, yPct: 68, scale: 0.95, opacity: 0.35, easing: "easeInOut" },
              ],
            },
            {
              id: "gold_curve_svg",
              type: "svg_path",
              zIndex: 3,
              startFrame: 12,
              endFrame: 270,
              content: "M 60 720 C 260 520, 420 820, 620 560 S 860 320, 960 440",
              style: {
                widthPct: 100,
                heightPct: 100,
                color: "#E6FF2A",
                borderWidth: 7,
              },
              keyframes: [
                { frame: 12, xPct: 50, yPct: 50, opacity: 0, strokeProgress: 0 },
                { frame: 36, opacity: 0.92, easing: "easeOut" },
                { frame: 150, strokeProgress: 1, easing: [0.16, 1, 0.3, 1] },
              ],
            },
            {
              id: "frosted_badge_card",
              type: "glass_card",
              zIndex: 4,
              startFrame: 24,
              endFrame: 270,
              textSlotId: "card_label",
              style: {
                widthPct: 78,
                heightPct: 9,
                borderRadius: 20,
                backgroundColor: "#101420B8",
                borderColor: "#FFFFFF3D",
                borderWidth: 1.5,
                backdropBlurPx: 22,
                fontFamily: "JetBrains Mono",
                fontSize: 22,
                fontWeight: 600,
                color: "#E6FF2A",
                textAlign: "center",
              },
              keyframes: [
                { frame: 24, xPct: 50, yPct: 86, scale: 0.86, rotateY: -12, opacity: 0 },
                { frame: 72, xPct: 50, yPct: 79, scale: 1, rotateY: 0, opacity: 1, easing: "springSnappy" },
                { frame: 270, xPct: 50, yPct: 78, scale: 1.02, rotateY: 3, opacity: 1, easing: "easeInOut" },
              ],
            },
            {
              id: "serif_mask_headline",
              type: "text",
              zIndex: 5,
              startFrame: 18,
              endFrame: 270,
              textSlotId: "hero_headline",
              style: {
                widthPct: 86,
                fontFamily: "Cormorant Garamond",
                fontSize: 108,
                fontWeight: 700,
                color: "#FAF7F2",
                textAlign: "center",
                textShadow: "0 14px 40px rgba(0,0,0,0.65)",
              },
              keyframes: [
                {
                  frame: 18,
                  xPct: 50,
                  yPct: 56,
                  opacity: 0,
                  clipInsetBottomPct: 100,
                  letterSpacingPx: -2,
                },
                {
                  frame: 78,
                  xPct: 50,
                  yPct: 48,
                  opacity: 1,
                  clipInsetBottomPct: 0,
                  letterSpacingPx: 3,
                  easing: [0.16, 1, 0.3, 1],
                },
                {
                  frame: 270,
                  xPct: 50,
                  yPct: 46,
                  opacity: 1,
                  clipInsetBottomPct: 0,
                  letterSpacingPx: 5,
                  easing: "easeOut",
                },
              ],
            },
          ],
        },
      },
    ],
  }),
];
