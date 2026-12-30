import { z } from "zod";

// =============================================================================
// Single Source of Truth Sync: shared/blueprint.schema.json (v1.0)
// =============================================================================

export const HEX_COLOR_REGEX = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$/;
export const IDENTIFIER_REGEX = /^[a-z0-9_]+$/;

export const HexColorSchema = z
  .string()
  .regex(HEX_COLOR_REGEX, "Must be a valid 6-digit or 8-digit hex color (#RRGGBB or #RRGGBBAA)");

export const CuratedFontSchema = z.enum([
  // Editorial & Luxury Serif
  "Playfair Display",
  "Instrument Serif",
  "Cormorant Garamond",
  "DM Serif Display",
  "Bodoni Moda",
  // Clean UI & Modern Sans
  "Plus Jakarta Sans",
  "Inter",
  "DM Sans",
  "Outfit",
  "Manrope",
  "Poppins",
  // Bold Display, Kinetic & Promo
  "Syne",
  "Space Grotesk",
  "Bricolage Grotesque",
  "Unbounded",
  "Anton",
  "Bebas Neue",
  "Oswald",
  "Archivo Black",
  "Montserrat",
  // Handwritten, Scrapbook & Polaroid
  "Caveat",
  "Reenie Beanie",
  "Shadows Into Light",
  "Homemade Apple",
  "Dancing Script",
  "Satisfy",
  "Allura",
  "Sacramento",
  // Tech, Coding, HUD & Cyber
  "JetBrains Mono",
  "Space Mono",
  "Fira Code",
  "Orbitron",
  "Silkscreen",
  "VT323",
  // Retro Bubble & Groovy Serif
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
  // Comic, Stamp & Impact Bold
  "Bangers",
  "Bungee",
  "Rubik Mono One",
  "Black Ops One",
  "Staatliches",
  "Permanent Marker",
  "Rock Salt",
  "Special Elite",
  "Luckiest Guy",
  // Expressive Serif Italic & Magazine
  "Lora",
  "Merriweather",
  "Libre Baskerville",
  "Abril Fatface",
  "Yeseva One",
  "Newsreader",
  // Clean Geometric & Modern Kinetic
  "Sora",
  "Archivo",
  "Lexend",
  "Rubik",
  "Kanit",
]);

export const ShakePresetSchema = z.enum([
  "none",
  "subtle_handheld",
  "dreamy_float",
  "beat_punch",
  "alight_bounce",
  "heavy_bass",
  "glitch_jitter",
  "impact_micro",
  "orbit_tilt",
]);

export const EasingPresetSchema = z.enum([
  "linear",
  "easeOut",
  "easeInOut",
  "expoOut",
  "springSnappy",
  "springSmooth",
]);

export const TransitionTypeSchema = z.enum([
  "cut",
  "cross_fade",
  "whip_pan_left",
  "whip_pan_right",
  "whip_zoom",
  "whip_spin",
  "slide_up",
  "flash_white",
  "blur_dissolve",
  "warm_sunlight_flare",
  "circular_iris",
  "film_burn",
  "paper_fold",
  "glitch_tear",
  "shutter_slice",
  "paper_rip_wipe",
  "origami_unfold",
  "envelope_slide_in",
  "starburst_explode",
  "whip_zoom_blur",
  "comic_wipe_diagonal",
  "camera_pan_slide",
  "swirl_spin_blur",
  "meadow_cloud_parting",
  "vhs_scanline_glitch_tear",
  "horizontal_strip_slice",
]);

export const TextAnimationPresetSchema = z.enum([
  "spring_pop",
  "slide_mask_up",
  "slide_mask_down",
  "word_highlight",
  "typewriter",
  "blur_reveal",
  "tilt_slam",
  "char_stagger_3d",
  "kinetic_stretch",
  "rgb_glitch_in",
  "highlighter_sweep",
  "wave_bounce",
  "fade_tracking_expand",
  "karaoke_fill",
  "char_spring_bounce",
  "letter_swap_morph",
]);

export const TextStylePresetSchema = z.enum([
  "solid",
  "stroke_outline",
  "neon_bloom",
  "paper_pill",
  "glass_badge",
  "editorial_shadow",
  "rubber_stamp",
  "sticker_outline",
  "ransom_tape",
  "comic_bubble",
  "underline_scribble",
  "fluffy_cloud",
]);

export const ComicBubbleTailSchema = z.enum(["left", "right", "bottom"]);

export const LightLeakPresetSchema = z.enum([
  "none",
  "warm_amber",
  "vintage_burn",
  "prism_rainbow",
  "cool_cyan",
  "rose_glow",
  "prismatic_vignette",
]);

export const GoboShadowPresetSchema = z.enum([
  "none",
  "window_blinds",
  "leaf_dapple",
]);

export const ParticlesPresetSchema = z.enum([
  "none",
  "floating_dust",
  "snow_soft",
  "bokeh_warm",
  "confetti_minimal",
  "embers_spark",
  "rain_streaks",
  "sky_mist",
]);

export const ColorGradePresetSchema = z.enum([
  "none",
  "warm_kodak",
  "cool_cinema",
  "bw_editorial",
  "pastel_dream",
  "cyber_neon",
  "muted_film",
  "sunset_golden",
  "moody_teal",
]);

export const BorderFrameStylePresetSchema = z.enum([
  "none",
  "airmail_stripes",
  "film_sprocket",
  "polaroid_mat",
  "stamp_scallop",
  "crt_bezel",
  "doodle_torn_dark",
]);

export const PersistentPlayerBadgeSchema = z
  .object({
    title: z.string().min(1).max(60),
    handle: z.string().min(1).max(40),
    accentColor: HexColorSchema.optional(),
  })
  .strict();

export const StopMotionFpsSchema = z.union([
  z.literal(60),
  z.literal(24),
  z.literal(15),
  z.literal(12),
]);

export const GlobalFxConfigSchema = z
  .object({
    filmGrain: z.number().min(0).max(1).default(0),
    vignette: z.number().min(0).max(1).default(0),
    scanlines: z.number().min(0).max(1).default(0),
    chromaticEdge: z.number().min(0).max(1).default(0),
    halftoneDots: z.number().min(0).max(1).default(0),
    paperTexture: z.number().min(0).max(1).default(0),
    lightLeak: LightLeakPresetSchema.default("none"),
    goboShadow: GoboShadowPresetSchema.default("none"),
    particles: ParticlesPresetSchema.default("none"),
    stopMotionFps: StopMotionFpsSchema.default(60),
    paperFoldCrease: z.number().min(0).max(1).default(0),
    halftoneOverlay: z.number().min(0).max(1).default(0),
    chromaticBeatBoost: z.number().min(0).max(1).default(0),
    borderFrameStyle: BorderFrameStylePresetSchema.default("none"),
    prismaticVignette: z.number().min(0).max(1).default(0),
    persistentPlayerBadge: PersistentPlayerBadgeSchema.optional(),
  })
  .strict();

export const AspectHintSchema = z.enum(["portrait", "square", "landscape"]);

export const AssetSlotRoleSchema = z.enum([
  "DEVICE_FRAME",
  "STICKER",
  "BACKGROUND",
  "LOGO",
]);

export const BackgroundThemeSchema = z.enum([
  "light",
  "dark",
  "lyrics",
  "custom",
]);

export const RibbonStyleSchema = z.enum([
  "dual_edge_waves",
  "diagonal_flow",
  "minimal_lines",
]);

export const FlightCueDirectionSchema = z.enum([
  "left_to_right",
  "right_to_left",
  "bottom_to_top_right",
]);

export const KineticTypoLayoutSchema = z.enum([
  "center_stack",
  "staggered_diagonal",
  "big_hook",
]);

export const KineticVisualStyleSchema = z.enum([
  "editorial",
  "neon_3d_grid",
  "red_tiles",
  "rgb_glitch_grid",
  "ticker_rings",
  "glow_particles",
  "strobe_bw",
  "radar_outro",
]);

export const VelocityCaptionStyleSchema = z.enum([
  "badge",
  "tiktok_bars",
  "tiktok_pills",
]);

export const VelocityJJStyleSchema = z.enum([
  "capcut_sway",
  "timur_flip",
  "classic",
]);

export const StickerPillSegmentSchema = z
  .object({
    text: z.string().min(1).max(60),
    variant: z.enum(["white", "black", "yellow"]).default("white"),
  })
  .strict();

export const CodeEditorThemeSchema = z.enum(["dark", "monokai", "dracula"]);

export const CodeEditorCameraModeSchema = z.enum(["window", "macro_follow"]);

export const ScrapbookPaperStyleSchema = z.enum([
  "warm_cream",
  "linen_beige",
  "vintage_kraft",
  "charcoal_paper",
]);

export const PolaroidSurfaceStyleSchema = z.enum([
  "wood_warm",
  "linen_light",
  "dark_desk",
]);

export const SunlitSurfaceStyleSchema = z.enum([
  "warm_wall",
  "cream_paper",
  "soft_charcoal",
]);

export const IosChatStyleSchema = z.enum([
  "imessage",
  "whatsapp_dark",
  "ios_lockscreen_notif",
]);

export const FilmStripOrientationSchema = z.enum(["vertical", "horizontal"]);

export const NewspaperPaperToneSchema = z.enum([
  "newsprint_warm",
  "editorial_white",
  "dark_zine",
]);

export const NotesPaperStyleSchema = z.enum([
  "apple_notes_light",
  "apple_notes_dark",
  "lined_journal",
]);

export const NotesEmphasisSchema = z.enum([
  "none",
  "circle_handdrawn",
  "underline_handdrawn",
  "highlight",
]);

export const CelebrationFrameShapeSchema = z.enum([
  "arch",
  "oval",
  "rounded_card",
  "stamp_scallop",
]);

export const CelebrationMoodSchema = z.enum([
  "warm_festive",
  "minimal_luxury",
  "pastel_playful",
]);

export const JjChoreographySchema = z.enum([
  "alight_4step",
  "whip_bounce",
  "pendulum_swing",
  "zoom_pump",
]);

export const BentoLayoutSchema = z.enum([
  "split_vertical_2",
  "split_horizontal_2",
  "trio_asym",
  "bento_4",
]);

export const CarouselArrangementSchema = z.enum([
  "curved_arc",
  "stacked_deck",
  "tilted_fan",
]);

export const KineticGridMoodSchema = z.enum([
  "cyber_blue",
  "aggressive_red",
  "mono_obsidian",
  "acid_lime",
]);

export const AudioVisualizerTypeSchema = z.enum([
  "circular_radar",
  "mirror_bars",
  "minimal_wave",
  "orbit_rings",
]);

// -----------------------------------------------------------------------------
// Editable Slots
// -----------------------------------------------------------------------------

export const MediaSlotSchema = z
  .object({
    slotId: z.string().regex(IDENTIFIER_REGEX),
    label: z.string().min(1).max(80),
    aspectHint: AspectHintSchema.default("portrait"),
    defaultUrl: z.string().min(1),
    cutoutUrl: z.string().min(1).optional(),
  })
  .strict();

export const TextSlotSchema = z
  .object({
    slotId: z.string().regex(IDENTIFIER_REGEX),
    label: z.string().min(1).max(80),
    defaultValue: z.string().min(1).max(300),
  })
  .strict();

export const AssetSlotSchema = z
  .object({
    slotId: z.string().regex(IDENTIFIER_REGEX),
    label: z.string().min(1).max(80),
    role: AssetSlotRoleSchema,
    defaultUrl: z.string().min(1),
  })
  .strict();

export const AudioSlotSchema = z
  .object({
    slotId: z.string().min(1),
    label: z.string().min(1),
    defaultUrl: z.string().min(1),
    startFromSec: z.number().min(0).default(0),
    volume: z.number().min(0).max(1).default(1),
  })
  .strict();

export const EditableSlotsSchema = z
  .object({
    photos: z.array(MediaSlotSchema),
    texts: z.array(TextSlotSchema),
    assets: z.array(AssetSlotSchema),
    audio: AudioSlotSchema.nullable().optional(),
  })
  .strict();

// -----------------------------------------------------------------------------
// Meta & Theme
// -----------------------------------------------------------------------------

export const BlueprintMetaSchema = z
  .object({
    title: z.string().min(1).max(120),
    width: z.union([z.literal(1080), z.literal(1920)]),
    height: z.union([z.literal(1920), z.literal(1080), z.literal(1350)]),
    fps: z.union([z.literal(30), z.literal(60)]),
    durationInFrames: z.number().int().min(60).max(7200),
    bpm: z.number().min(40).max(240).optional(),
    beatFrames: z.array(z.number().int().min(0)).optional(),
  })
  .strict();

export const BlueprintThemeSchema = z
  .object({
    lightBackground: HexColorSchema,
    darkBackground: HexColorSchema,
    lyricsBackground: HexColorSchema.optional(),
    primaryTextLight: HexColorSchema,
    primaryTextDark: HexColorSchema,
    accentColor: HexColorSchema,
    secondaryAccent: HexColorSchema,
    ribbonGradient: z.array(HexColorSchema).min(2).max(4).optional(),
    fontHeading: CuratedFontSchema,
    fontBody: CuratedFontSchema,
  })
  .strict();

// -----------------------------------------------------------------------------
// Camera, Transition & Timed Typography Primitives
// -----------------------------------------------------------------------------

export const CameraConfigSchema = z
  .object({
    zoomFrom: z.number().min(0.5).max(3.0),
    zoomTo: z.number().min(0.5).max(3.0),
    panX: z.number().min(-500).max(500).default(0),
    panY: z.number().min(-500).max(500).default(0),
    rotateDeg: z.number().min(-45).max(45).default(0),
    shakePreset: ShakePresetSchema,
    easing: EasingPresetSchema,
  })
  .strict();

export const TransitionConfigSchema = z
  .object({
    type: TransitionTypeSchema,
    durationFrames: z.number().int().min(0).max(60),
  })
  .strict();

export const PaletteLockSchema = z
  .object({
    background: HexColorSchema,
    primaryText: HexColorSchema,
    accent: HexColorSchema,
    secondaryAccent: HexColorSchema,
    surface: HexColorSchema.optional(),
  })
  .strict();

export const ArtDirectionConfigSchema = z
  .object({
    paletteLock: PaletteLockSchema.optional(),
    mood: z.string().max(120).optional(),
  })
  .strict();

export const TimedWordSchema = z
  .object({
    text: z.string().min(1).max(80),
    textSlotId: z.string().optional(),
    atFrame: z.number().int().min(0),
    endFrame: z.number().int().min(1).optional(),
    highlight: z.boolean().default(false),
    tiltDeg: z.number().min(-25).max(25).default(0),
    animation: TextAnimationPresetSchema.default("spring_pop"),
    textStyle: TextStylePresetSchema.default("solid"),
    bubbleTail: ComicBubbleTailSchema.optional(),
    fillColor: HexColorSchema.optional(),
    strokeColor: HexColorSchema.optional(),
    showWaveform: z.boolean().default(false),
  })
  .strict();

// -----------------------------------------------------------------------------
// Scene Base & 9 Scene Modules
// -----------------------------------------------------------------------------

const sceneBaseShape = {
  id: z.string().regex(IDENTIFIER_REGEX),
  startFrame: z.number().int().min(0),
  durationInFrames: z.number().int().min(15),
  backgroundTheme: BackgroundThemeSchema,
  customBackground: HexColorSchema.optional(),
  camera: CameraConfigSchema,
  transitionOut: TransitionConfigSchema,
};

export const DeviceCameraIntroPropsSchema = z
  .object({
    deviceAssetSlot: z.string(),
    lensGlint: z.boolean().default(true),
    zoomIntoLensAtEnd: z.boolean().default(true),
    words: z.array(TimedWordSchema).min(1),
  })
  .strict();

export const SceneDeviceCameraIntroSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("DEVICE_CAMERA_INTRO"),
    props: DeviceCameraIntroPropsSchema,
  })
  .strict();

export const PhoneMockupStagePropsSchema = z
  .object({
    deviceAssetSlot: z.string().optional(),
    photoSlot: z.string(),
    showDynamicIsland: z.boolean().default(true),
    initialTiltDeg: z.number().min(-30).max(30).default(8),
    slideDownAtFrame: z.number().int().min(0).optional(),
    words: z.array(TimedWordSchema),
  })
  .strict();

export const ScenePhoneMockupStageSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("PHONE_MOCKUP_STAGE"),
    props: PhoneMockupStagePropsSchema,
  })
  .strict();

export const SyncedLyricLineSchema = z
  .object({
    text: z.string().min(1),
    textSlotId: z.string().optional(),
    startFrame: z.number().int().min(0),
    endFrame: z.number().int().min(1),
    isFocusLine: z.boolean().default(false),
  })
  .strict();

export const SyncedLyricsViewPropsSchema = z
  .object({
    coverPhotoSlot: z.string(),
    songTitleSlot: z.string(),
    tiltDeg: z.number().min(-20).max(20).default(-6),
    lines: z.array(SyncedLyricLineSchema).min(1),
  })
  .strict();

export const SceneSyncedLyricsViewSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("SYNCED_LYRICS_VIEW"),
    props: SyncedLyricsViewPropsSchema,
  })
  .strict();

export const VinylTurntablePropsSchema = z
  .object({
    sleevePhotoSlot: z.string(),
    centerLabelPhotoSlot: z.string(),
    songTitleSlot: z.string(),
    showTonearm: z.boolean().default(true),
    spinRpm: z.number().min(10).max(78).default(33),
    accentUnderline: z.boolean().default(true),
    words: z.array(TimedWordSchema),
  })
  .strict();

export const SceneVinylTurntableSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("VINYL_TURNTABLE"),
    props: VinylTurntablePropsSchema,
  })
  .strict();

export const FlightCueSchema = z
  .object({
    startFrame: z.number().int().min(0),
    endFrame: z.number().int().min(1),
    direction: FlightCueDirectionSchema,
  })
  .strict();

export const RibbonPathTypographyPropsSchema = z
  .object({
    ribbonStyle: RibbonStyleSchema.default("dual_edge_waves"),
    pathAssetSlot: z.string().optional(),
    flightCues: z.array(FlightCueSchema).optional(),
    words: z.array(TimedWordSchema).min(1),
  })
  .strict();

export const SceneRibbonPathTypographySchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("RIBBON_PATH_TYPOGRAPHY"),
    props: RibbonPathTypographyPropsSchema,
  })
  .strict();

export const MusicPlayerOutroPropsSchema = z
  .object({
    deviceAssetSlot: z.string().optional(),
    coverPhotoSlot: z.string(),
    songTitleSlot: z.string(),
    subtitleSlot: z.string(),
    playerTintColor: HexColorSchema.optional(),
    tiltDeg: z.number().min(-20).max(20).default(-4),
    displayElapsed: z.string().default("0:24"),
    displayRemaining: z.string().default("-0:01"),
  })
  .strict();

export const SceneMusicPlayerOutroSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("MUSIC_PLAYER_OUTRO"),
    props: MusicPlayerOutroPropsSchema,
  })
  .strict();

export const PhotoVelocityCutPropsSchema = z
  .object({
    photoSlots: z.array(z.string()).min(1),
    cutFrames: z.array(z.number().int().min(0)).min(1),
    flashOnCut: z.boolean().default(true),
    directionalBlur: z.boolean().default(true),
    overlayCaptionSlot: z.string().optional(),
    secondaryCaptionSlot: z.string().optional(),
    centerStickerAssetSlot: z.string().optional(),
    watermarkSlot: z.string().optional(),
    captionStyle: VelocityCaptionStyleSchema.default("badge"),
    jjStyle: VelocityJJStyleSchema.default("capcut_sway"),
    introFlash: z.boolean().default(false),
    flipBeatStep: z.number().int().min(0).default(0),
    captionHideAtFrame: z.number().int().min(0).optional(),
    dropStartFrame: z.number().int().min(0).optional(),
    outroStartFrame: z.number().int().min(0).optional(),
    outroBgColor: HexColorSchema.default("#050714"),
    stickerLines: z.array(z.array(StickerPillSegmentSchema).min(1)).optional(),
  })
  .strict();

export const ScenePhotoVelocityCutSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("PHOTO_VELOCITY_CUT"),
    props: PhotoVelocityCutPropsSchema,
  })
  .strict();

export const KineticTypoSoloPropsSchema = z
  .object({
    layout: KineticTypoLayoutSchema.default("center_stack"),
    logoAssetSlot: z.string().optional(),
    visualStyle: KineticVisualStyleSchema.default("editorial"),
    tickerText: z.string().max(200).default(""),
    hudLabel: z.string().max(40).default(""),
    echoSubtitle: z.string().max(160).default(""),
    showBottomWaveform: z.boolean().default(false),
    words: z.array(TimedWordSchema).min(1),
  })
  .strict();

export const SceneKineticTypoSoloSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("KINETIC_TYPO_SOLO"),
    props: KineticTypoSoloPropsSchema,
  })
  .strict();

export const CodeEditorWindowPropsSchema = z
  .object({
    fileName: z.string().min(1).max(120),
    language: z.string().min(1).max(40),
    codeSnippet: z.string().min(1).max(4000),
    theme: CodeEditorThemeSchema.default("dark"),
    typingSpeed: z.number().min(1).max(120).default(24),
    highlightLines: z.array(z.number().int().min(1)).default([]),
    showTerminalOutput: z.boolean().default(false),
    terminalText: z.string().max(2000).default(""),
    tiltDeg: z.number().min(-25).max(25).default(0),
    cameraMode: CodeEditorCameraModeSchema.default("window"),
    breadcrumb: z.string().max(160).default(""),
    errorTokens: z.array(z.string().min(1)).default([]),
    lineStartFrames: z.array(z.number().int().min(0)).optional(),
  })
  .strict();

export const SceneCodeEditorWindowSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("CODE_EDITOR_WINDOW"),
    props: CodeEditorWindowPropsSchema,
  })
  .strict();

export const ScrapbookCollageJourneyPropsSchema = z
  .object({
    paperStyle: ScrapbookPaperStyleSchema.default("warm_cream"),
    photoSlots: z.array(z.string()).default([]),
    stickerAssetSlots: z.array(z.string()).default([]),
    wordSlotIds: z.array(z.string()).optional(),
    lineColor: HexColorSchema.default("#3E352D"),
    pillBgColor: HexColorSchema.default("#FBF8F1"),
    pillTextColor: HexColorSchema.default("#2B241E"),
    showZoomOutFinale: z.boolean().default(true),
    words: z.array(TimedWordSchema).min(1),
  })
  .strict();

export const SceneScrapbookCollageJourneySchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("SCRAPBOOK_COLLAGE_JOURNEY"),
    props: ScrapbookCollageJourneyPropsSchema,
  })
  .strict();

export const PolaroidTableShowcasePropsSchema = z
  .object({
    surfaceStyle: PolaroidSurfaceStyleSchema.default("wood_warm"),
    photoSlots: z.array(z.string()).min(1).max(6),
    centerPhotoSlot: z.string().optional(),
    centerTitleSlot: z.string().optional(),
    centerSubtitleSlot: z.string().optional(),
    polaroidCaptions: z.array(z.string().max(60)).default([]),
    sunlightIntensity: z.number().min(0).max(1).default(0.65),
  })
  .strict();

export const ScenePolaroidTableShowcaseSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("POLAROID_TABLE_SHOWCASE"),
    props: PolaroidTableShowcasePropsSchema,
  })
  .strict();

export const SunlitMinimalTypoPropsSchema = z
  .object({
    surfaceStyle: SunlitSurfaceStyleSchema.default("warm_wall"),
    blindsAngleDeg: z.number().min(-45).max(45).default(-24),
    sunlightTint: HexColorSchema.default("#FFE4B8"),
    textSlot: z.string().optional(),
    wordSlotIds: z.array(z.string()).optional(),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneSunlitMinimalTypoSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("SUNLIT_MINIMAL_TYPO"),
    props: SunlitMinimalTypoPropsSchema,
  })
  .strict();

export const IosChatMessageSchema = z
  .object({
    sender: z.string().min(1).max(60),
    text: z.string().min(1).max(240),
    textSlotId: z.string().optional(),
    atFrame: z.number().int().min(0),
    isMe: z.boolean().default(false),
    timeLabel: z.string().max(30).default("now"),
  })
  .strict();

export const IosChatNotificationPropsSchema = z
  .object({
    bgPhotoSlot: z.string().optional(),
    headerTitleSlot: z.string(),
    style: IosChatStyleSchema.default("imessage"),
    messages: z.array(IosChatMessageSchema).min(1),
  })
  .strict();

export const SceneIosChatNotificationSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("IOS_CHAT_NOTIFICATION"),
    props: IosChatNotificationPropsSchema,
  })
  .strict();

export const FilmStripRollPropsSchema = z
  .object({
    photoSlots: z.array(z.string()).min(1),
    orientation: FilmStripOrientationSchema.default("vertical"),
    filmStockLabel: z.string().max(60).default("KODAK PORTRA 400"),
    words: z.array(TimedWordSchema).default([]),
    stopDurationFrames: z.number().int().min(15).max(300).default(60),
  })
  .strict();

export const SceneFilmStripRollSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("FILM_STRIP_ROLL"),
    props: FilmStripRollPropsSchema,
  })
  .strict();

export const NewspaperMagazineCollagePropsSchema = z
  .object({
    mastheadSlot: z.string(),
    issueDateSlot: z.string(),
    headlineSlot: z.string(),
    photoSlots: z.array(z.string()).min(1),
    words: z.array(TimedWordSchema).default([]),
    highlightColor: HexColorSchema.default("#F4D35E"),
    paperTone: NewspaperPaperToneSchema.default("newsprint_warm"),
  })
  .strict();

export const SceneNewspaperMagazineCollageSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("NEWSPAPER_MAGAZINE_COLLAGE"),
    props: NewspaperMagazineCollagePropsSchema,
  })
  .strict();

export const NotesStoryLineSchema = z
  .object({
    text: z.string().min(1).max(200),
    textSlotId: z.string().optional(),
    startFrame: z.number().int().min(0),
    endFrame: z.number().int().min(1),
    emphasis: NotesEmphasisSchema.default("none"),
  })
  .strict();

export const NotesStoryTypingPropsSchema = z
  .object({
    dateHeaderSlot: z.string(),
    titleSlot: z.string(),
    photoSlot: z.string().optional(),
    paperStyle: NotesPaperStyleSchema.default("apple_notes_light"),
    lines: z.array(NotesStoryLineSchema).min(1),
  })
  .strict();

export const SceneNotesStoryTypingSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("NOTES_STORY_TYPING"),
    props: NotesStoryTypingPropsSchema,
  })
  .strict();

export const SpotifyWrappedCardPropsSchema = z
  .object({
    coverPhotoSlot: z.string(),
    titleSlot: z.string(),
    subtitleSlot: z.string(),
    statNumberSlot: z.string().optional(),
    statLabelSlot: z.string().optional(),
    gradientColors: z
      .array(HexColorSchema)
      .min(2)
      .max(4)
      .default(["#FF3B5C", "#7B2FF7", "#0E101A"]),
    tiltDeg: z.number().min(-25).max(25).default(-4),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneSpotifyWrappedCardSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("SPOTIFY_WRAPPED_CARD"),
    props: SpotifyWrappedCardPropsSchema,
  })
  .strict();

export const CelebrationGreetingStagePropsSchema = z
  .object({
    badgeTopSlot: z.string(),
    mainTitleSlot: z.string(),
    subtitleSlot: z.string(),
    photoSlots: z.array(z.string()).min(1).max(4),
    frameShape: CelebrationFrameShapeSchema.default("arch"),
    mood: CelebrationMoodSchema.default("warm_festive"),
  })
  .strict();

export const SceneCelebrationGreetingStageSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("CELEBRATION_GREETING_STAGE"),
    props: CelebrationGreetingStagePropsSchema,
  })
  .strict();

export const GlassAlbumShowcasePropsSchema = z
  .object({
    photoSlot: z.string(),
    titleSlot: z.string(),
    artistOrTagSlot: z.string(),
    stickerAssetSlot: z.string().optional(),
    words: z.array(TimedWordSchema).default([]),
    showWaveform: z.boolean().default(true),
  })
  .strict();

export const SceneGlassAlbumShowcaseSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("GLASS_ALBUM_SHOWCASE"),
    props: GlassAlbumShowcasePropsSchema,
  })
  .strict();

export const JjMulticamVelocityPropsSchema = z
  .object({
    photoSlots: z.array(z.string()).min(1),
    cutFrames: z.array(z.number().int().min(0)).min(1),
    choreography: JjChoreographySchema.default("alight_4step"),
    flashIntensity: z.number().min(0).max(1).default(0.55),
    rgbSplitOnBeat: z.boolean().default(true),
    blurIntensity: z.number().min(0).max(1).default(0.7),
    enable3DCamera: z.boolean().default(true),
    perspectivePx: z.number().min(500).max(3000).default(1150),
    panStrengthPx: z.number().min(0).max(400).default(110),
    zPunchPx: z.number().min(0).max(500).default(140),
    rotateYDeg: z.number().min(0).max(45).default(14),
    rotateZDeg: z.number().min(0).max(35).default(8),
    useMotionTile: z.boolean().default(true),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneJjMulticamVelocitySchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("JJ_MULTICAM_VELOCITY"),
    props: JjMulticamVelocityPropsSchema,
  })
  .strict();

export const SplitScreenBentoBeatPropsSchema = z
  .object({
    photoSlots: z.array(z.string()).min(2).max(4),
    layout: BentoLayoutSchema.default("bento_4"),
    animateOnBeat: z.boolean().default(true),
    gapPx: z.number().min(0).max(40).default(10),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneSplitScreenBentoBeatSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("SPLIT_SCREEN_BENTO_BEAT"),
    props: SplitScreenBentoBeatPropsSchema,
  })
  .strict();

export const ThreeDCardCarouselPropsSchema = z
  .object({
    photoSlots: z.array(z.string()).min(2).max(6),
    arrangement: CarouselArrangementSchema.default("curved_arc"),
    switchEveryFrames: z.number().int().min(15).max(300).default(60),
    switchFrames: z.array(z.number().int().min(0)).optional(),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneThreeDCardCarouselSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("THREE_D_CARD_CAROUSEL"),
    props: ThreeDCardCarouselPropsSchema,
  })
  .strict();

export const Kinetic3DGridStagePropsSchema = z
  .object({
    gridMood: KineticGridMoodSchema.default("cyber_blue"),
    showFloorGrid: z.boolean().default(true),
    showRedTiles3D: z.boolean().default(false),
    marqueeText: z.string().max(200).optional(),
    hudCode: z.string().max(40).optional(),
    rgbGlitchFrames: z.array(z.number().int().min(0)).default([]),
    words: z.array(TimedWordSchema).min(1),
  })
  .strict();

export const SceneKinetic3DGridStageSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("KINETIC_3D_GRID_STAGE"),
    props: Kinetic3DGridStagePropsSchema,
  })
  .strict();

export const VhsRetroCamcorderPropsSchema = z
  .object({
    photoSlots: z.array(z.string()).min(1),
    cutFrames: z.array(z.number().int().min(0)).min(1),
    dateStamp: z.string().max(40).default("DEC 28 2026"),
    camLabel: z.string().max(40).default("SP · 60FPS"),
    showRecBlink: z.boolean().default(true),
    trackingGlitchIntensity: z.number().min(0).max(1).default(0.45),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneVhsRetroCamcorderSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("VHS_RETRO_CAMCORDER"),
    props: VhsRetroCamcorderPropsSchema,
  })
  .strict();

export const MangaHalftonePanelPropsSchema = z
  .object({
    photoSlots: z.array(z.string()).min(1).max(3),
    panelAngleDeg: z.number().min(-25).max(25).default(-6),
    accentColor: HexColorSchema.default("#FF2438"),
    showSpeedlines: z.boolean().default(true),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneMangaHalftonePanelSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("MANGA_HALFTONE_PANEL"),
    props: MangaHalftonePanelPropsSchema,
  })
  .strict();

export const AudioSpectrumStagePropsSchema = z
  .object({
    centerPhotoSlot: z.string().optional(),
    titleSlot: z.string().optional(),
    visualizerType: AudioVisualizerTypeSchema.default("circular_radar"),
    accentColor: HexColorSchema.default("#E6FF2A"),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneAudioSpectrumStageSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("AUDIO_SPECTRUM_STAGE"),
    props: AudioSpectrumStagePropsSchema,
  })
  .strict();

export const KeyframeEasingSchema = z.union([
  EasingPresetSchema,
  z.tuple([z.number(), z.number(), z.number(), z.number()]),
]);

export const FreeformCanvasBackgroundTypeSchema = z.enum([
  "solid",
  "linear_gradient",
  "radial_gradient",
  "notebook_lined",
  "blueprint_grid",
  "comic_sunburst",
  "halftone_radial",
  "crumpled_kraft",
]);

export const FreeformCanvasBackgroundSchema = z
  .object({
    type: FreeformCanvasBackgroundTypeSchema,
    colors: z.array(HexColorSchema).min(1).max(4),
    angleDeg: z.number().min(-360).max(360).default(135),
    rayCount: z.number().int().min(6).max(48).optional(),
    spinDegPerSec: z.number().min(-90).max(90).optional(),
    grainOpacity: z.number().min(0).max(1).optional(),
  })
  .strict();

export const FreeformCameraKeyframeSchema = z
  .object({
    frame: z.number().int().min(0),
    x: z.number().optional(),
    y: z.number().optional(),
    z: z.number().optional(),
    scale: z.number().min(0.1).max(8).optional(),
    zoom: z.number().min(0.1).max(8).optional(),
    rotate: z.number().optional(),
    rotateZ: z.number().optional(),
    rotateX: z.number().optional(),
    rotateY: z.number().optional(),
    easing: KeyframeEasingSchema.optional(),
  })
  .strict();

export const FreeformLayerTypeSchema = z.enum([
  "image",
  "text",
  "shape",
  "svg_path",
  "glass_card",
  "gradient_orb",
  "starburst",
  "stamp_badge",
]);

export const FreeformBlendModeSchema = z.enum([
  "normal",
  "screen",
  "multiply",
  "overlay",
  "difference",
  "plus-lighter",
]);

export const FreeformLayerStyleSchema = z
  .object({
    widthPct: z.number().min(0).max(300).optional(),
    heightPct: z.number().min(0).max(300).optional(),
    borderRadius: z.number().min(0).max(9999).optional(),
    color: HexColorSchema.optional(),
    backgroundColor: HexColorSchema.optional(),
    borderColor: HexColorSchema.optional(),
    borderWidth: z.number().min(0).max(40).optional(),
    fontFamily: CuratedFontSchema.optional(),
    fontSize: z.number().min(8).max(400).optional(),
    fontWeight: z.number().min(100).max(900).optional(),
    textAlign: z.enum(["left", "center", "right"]).optional(),
    textShadow: z.string().max(240).optional(),
    boxShadow: z.string().max(240).optional(),
    backdropBlurPx: z.number().min(0).max(80).optional(),
    blendMode: FreeformBlendModeSchema.optional(),
    useMotionTile: z.boolean().optional(),
    objectFit: z.enum(["cover", "contain"]).optional(),
    useCutout: z.boolean().optional(),
    stickerOutline: z.boolean().optional(),
    duotoneEchoColor: HexColorSchema.optional(),
    textStyle: TextStylePresetSchema.optional(),
    textAnimation: TextAnimationPresetSchema.optional(),
    bubbleTail: ComicBubbleTailSchema.optional(),
    zPx: z.number().min(-3000).max(3000).optional(),
    depthBlurPx: z.number().min(0).max(60).optional(),
  })
  .strict();

export const FreeformLayerKeyframeSchema = z
  .object({
    frame: z.number().int().min(0),
    xPct: z.number().optional(),
    yPct: z.number().optional(),
    scale: z.number().min(0).max(10).optional(),
    scaleX: z.number().min(-10).max(10).optional(),
    scaleY: z.number().min(-10).max(10).optional(),
    rotate: z.number().optional(),
    rotateX: z.number().optional(),
    rotateY: z.number().optional(),
    skewX: z.number().optional(),
    opacity: z.number().min(0).max(1).optional(),
    blurPx: z.number().min(0).max(120).optional(),
    brightness: z.number().min(0).max(5).optional(),
    letterSpacingPx: z.number().min(-20).max(120).optional(),
    clipInsetTopPct: z.number().min(0).max(100).optional(),
    clipInsetBottomPct: z.number().min(0).max(100).optional(),
    strokeProgress: z.number().min(0).max(1).optional(),
    easing: KeyframeEasingSchema.optional(),
  })
  .strict();

export const FreeformBeatReactionSchema = z
  .object({
    enabled: z.boolean(),
    scaleBoost: z.number().min(-0.5).max(1.5).optional(),
    yKickPx: z.number().min(-200).max(200).optional(),
    rotateKickDeg: z.number().min(-45).max(45).optional(),
    blurKickPx: z.number().min(0).max(40).optional(),
    flashBoost: z.number().min(0).max(2).optional(),
    decayFrames: z.number().min(1).max(30).optional(),
  })
  .strict();

export const FreeformLayerSchema = z
  .object({
    id: z.string().min(1).max(80),
    type: FreeformLayerTypeSchema,
    zIndex: z.number().int(),
    zPx: z.number().min(-3000).max(3000).optional(),
    depthBlurPx: z.number().min(0).max(60).optional(),
    startFrame: z.number().int().min(0),
    endFrame: z.number().int().min(1),
    photoSlotId: z.string().optional(),
    textSlotId: z.string().optional(),
    assetSlotId: z.string().optional(),
    content: z.string().max(4000).optional(),
    style: FreeformLayerStyleSchema.default({}),
    keyframes: z.array(FreeformLayerKeyframeSchema),
    beatReaction: FreeformBeatReactionSchema.optional(),
  })
  .strict();

export const FreeformMotionCanvasPropsSchema = z
  .object({
    canvasBackground: FreeformCanvasBackgroundSchema,
    stopMotionFps: StopMotionFpsSchema.default(60),
    perspectivePx: z.number().min(200).max(4000).default(1200),
    worldSpaceMode: z.boolean().default(false),
    motionBlurIntensity: z.number().min(0).max(3).default(1),
    driftIntensity: z.number().min(0).max(2).default(1),
    cameraKeyframes: z.array(FreeformCameraKeyframeSchema).default([]),
    layers: z.array(FreeformLayerSchema).min(1).max(20),
  })
  .strict();

export const SceneFreeformMotionCanvasSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("FREEFORM_MOTION_CANVAS"),
    props: FreeformMotionCanvasPropsSchema,
  })
  .strict();

// -----------------------------------------------------------------------------
// Pack C — Mixed-Media, Paper-Craft & Pop-Art Motion (6 Modules)
// -----------------------------------------------------------------------------

export const PopartSpeechBubbleSchema = z
  .object({
    text: z.string().min(1).max(80),
    textSlotId: z.string().optional(),
    atFrame: z.number().int().min(0),
    endFrame: z.number().int().min(1).optional(),
    side: z.enum(["left", "right"]).default("left"),
    fillColor: HexColorSchema.optional(),
  })
  .strict();

export const NotebookStampCollagePropsSchema = z
  .object({
    photoSlot: z.string(),
    stampTextSlot: z.string().optional(),
    stampText: z.string().min(1).max(48).default("MILIKKU?"),
    stampColor: HexColorSchema.default("#C92A2A"),
    starburstColor: HexColorSchema.default("#FFD447"),
    symbolText: z.string().max(8).default("?"),
    pencilAssetSlot: z.string().optional(),
    scribbleAtFrame: z.number().int().min(0).default(84),
    stopMotionFps: StopMotionFpsSchema.default(15),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneNotebookStampCollageSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("NOTEBOOK_STAMP_COLLAGE"),
    props: NotebookStampCollagePropsSchema,
  })
  .strict();

export const PuzzleDuoStagePropsSchema = z
  .object({
    photoSlotA: z.string(),
    photoSlotB: z.string(),
    gridBgColor: HexColorSchema.default("#144272"),
    pieceAColor: HexColorSchema.default("#FF595E"),
    pieceBColor: HexColorSchema.default("#FFCA3A"),
    lockAtFrame: z.number().int().min(0).default(36),
    separateAtFrame: z.number().int().min(1).default(110),
    stopMotionFps: StopMotionFpsSchema.default(15),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const ScenePuzzleDuoStageSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("PUZZLE_DUO_STAGE"),
    props: PuzzleDuoStagePropsSchema,
  })
  .strict();

export const PopartSpeechStarburstPropsSchema = z
  .object({
    photoSlot: z.string(),
    sunburstPrimaryColor: HexColorSchema.default("#FF542E"),
    sunburstSecondaryColor: HexColorSchema.default("#FFD447"),
    starburstColor: HexColorSchema.default("#FFF3B0"),
    megaphoneColor: HexColorSchema.default("#2EC4B6"),
    megaphoneAssetSlot: z.string().optional(),
    revealAtFrame: z.number().int().min(0).default(72),
    bubbles: z.array(PopartSpeechBubbleSchema).default([]),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const ScenePopartSpeechStarburstSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("POPART_SPEECH_STARBURST"),
    props: PopartSpeechStarburstPropsSchema,
  })
  .strict();

export const AirmailAirplaneRevealPropsSchema = z
  .object({
    photoSlot: z.string(),
    sunburstPrimaryColor: HexColorSchema.default("#1D4E89"),
    sunburstSecondaryColor: HexColorSchema.default("#2B7DE9"),
    scrapTexts: z
      .array(z.string().min(1).max(40))
      .default(["UNTUKMU", "AIRMAIL", "MILIKKU?", "DEC 28", "BERKORBAN"]),
    unfoldAtFrame: z.number().int().min(0).default(54),
    showFlowers: z.boolean().default(true),
    crossOutStampText: z.string().max(40).optional(),
    crossOutStampSlot: z.string().optional(),
    crossOutAtFrame: z.number().int().min(0).default(114),
    pencilAssetSlot: z.string().optional(),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneAirmailAirplaneRevealSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("AIRMAIL_AIRPLANE_REVEAL"),
    props: AirmailAirplaneRevealPropsSchema,
  })
  .strict();

export const DuotoneVinylCutoutPropsSchema = z
  .object({
    photoSlot: z.string(),
    bgPrimaryColor: HexColorSchema.default("#FFF1CC"),
    halftoneDotColor: HexColorSchema.default("#FF6B9D"),
    duotoneEchoColor: HexColorSchema.default("#2563EB"),
    vinylAccentColor: HexColorSchema.default("#FF4D2D"),
    miniVinylCount: z.number().int().min(0).max(2).default(2),
    spinRpm: z.number().min(10).max(78).default(33),
    closingTapeText: z.string().max(60).optional(),
    closingTapeSlot: z.string().optional(),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneDuotoneVinylCutoutSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("DUOTONE_VINYL_CUTOUT"),
    props: DuotoneVinylCutoutPropsSchema,
  })
  .strict();

export const PostageStampLetterModeSchema = z.enum([
  "postage_stamp",
  "airmail_letter",
  "combined",
]);

export const PostageStampLetterFinalePropsSchema = z
  .object({
    mode: PostageStampLetterModeSchema.default("combined"),
    switchToLetterAtFrame: z.number().int().min(1).default(96),
    mainPhotoSlot: z.string(),
    polaroidPhotoSlots: z.array(z.string()).max(6).default([]),
    stampCaptionSlot: z.string().optional(),
    stampCaption: z.string().min(1).max(48).default("POS / UNTUKMU"),
    postmarkTopText: z.string().min(1).max(36).default("POS · UNTUKMU"),
    postmarkDateText: z.string().min(1).max(24).default("28 DEC 26"),
    tapeLabelText: z.string().min(1).max(48).default("SPECIAL DELIVERY"),
    wrongStampText: z.string().min(1).max(32).default("SALAH"),
    rightStampText: z.string().min(1).max(32).default("BENAR"),
    wrongStampSlot: z.string().optional(),
    rightStampSlot: z.string().optional(),
    stampFlipAtFrame: z.number().int().min(0).default(165),
    gridBgColor: HexColorSchema.default("#123C73"),
    letterSunburstPrimary: HexColorSchema.default("#FFBE0B"),
    letterSunburstSecondary: HexColorSchema.default("#FFD966"),
    pencilAssetSlot: z.string().optional(),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const ScenePostageStampLetterFinaleSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("POSTAGE_STAMP_LETTER_FINALE"),
    props: PostageStampLetterFinalePropsSchema,
  })
  .strict();

// -----------------------------------------------------------------------------
// Admin AI Code Forge — Dynamic Sandboxed React/Remotion Custom Module
// -----------------------------------------------------------------------------

export const CustomForgedModulePropsSchema = z
  .object({
    customModuleSlug: z.string().min(1).max(80),
    customModuleVersion: z.number().int().min(1).optional(),
    compiledJs: z.string().optional(),
    moduleConfig: z.record(z.string(), z.unknown()).default({}),
    words: z.array(TimedWordSchema).default([]),
    photoSlots: z.array(z.string()).default([]),
    textSlots: z.array(z.string()).default([]),
    assetSlots: z.array(z.string()).default([]),
  })
  .strict();

export const SceneCustomForgedModuleSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("CUSTOM_FORGED_MODULE"),
    props: CustomForgedModulePropsSchema,
  })
  .strict();

// -----------------------------------------------------------------------------
// Pack D — Batch 01 Reference Replication Modules (8 Modules)
// -----------------------------------------------------------------------------

export const CloudSkyStyleSchema = z.enum([
  "cobalt_dream",
  "sunset_peach",
  "twilight_lavender",
  "morning_pastel",
]);

export const CloudTypoStagePropsSchema = z
  .object({
    headlineSlot: z.string().optional(),
    headlineText: z.string().min(1).max(120).default("I hope"),
    scriptOverlaySlot: z.string().optional(),
    scriptOverlayText: z.string().max(120).optional(),
    subtitleSlot: z.string().optional(),
    subtitleText: z.string().max(120).optional(),
    skyStyle: CloudSkyStyleSchema.default("cobalt_dream"),
    cloudTintColor: HexColorSchema.default("#FFFFFF"),
    cloudShadowColor: HexColorSchema.default("#7C93C3"),
    scriptColor: HexColorSchema.default("#162354"),
    puffiness: z.number().min(0.2).max(2.5).default(1.15),
    showSunbeams: z.boolean().default(true),
    showCloudBirds: z.boolean().default(true),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneCloudTypoStageSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("CLOUD_TYPO_STAGE"),
    props: CloudTypoStagePropsSchema,
  })
  .strict();

export const IgChatMessageSchema = z
  .object({
    id: z.string().max(40).optional(),
    text: z.string().min(1).max(260),
    textSlotId: z.string().optional(),
    atFrame: z.number().int().min(0),
    isSender: z.boolean().default(false),
    reactionEmoji: z.string().max(12).optional(),
    reactionAtFrame: z.number().int().min(0).optional(),
    photoSlotId: z.string().optional(),
    isReelPreview: z.boolean().default(false),
    reelCaption: z.string().max(80).optional(),
    timeLabel: z.string().max(30).optional(),
  })
  .strict();

export const IgChatStoryPropsSchema = z
  .object({
    mode: z.enum(["dark", "light"]).default("dark"),
    avatarPhotoSlot: z.string().optional(),
    headerTitleSlot: z.string().optional(),
    headerTitle: z.string().min(1).max(60).default("katarinabluu"),
    subtitleSlot: z.string().optional(),
    subtitle: z.string().max(60).default("Active now"),
    senderBubbleFrom: HexColorSchema.default("#6B5BFF"),
    senderBubbleTo: HexColorSchema.default("#C837AB"),
    enable3DCameraFocus: z.boolean().default(true),
    showKeyboardBar: z.boolean().default(true),
    showTypingBeforeIncoming: z.boolean().default(true),
    messages: z.array(IgChatMessageSchema).min(1),
  })
  .strict();

export const SceneIgChatStorySchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("IG_CHAT_STORY"),
    props: IgChatStoryPropsSchema,
  })
  .strict();

export const HeavenlyParallaxCollagePropsSchema = z
  .object({
    subjectPhotoSlot: z.string(),
    bgPhotoSlot: z.string().optional(),
    headlineSlot: z.string().optional(),
    headlineText: z.string().max(100).optional(),
    scriptCaptionSlot: z.string().optional(),
    scriptCaptionText: z.string().max(120).optional(),
    skyColorTop: HexColorSchema.default("#082567"),
    skyColorBottom: HexColorSchema.default("#4DA1F7"),
    mistColor: HexColorSchema.default("#F4B8A8"),
    goldAccentColor: HexColorSchema.default("#F2C97D"),
    showPillars: z.boolean().default(true),
    showDoves: z.boolean().default(true),
    showMonsteraGold: z.boolean().default(true),
    showPrismaticVignette: z.boolean().default(true),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneHeavenlyParallaxCollageSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("HEAVENLY_PARALLAX_COLLAGE"),
    props: HeavenlyParallaxCollagePropsSchema,
  })
  .strict();

export const PastelMographStageModeSchema = z.enum([
  "cutout_morph",
  "strip_slice",
  "micro_grid_outro",
  "combined",
]);

export const PastelMographCutoutLyricsPropsSchema = z
  .object({
    photoSlots: z.array(z.string()).min(1),
    stageMode: PastelMographStageModeSchema.default("combined"),
    gridBgColor: HexColorSchema.default("#EFAAC4"),
    gridLineColor: HexColorSchema.default("#F8D6E4"),
    silhouetteColor: HexColorSchema.default("#F48FB1"),
    morphFromWord: z.string().min(1).max(40).default("berbeda"),
    morphToWord: z.string().min(1).max(40).default("bersama"),
    morphAtFrame: z.number().int().min(0).default(48),
    morphWordSlot: z.string().optional(),
    showEyeCensorBar: z.boolean().default(true),
    censorBarText: z.string().max(32).default("EYES ONLY"),
    showCurvedArrows: z.boolean().default(true),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const ScenePastelMographCutoutLyricsSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("PASTEL_MOGRAPH_CUTOUT_LYRICS"),
    props: PastelMographCutoutLyricsPropsSchema,
  })
  .strict();

export const SocialMultiAppModeSchema = z.enum([
  "ig_notes_search",
  "ig_profile_follow",
  "ios_reminder_dialog",
  "ig_story_carousel",
  "ig_feed_post",
  "tiktok_comment_reply",
  "ios_calendar_scroll",
  "spotify_green_lyrics",
  "spotify_now_playing",
]);

export const SocialUiMultiappStoryPropsSchema = z
  .object({
    uiMode: SocialMultiAppModeSchema.default("ig_profile_follow"),
    themeMode: z.enum(["dark", "light"]).default("dark"),
    primaryPhotoSlot: z.string().optional(),
    secondaryPhotoSlots: z.array(z.string()).default([]),
    titleSlot: z.string().optional(),
    titleText: z.string().min(1).max(80).default("@username"),
    subtitleSlot: z.string().optional(),
    subtitleText: z.string().max(80).default("Just now"),
    bodySlot: z.string().optional(),
    bodyText: z.string().max(240).default("Remember this moment?"),
    actionLabel: z.string().max(40).default("Follow"),
    triggerActionAtFrame: z.number().int().min(0).default(45),
    accentColor: HexColorSchema.default("#0095F6"),
    enable3DTilt: z.boolean().default(true),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneSocialUiMultiappStorySchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("SOCIAL_UI_MULTIAPP_STORY"),
    props: SocialUiMultiappStoryPropsSchema,
  })
  .strict();

export const DoodleFrameStickerJjPropsSchema = z
  .object({
    photoSlots: z.array(z.string()).min(1),
    cutFrames: z.array(z.number().int().min(0)).default([0, 45, 90, 135]),
    frameBgColor: HexColorSchema.default("#D8B4C4"),
    innerBorderColor: HexColorSchema.default("#FFF5F8"),
    cornerAccentColor: HexColorSchema.default("#18181B"),
    stickerOutlineColor: HexColorSchema.default("#FFFFFF"),
    stopMotionFps: StopMotionFpsSchema.default(15),
    showFaceDoodles: z.boolean().default(true),
    showOrbitTextRing: z.boolean().default(true),
    orbitRingText: z.string().max(80).default("ALWAYS WITH YOU ★ "),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneDoodleFrameStickerJjSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("DOODLE_FRAME_STICKER_JJ"),
    props: DoodleFrameStickerJjPropsSchema,
  })
  .strict();

export const TapedWallWorldJourneyPropsSchema = z
  .object({
    photoSlots: z.array(z.string()).min(1).max(6),
    wallColor: HexColorSchema.default("#E6DDD0"),
    tapeColor: HexColorSchema.default("#F4E8C1"),
    pinColor: HexColorSchema.default("#DC2626"),
    noteTitleSlot: z.string().optional(),
    noteTitleText: z.string().max(60).default("Memories"),
    noteBodySlot: z.string().optional(),
    noteBodyText: z.string().max(180).default("Every frame tells our story."),
    showOpenScrapbook: z.boolean().default(true),
    motionBlurIntensity: z.number().min(0).max(2.5).default(1.1),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneTapedWallWorldJourneySchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("TAPED_WALL_WORLD_JOURNEY"),
    props: TapedWallWorldJourneyPropsSchema,
  })
  .strict();

export const OrbitalSpaceLaserStagePropsSchema = z
  .object({
    photoSlot: z.string().optional(),
    headlineSlot: z.string().optional(),
    headlineText: z.string().min(1).max(100).default("ACROSS THE UNIVERSE"),
    subtitleSlot: z.string().optional(),
    subtitleText: z.string().max(100).optional(),
    laserColor: HexColorSchema.default("#38BDF8"),
    atmosphereColor: HexColorSchema.default("#2563EB"),
    laserStrikeAtFrame: z.number().int().min(0).default(42),
    showNightCityOverlay: z.boolean().default(true),
    words: z.array(TimedWordSchema).default([]),
  })
  .strict();

export const SceneOrbitalSpaceLaserStageSchema = z
  .object({
    ...sceneBaseShape,
    module: z.literal("ORBITAL_SPACE_LASER_STAGE"),
    props: OrbitalSpaceLaserStagePropsSchema,
  })
  .strict();

export const SceneSchema = z.discriminatedUnion("module", [
  SceneDeviceCameraIntroSchema,
  ScenePhoneMockupStageSchema,
  SceneSyncedLyricsViewSchema,
  SceneVinylTurntableSchema,
  SceneRibbonPathTypographySchema,
  SceneMusicPlayerOutroSchema,
  ScenePhotoVelocityCutSchema,
  SceneKineticTypoSoloSchema,
  SceneCodeEditorWindowSchema,
  SceneScrapbookCollageJourneySchema,
  ScenePolaroidTableShowcaseSchema,
  SceneSunlitMinimalTypoSchema,
  SceneIosChatNotificationSchema,
  SceneFilmStripRollSchema,
  SceneNewspaperMagazineCollageSchema,
  SceneNotesStoryTypingSchema,
  SceneSpotifyWrappedCardSchema,
  SceneCelebrationGreetingStageSchema,
  SceneGlassAlbumShowcaseSchema,
  SceneJjMulticamVelocitySchema,
  SceneSplitScreenBentoBeatSchema,
  SceneThreeDCardCarouselSchema,
  SceneKinetic3DGridStageSchema,
  SceneVhsRetroCamcorderSchema,
  SceneMangaHalftonePanelSchema,
  SceneAudioSpectrumStageSchema,
  SceneFreeformMotionCanvasSchema,
  SceneNotebookStampCollageSchema,
  ScenePuzzleDuoStageSchema,
  ScenePopartSpeechStarburstSchema,
  SceneAirmailAirplaneRevealSchema,
  SceneDuotoneVinylCutoutSchema,
  ScenePostageStampLetterFinaleSchema,
  SceneCustomForgedModuleSchema,
  SceneCloudTypoStageSchema,
  SceneIgChatStorySchema,
  SceneHeavenlyParallaxCollageSchema,
  ScenePastelMographCutoutLyricsSchema,
  SceneSocialUiMultiappStorySchema,
  SceneDoodleFrameStickerJjSchema,
  SceneTapedWallWorldJourneySchema,
  SceneOrbitalSpaceLaserStageSchema,
]);

// -----------------------------------------------------------------------------
// Root Blueprint Schema
// -----------------------------------------------------------------------------

export const MotionTemplateBlueprintSchema = z
  .object({
    version: z.literal("1.0"),
    meta: BlueprintMetaSchema,
    theme: BlueprintThemeSchema,
    editableSlots: EditableSlotsSchema,
    globalFx: GlobalFxConfigSchema.optional(),
    colorGrade: ColorGradePresetSchema.optional(),
    artDirection: ArtDirectionConfigSchema.optional(),
    scenes: z.array(SceneSchema).min(1).max(30),
  })
  .strict();

// -----------------------------------------------------------------------------
// Exported TypeScript Types
// -----------------------------------------------------------------------------

export type HexColor = z.infer<typeof HexColorSchema>;
export type CuratedFont = z.infer<typeof CuratedFontSchema>;
export type ShakePreset = z.infer<typeof ShakePresetSchema>;
export type EasingPreset = z.infer<typeof EasingPresetSchema>;
export type TransitionType = z.infer<typeof TransitionTypeSchema>;
export type TextAnimationPreset = z.infer<typeof TextAnimationPresetSchema>;
export type TextStylePreset = z.infer<typeof TextStylePresetSchema>;
export type ComicBubbleTail = z.infer<typeof ComicBubbleTailSchema>;
export type LightLeakPreset = z.infer<typeof LightLeakPresetSchema>;
export type GoboShadowPreset = z.infer<typeof GoboShadowPresetSchema>;
export type ParticlesPreset = z.infer<typeof ParticlesPresetSchema>;
export type ColorGradePreset = z.infer<typeof ColorGradePresetSchema>;
export type BorderFrameStylePreset = z.infer<
  typeof BorderFrameStylePresetSchema
>;
export type StopMotionFps = z.infer<typeof StopMotionFpsSchema>;
export type GlobalFxConfig = z.infer<typeof GlobalFxConfigSchema>;
export type AspectHint = z.infer<typeof AspectHintSchema>;
export type AssetSlotRole = z.infer<typeof AssetSlotRoleSchema>;
export type BackgroundTheme = z.infer<typeof BackgroundThemeSchema>;
export type RibbonStyle = z.infer<typeof RibbonStyleSchema>;
export type FlightCueDirection = z.infer<typeof FlightCueDirectionSchema>;
export type KineticTypoLayout = z.infer<typeof KineticTypoLayoutSchema>;
export type KineticVisualStyle = z.infer<typeof KineticVisualStyleSchema>;
export type VelocityCaptionStyle = z.infer<typeof VelocityCaptionStyleSchema>;
export type VelocityJJStyle = z.infer<typeof VelocityJJStyleSchema>;
export type StickerPillSegment = z.infer<typeof StickerPillSegmentSchema>;
export type CodeEditorTheme = z.infer<typeof CodeEditorThemeSchema>;
export type CodeEditorCameraMode = z.infer<typeof CodeEditorCameraModeSchema>;
export type ScrapbookPaperStyle = z.infer<typeof ScrapbookPaperStyleSchema>;
export type PolaroidSurfaceStyle = z.infer<typeof PolaroidSurfaceStyleSchema>;
export type SunlitSurfaceStyle = z.infer<typeof SunlitSurfaceStyleSchema>;

export type MediaSlot = z.infer<typeof MediaSlotSchema>;
export type TextSlot = z.infer<typeof TextSlotSchema>;
export type AssetSlot = z.infer<typeof AssetSlotSchema>;
export type AudioSlot = z.infer<typeof AudioSlotSchema>;
export type EditableSlots = z.infer<typeof EditableSlotsSchema>;
export type BlueprintMeta = z.infer<typeof BlueprintMetaSchema>;
export type BlueprintTheme = z.infer<typeof BlueprintThemeSchema>;
export type CameraConfig = z.infer<typeof CameraConfigSchema>;
export type TransitionConfig = z.infer<typeof TransitionConfigSchema>;
export type TimedWord = z.infer<typeof TimedWordSchema>;

export type SceneDeviceCameraIntro = z.infer<typeof SceneDeviceCameraIntroSchema>;
export type ScenePhoneMockupStage = z.infer<typeof ScenePhoneMockupStageSchema>;
export type SceneSyncedLyricsView = z.infer<typeof SceneSyncedLyricsViewSchema>;
export type SceneVinylTurntable = z.infer<typeof SceneVinylTurntableSchema>;
export type SceneRibbonPathTypography = z.infer<typeof SceneRibbonPathTypographySchema>;
export type SceneMusicPlayerOutro = z.infer<typeof SceneMusicPlayerOutroSchema>;
export type ScenePhotoVelocityCut = z.infer<typeof ScenePhotoVelocityCutSchema>;
export type SceneKineticTypoSolo = z.infer<typeof SceneKineticTypoSoloSchema>;
export type SceneCodeEditorWindow = z.infer<typeof SceneCodeEditorWindowSchema>;
export type SceneScrapbookCollageJourney = z.infer<
  typeof SceneScrapbookCollageJourneySchema
>;
export type ScenePolaroidTableShowcase = z.infer<
  typeof ScenePolaroidTableShowcaseSchema
>;
export type SceneSunlitMinimalTypo = z.infer<
  typeof SceneSunlitMinimalTypoSchema
>;
export type SceneIosChatNotification = z.infer<
  typeof SceneIosChatNotificationSchema
>;
export type SceneFilmStripRoll = z.infer<typeof SceneFilmStripRollSchema>;
export type SceneNewspaperMagazineCollage = z.infer<
  typeof SceneNewspaperMagazineCollageSchema
>;
export type SceneNotesStoryTyping = z.infer<typeof SceneNotesStoryTypingSchema>;
export type SceneSpotifyWrappedCard = z.infer<
  typeof SceneSpotifyWrappedCardSchema
>;
export type SceneCelebrationGreetingStage = z.infer<
  typeof SceneCelebrationGreetingStageSchema
>;
export type SceneGlassAlbumShowcase = z.infer<
  typeof SceneGlassAlbumShowcaseSchema
>;
export type SceneJjMulticamVelocity = z.infer<
  typeof SceneJjMulticamVelocitySchema
>;
export type SceneSplitScreenBentoBeat = z.infer<
  typeof SceneSplitScreenBentoBeatSchema
>;
export type SceneThreeDCardCarousel = z.infer<
  typeof SceneThreeDCardCarouselSchema
>;
export type SceneKinetic3DGridStage = z.infer<
  typeof SceneKinetic3DGridStageSchema
>;
export type SceneVhsRetroCamcorder = z.infer<
  typeof SceneVhsRetroCamcorderSchema
>;
export type SceneMangaHalftonePanel = z.infer<
  typeof SceneMangaHalftonePanelSchema
>;
export type SceneAudioSpectrumStage = z.infer<
  typeof SceneAudioSpectrumStageSchema
>;
export type KeyframeEasing = z.infer<typeof KeyframeEasingSchema>;
export type FreeformCanvasBackground = z.infer<
  typeof FreeformCanvasBackgroundSchema
>;
export type FreeformCameraKeyframe = z.infer<
  typeof FreeformCameraKeyframeSchema
>;
export type FreeformLayerType = z.infer<typeof FreeformLayerTypeSchema>;
export type FreeformBlendMode = z.infer<typeof FreeformBlendModeSchema>;
export type FreeformLayerStyle = z.infer<typeof FreeformLayerStyleSchema>;
export type FreeformLayerKeyframe = z.infer<typeof FreeformLayerKeyframeSchema>;
export type FreeformBeatReaction = z.infer<typeof FreeformBeatReactionSchema>;
export type FreeformLayer = z.infer<typeof FreeformLayerSchema>;
export type SceneFreeformMotionCanvas = z.infer<
  typeof SceneFreeformMotionCanvasSchema
>;
export type PopartSpeechBubble = z.infer<typeof PopartSpeechBubbleSchema>;
export type PostageStampLetterMode = z.infer<
  typeof PostageStampLetterModeSchema
>;
export type SceneNotebookStampCollage = z.infer<
  typeof SceneNotebookStampCollageSchema
>;
export type ScenePuzzleDuoStage = z.infer<typeof ScenePuzzleDuoStageSchema>;
export type ScenePopartSpeechStarburst = z.infer<
  typeof ScenePopartSpeechStarburstSchema
>;
export type SceneAirmailAirplaneReveal = z.infer<
  typeof SceneAirmailAirplaneRevealSchema
>;
export type SceneDuotoneVinylCutout = z.infer<
  typeof SceneDuotoneVinylCutoutSchema
>;
export type ScenePostageStampLetterFinale = z.infer<
  typeof ScenePostageStampLetterFinaleSchema
>;
export type CustomForgedModuleProps = z.infer<
  typeof CustomForgedModulePropsSchema
>;
export type SceneCustomForgedModule = z.infer<
  typeof SceneCustomForgedModuleSchema
>;
export type PersistentPlayerBadge = z.infer<typeof PersistentPlayerBadgeSchema>;
export type CloudSkyStyle = z.infer<typeof CloudSkyStyleSchema>;
export type IgChatMessage = z.infer<typeof IgChatMessageSchema>;
export type PastelMographStageMode = z.infer<
  typeof PastelMographStageModeSchema
>;
export type SocialMultiAppMode = z.infer<typeof SocialMultiAppModeSchema>;
export type SceneCloudTypoStage = z.infer<typeof SceneCloudTypoStageSchema>;
export type SceneIgChatStory = z.infer<typeof SceneIgChatStorySchema>;
export type SceneHeavenlyParallaxCollage = z.infer<
  typeof SceneHeavenlyParallaxCollageSchema
>;
export type ScenePastelMographCutoutLyrics = z.infer<
  typeof ScenePastelMographCutoutLyricsSchema
>;
export type SceneSocialUiMultiappStory = z.infer<
  typeof SceneSocialUiMultiappStorySchema
>;
export type SceneDoodleFrameStickerJj = z.infer<
  typeof SceneDoodleFrameStickerJjSchema
>;
export type SceneTapedWallWorldJourney = z.infer<
  typeof SceneTapedWallWorldJourneySchema
>;
export type SceneOrbitalSpaceLaserStage = z.infer<
  typeof SceneOrbitalSpaceLaserStageSchema
>;

export type PaletteLock = z.infer<typeof PaletteLockSchema>;
export type ArtDirectionConfig = z.infer<typeof ArtDirectionConfigSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type MotionTemplateBlueprint = z.infer<typeof MotionTemplateBlueprintSchema>;
export type MotionTemplateBlueprintInput = z.input<typeof MotionTemplateBlueprintSchema>;
