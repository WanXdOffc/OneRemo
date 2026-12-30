"""Pydantic v2 Blueprint JSON validators.

Single Source of Truth Sync: shared/blueprint.schema.json (v1.0).
Any change to shared/blueprint.schema.json MUST be mirrored here and in
packages/remotion/src/schema.ts.
"""

from __future__ import annotations

from typing import Annotated, Any, Literal, Optional, Union

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

HEX_COLOR_PATTERN = r"^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$"
IDENTIFIER_PATTERN = r"^[a-z0-9_]+$"

HexColor = Annotated[str, StringConstraints(pattern=HEX_COLOR_PATTERN)]
Identifier = Annotated[str, StringConstraints(pattern=IDENTIFIER_PATTERN)]

CuratedFont = Literal[
    # Editorial & Luxury Serif
    "Playfair Display",
    "Instrument Serif",
    "Cormorant Garamond",
    "DM Serif Display",
    "Bodoni Moda",
    # Clean UI & Modern Sans
    "Plus Jakarta Sans",
    "Inter",
    "DM Sans",
    "Outfit",
    "Manrope",
    "Poppins",
    # Bold Display, Kinetic & Promo
    "Syne",
    "Space Grotesk",
    "Bricolage Grotesque",
    "Unbounded",
    "Anton",
    "Bebas Neue",
    "Oswald",
    "Archivo Black",
    "Montserrat",
    # Handwritten, Scrapbook & Polaroid
    "Caveat",
    "Reenie Beanie",
    "Shadows Into Light",
    "Homemade Apple",
    "Dancing Script",
    "Satisfy",
    "Allura",
    "Sacramento",
    # Tech, Coding, HUD & Cyber
    "JetBrains Mono",
    "Space Mono",
    "Fira Code",
    "Orbitron",
    "Silkscreen",
    "VT323",
    # Retro Bubble & Groovy Serif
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
    # Comic, Stamp & Impact Bold
    "Bangers",
    "Bungee",
    "Rubik Mono One",
    "Black Ops One",
    "Staatliches",
    "Permanent Marker",
    "Rock Salt",
    "Special Elite",
    "Luckiest Guy",
    # Expressive Serif Italic & Magazine
    "Lora",
    "Merriweather",
    "Libre Baskerville",
    "Abril Fatface",
    "Yeseva One",
    "Newsreader",
    # Clean Geometric & Modern Kinetic
    "Sora",
    "Archivo",
    "Lexend",
    "Rubik",
    "Kanit",
]

ShakePreset = Literal[
    "none",
    "subtle_handheld",
    "dreamy_float",
    "beat_punch",
    "alight_bounce",
    "heavy_bass",
    "glitch_jitter",
    "impact_micro",
    "orbit_tilt",
]

EasingPreset = Literal[
    "linear",
    "easeOut",
    "easeInOut",
    "expoOut",
    "springSnappy",
    "springSmooth",
]

TransitionType = Literal[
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
]

TextAnimationPreset = Literal[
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
]

TextStylePreset = Literal[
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
]

ComicBubbleTail = Literal["left", "right", "bottom"]

LightLeakPreset = Literal[
    "none",
    "warm_amber",
    "vintage_burn",
    "prism_rainbow",
    "cool_cyan",
    "rose_glow",
    "prismatic_vignette",
]

GoboShadowPreset = Literal[
    "none",
    "window_blinds",
    "leaf_dapple",
]

ParticlesPreset = Literal[
    "none",
    "floating_dust",
    "snow_soft",
    "bokeh_warm",
    "confetti_minimal",
    "embers_spark",
    "rain_streaks",
    "sky_mist",
]

ColorGradePreset = Literal[
    "none",
    "warm_kodak",
    "cool_cinema",
    "bw_editorial",
    "pastel_dream",
    "cyber_neon",
    "muted_film",
    "sunset_golden",
    "moody_teal",
]

BorderFrameStylePreset = Literal[
    "none",
    "airmail_stripes",
    "film_sprocket",
    "polaroid_mat",
    "stamp_scallop",
    "crt_bezel",
    "doodle_torn_dark",
]

StopMotionFpsPreset = Literal[60, 24, 15, 12]

AspectHint = Literal["portrait", "square", "landscape"]
AssetSlotRole = Literal["DEVICE_FRAME", "STICKER", "BACKGROUND", "LOGO"]
BackgroundTheme = Literal["light", "dark", "lyrics", "custom"]
RibbonStyle = Literal["dual_edge_waves", "diagonal_flow", "minimal_lines"]
FlightCueDirection = Literal["left_to_right", "right_to_left", "bottom_to_top_right"]
KineticTypoLayout = Literal["center_stack", "staggered_diagonal", "big_hook"]
KineticVisualStyle = Literal[
    "editorial",
    "neon_3d_grid",
    "red_tiles",
    "rgb_glitch_grid",
    "ticker_rings",
    "glow_particles",
    "strobe_bw",
    "radar_outro",
]
VelocityCaptionStyle = Literal["badge", "tiktok_bars", "tiktok_pills"]
VelocityJJStyle = Literal["capcut_sway", "timur_flip", "classic"]
StickerPillVariant = Literal["white", "black", "yellow"]
CodeEditorTheme = Literal["dark", "monokai", "dracula"]
CodeEditorCameraMode = Literal["window", "macro_follow"]
ScrapbookPaperStyle = Literal[
    "warm_cream", "linen_beige", "vintage_kraft", "charcoal_paper"
]
PolaroidSurfaceStyle = Literal["wood_warm", "linen_light", "dark_desk"]
SunlitSurfaceStyle = Literal["warm_wall", "cream_paper", "soft_charcoal"]
IosChatStyle = Literal["imessage", "whatsapp_dark", "ios_lockscreen_notif"]
FilmStripOrientation = Literal["vertical", "horizontal"]
NewspaperPaperTone = Literal["newsprint_warm", "editorial_white", "dark_zine"]
NotesPaperStyle = Literal["apple_notes_light", "apple_notes_dark", "lined_journal"]
NotesEmphasis = Literal["none", "circle_handdrawn", "underline_handdrawn", "highlight"]
CelebrationFrameShape = Literal["arch", "oval", "rounded_card", "stamp_scallop"]
CelebrationMood = Literal["warm_festive", "minimal_luxury", "pastel_playful"]
JjChoreography = Literal[
    "alight_4step", "whip_bounce", "pendulum_swing", "zoom_pump"
]
BentoLayout = Literal[
    "split_vertical_2", "split_horizontal_2", "trio_asym", "bento_4"
]
CarouselArrangement = Literal["curved_arc", "stacked_deck", "tilted_fan"]
KineticGridMood = Literal[
    "cyber_blue", "aggressive_red", "mono_obsidian", "acid_lime"
]
AudioVisualizerType = Literal[
    "circular_radar", "mirror_bars", "minimal_wave", "orbit_rings"
]


class StrictBlueprintModel(BaseModel):
    """Base model forbidding unexpected fields to match JSON Schema strictness."""

    model_config = ConfigDict(extra="forbid")


# -----------------------------------------------------------------------------
# Editable Slots
# -----------------------------------------------------------------------------


class MediaSlot(StrictBlueprintModel):
    slotId: Identifier
    label: str = Field(min_length=1, max_length=80)
    aspectHint: AspectHint = "portrait"
    defaultUrl: str = Field(min_length=1)
    cutoutUrl: Optional[str] = Field(default=None, min_length=1)


class TextSlot(StrictBlueprintModel):
    slotId: Identifier
    label: str = Field(min_length=1, max_length=80)
    defaultValue: str = Field(min_length=1, max_length=300)


class AssetSlot(StrictBlueprintModel):
    slotId: Identifier
    label: str = Field(min_length=1, max_length=80)
    role: AssetSlotRole
    defaultUrl: str = Field(min_length=1)


class AudioSlot(StrictBlueprintModel):
    slotId: str = Field(min_length=1)
    label: str = Field(min_length=1)
    defaultUrl: str = Field(min_length=1)
    startFromSec: float = Field(default=0, ge=0)
    volume: float = Field(default=1, ge=0, le=1)


class EditableSlots(StrictBlueprintModel):
    photos: list[MediaSlot]
    texts: list[TextSlot]
    assets: list[AssetSlot]
    audio: Optional[AudioSlot] = None


# -----------------------------------------------------------------------------
# Meta & Theme
# -----------------------------------------------------------------------------


class BlueprintMeta(StrictBlueprintModel):
    title: str = Field(min_length=1, max_length=120)
    width: Literal[1080, 1920]
    height: Literal[1920, 1080, 1350]
    fps: Literal[30, 60]
    durationInFrames: int = Field(ge=60, le=7200)
    bpm: Optional[float] = Field(default=None, ge=40, le=240)
    beatFrames: Optional[list[Annotated[int, Field(ge=0)]]] = None


class BlueprintTheme(StrictBlueprintModel):
    lightBackground: HexColor
    darkBackground: HexColor
    lyricsBackground: Optional[HexColor] = None
    primaryTextLight: HexColor
    primaryTextDark: HexColor
    accentColor: HexColor
    secondaryAccent: HexColor
    ribbonGradient: Optional[list[HexColor]] = Field(
        default=None, min_length=2, max_length=4
    )
    fontHeading: CuratedFont
    fontBody: CuratedFont


# -----------------------------------------------------------------------------
# Camera, Transition & Timed Typography Primitives
# -----------------------------------------------------------------------------


class CameraConfig(StrictBlueprintModel):
    zoomFrom: float = Field(ge=0.5, le=3.0)
    zoomTo: float = Field(ge=0.5, le=3.0)
    panX: float = Field(default=0, ge=-500, le=500)
    panY: float = Field(default=0, ge=-500, le=500)
    rotateDeg: float = Field(default=0, ge=-45, le=45)
    shakePreset: ShakePreset
    easing: EasingPreset


class TransitionConfig(StrictBlueprintModel):
    type: TransitionType
    durationFrames: int = Field(ge=0, le=60)


class PersistentPlayerBadge(StrictBlueprintModel):
    title: str = Field(min_length=1, max_length=60)
    handle: str = Field(min_length=1, max_length=40)
    accentColor: Optional[HexColor] = None


class GlobalFxConfig(StrictBlueprintModel):
    filmGrain: float = Field(default=0.0, ge=0.0, le=1.0)
    vignette: float = Field(default=0.0, ge=0.0, le=1.0)
    scanlines: float = Field(default=0.0, ge=0.0, le=1.0)
    chromaticEdge: float = Field(default=0.0, ge=0.0, le=1.0)
    halftoneDots: float = Field(default=0.0, ge=0.0, le=1.0)
    paperTexture: float = Field(default=0.0, ge=0.0, le=1.0)
    lightLeak: LightLeakPreset = "none"
    goboShadow: GoboShadowPreset = "none"
    particles: ParticlesPreset = "none"
    stopMotionFps: StopMotionFpsPreset = 60
    paperFoldCrease: float = Field(default=0.0, ge=0.0, le=1.0)
    halftoneOverlay: float = Field(default=0.0, ge=0.0, le=1.0)
    chromaticBeatBoost: float = Field(default=0.0, ge=0.0, le=1.0)
    borderFrameStyle: BorderFrameStylePreset = "none"
    prismaticVignette: float = Field(default=0.0, ge=0.0, le=1.0)
    persistentPlayerBadge: Optional[PersistentPlayerBadge] = None


class PaletteLock(StrictBlueprintModel):
    background: HexColor
    primaryText: HexColor
    accent: HexColor
    secondaryAccent: HexColor
    surface: Optional[HexColor] = None


class ArtDirectionConfig(StrictBlueprintModel):
    paletteLock: Optional[PaletteLock] = None
    mood: Optional[str] = Field(default=None, max_length=120)


class TimedWord(StrictBlueprintModel):
    text: str = Field(min_length=1, max_length=80)
    textSlotId: Optional[str] = None
    atFrame: int = Field(ge=0)
    endFrame: Optional[int] = Field(default=None, ge=1)
    highlight: bool = False
    tiltDeg: float = Field(default=0, ge=-25, le=25)
    animation: TextAnimationPreset = "spring_pop"
    textStyle: TextStylePreset = "solid"
    bubbleTail: Optional[ComicBubbleTail] = None
    fillColor: Optional[HexColor] = None
    strokeColor: Optional[HexColor] = None
    showWaveform: bool = False


# -----------------------------------------------------------------------------
# Scene Base & 9 Scene Modules
# -----------------------------------------------------------------------------


class SceneBase(StrictBlueprintModel):
    id: Identifier
    startFrame: int = Field(ge=0)
    durationInFrames: int = Field(ge=15)
    backgroundTheme: BackgroundTheme
    customBackground: Optional[HexColor] = None
    camera: CameraConfig
    transitionOut: TransitionConfig


class DeviceCameraIntroProps(StrictBlueprintModel):
    deviceAssetSlot: str
    lensGlint: bool = True
    zoomIntoLensAtEnd: bool = True
    words: list[TimedWord] = Field(min_length=1)


class SceneDeviceCameraIntro(SceneBase):
    module: Literal["DEVICE_CAMERA_INTRO"]
    props: DeviceCameraIntroProps


class PhoneMockupStageProps(StrictBlueprintModel):
    deviceAssetSlot: Optional[str] = None
    photoSlot: str
    showDynamicIsland: bool = True
    initialTiltDeg: float = Field(default=8, ge=-30, le=30)
    slideDownAtFrame: Optional[int] = Field(default=None, ge=0)
    words: list[TimedWord]


class ScenePhoneMockupStage(SceneBase):
    module: Literal["PHONE_MOCKUP_STAGE"]
    props: PhoneMockupStageProps


class SyncedLyricLine(StrictBlueprintModel):
    text: str = Field(min_length=1)
    textSlotId: Optional[str] = None
    startFrame: int = Field(ge=0)
    endFrame: int = Field(ge=1)
    isFocusLine: bool = False


class SyncedLyricsViewProps(StrictBlueprintModel):
    coverPhotoSlot: str
    songTitleSlot: str
    tiltDeg: float = Field(default=-6, ge=-20, le=20)
    lines: list[SyncedLyricLine] = Field(min_length=1)


class SceneSyncedLyricsView(SceneBase):
    module: Literal["SYNCED_LYRICS_VIEW"]
    props: SyncedLyricsViewProps


class VinylTurntableProps(StrictBlueprintModel):
    sleevePhotoSlot: str
    centerLabelPhotoSlot: str
    songTitleSlot: str
    showTonearm: bool = True
    spinRpm: float = Field(default=33, ge=10, le=78)
    accentUnderline: bool = True
    words: list[TimedWord]


class SceneVinylTurntable(SceneBase):
    module: Literal["VINYL_TURNTABLE"]
    props: VinylTurntableProps


class FlightCue(StrictBlueprintModel):
    startFrame: int = Field(ge=0)
    endFrame: int = Field(ge=1)
    direction: FlightCueDirection


class RibbonPathTypographyProps(StrictBlueprintModel):
    ribbonStyle: RibbonStyle = "dual_edge_waves"
    pathAssetSlot: Optional[str] = None
    flightCues: Optional[list[FlightCue]] = None
    words: list[TimedWord] = Field(min_length=1)


class SceneRibbonPathTypography(SceneBase):
    module: Literal["RIBBON_PATH_TYPOGRAPHY"]
    props: RibbonPathTypographyProps


class MusicPlayerOutroProps(StrictBlueprintModel):
    deviceAssetSlot: Optional[str] = None
    coverPhotoSlot: str
    songTitleSlot: str
    subtitleSlot: str
    playerTintColor: Optional[HexColor] = None
    tiltDeg: float = Field(default=-4, ge=-20, le=20)
    displayElapsed: str = "0:24"
    displayRemaining: str = "-0:01"


class SceneMusicPlayerOutro(SceneBase):
    module: Literal["MUSIC_PLAYER_OUTRO"]
    props: MusicPlayerOutroProps


class StickerPillSegment(StrictBlueprintModel):
    text: str = Field(min_length=1, max_length=60)
    variant: StickerPillVariant = "white"


class PhotoVelocityCutProps(StrictBlueprintModel):
    photoSlots: list[str] = Field(min_length=1)
    cutFrames: list[Annotated[int, Field(ge=0)]] = Field(min_length=1)
    flashOnCut: bool = True
    directionalBlur: bool = True
    overlayCaptionSlot: Optional[str] = None
    secondaryCaptionSlot: Optional[str] = None
    centerStickerAssetSlot: Optional[str] = None
    watermarkSlot: Optional[str] = None
    captionStyle: VelocityCaptionStyle = "badge"
    jjStyle: VelocityJJStyle = "capcut_sway"
    introFlash: bool = False
    flipBeatStep: int = Field(default=0, ge=0)
    captionHideAtFrame: Optional[int] = Field(default=None, ge=0)
    dropStartFrame: Optional[int] = Field(default=None, ge=0)
    outroStartFrame: Optional[int] = Field(default=None, ge=0)
    outroBgColor: HexColor = "#050714"
    stickerLines: Optional[list[list[StickerPillSegment]]] = None


class ScenePhotoVelocityCut(SceneBase):
    module: Literal["PHOTO_VELOCITY_CUT"]
    props: PhotoVelocityCutProps


class KineticTypoSoloProps(StrictBlueprintModel):
    layout: KineticTypoLayout = "center_stack"
    logoAssetSlot: Optional[str] = None
    visualStyle: KineticVisualStyle = "editorial"
    tickerText: str = Field(default="", max_length=200)
    hudLabel: str = Field(default="", max_length=40)
    echoSubtitle: str = Field(default="", max_length=160)
    showBottomWaveform: bool = False
    words: list[TimedWord] = Field(min_length=1)


class SceneKineticTypoSolo(SceneBase):
    module: Literal["KINETIC_TYPO_SOLO"]
    props: KineticTypoSoloProps


class CodeEditorWindowProps(StrictBlueprintModel):
    fileName: str = Field(min_length=1, max_length=120)
    language: str = Field(min_length=1, max_length=40)
    codeSnippet: str = Field(min_length=1, max_length=4000)
    theme: CodeEditorTheme = "dark"
    typingSpeed: float = Field(default=24, ge=1, le=120)
    highlightLines: list[Annotated[int, Field(ge=1)]] = Field(default_factory=list)
    showTerminalOutput: bool = False
    terminalText: str = Field(default="", max_length=2000)
    tiltDeg: float = Field(default=0, ge=-25, le=25)
    cameraMode: CodeEditorCameraMode = "window"
    breadcrumb: str = Field(default="", max_length=160)
    errorTokens: list[Annotated[str, Field(min_length=1)]] = Field(default_factory=list)
    lineStartFrames: Optional[list[Annotated[int, Field(ge=0)]]] = None


class SceneCodeEditorWindow(SceneBase):
    module: Literal["CODE_EDITOR_WINDOW"]
    props: CodeEditorWindowProps


class ScrapbookCollageJourneyProps(StrictBlueprintModel):
    paperStyle: ScrapbookPaperStyle = "warm_cream"
    photoSlots: list[str] = Field(default_factory=list)
    stickerAssetSlots: list[str] = Field(default_factory=list)
    wordSlotIds: Optional[list[str]] = None
    lineColor: HexColor = "#3E352D"
    pillBgColor: HexColor = "#FBF8F1"
    pillTextColor: HexColor = "#2B241E"
    showZoomOutFinale: bool = True
    words: list[TimedWord] = Field(min_length=1)


class SceneScrapbookCollageJourney(SceneBase):
    module: Literal["SCRAPBOOK_COLLAGE_JOURNEY"]
    props: ScrapbookCollageJourneyProps


class PolaroidTableShowcaseProps(StrictBlueprintModel):
    surfaceStyle: PolaroidSurfaceStyle = "wood_warm"
    photoSlots: list[str] = Field(min_length=1, max_length=6)
    centerPhotoSlot: Optional[str] = None
    centerTitleSlot: Optional[str] = None
    centerSubtitleSlot: Optional[str] = None
    polaroidCaptions: list[Annotated[str, Field(max_length=60)]] = Field(
        default_factory=list
    )
    sunlightIntensity: float = Field(default=0.65, ge=0, le=1)


class ScenePolaroidTableShowcase(SceneBase):
    module: Literal["POLAROID_TABLE_SHOWCASE"]
    props: PolaroidTableShowcaseProps


class SunlitMinimalTypoProps(StrictBlueprintModel):
    surfaceStyle: SunlitSurfaceStyle = "warm_wall"
    blindsAngleDeg: float = Field(default=-24, ge=-45, le=45)
    sunlightTint: HexColor = "#FFE4B8"
    textSlot: Optional[str] = None
    wordSlotIds: Optional[list[str]] = None
    words: list[TimedWord] = Field(default_factory=list)


class SceneSunlitMinimalTypo(SceneBase):
    module: Literal["SUNLIT_MINIMAL_TYPO"]
    props: SunlitMinimalTypoProps


class IosChatMessage(StrictBlueprintModel):
    sender: str = Field(min_length=1, max_length=60)
    text: str = Field(min_length=1, max_length=240)
    textSlotId: Optional[str] = None
    atFrame: int = Field(ge=0)
    isMe: bool = False
    timeLabel: str = Field(default="now", max_length=30)


class IosChatNotificationProps(StrictBlueprintModel):
    bgPhotoSlot: Optional[str] = None
    headerTitleSlot: str
    style: IosChatStyle = "imessage"
    messages: list[IosChatMessage] = Field(min_length=1)


class SceneIosChatNotification(SceneBase):
    module: Literal["IOS_CHAT_NOTIFICATION"]
    props: IosChatNotificationProps


class FilmStripRollProps(StrictBlueprintModel):
    photoSlots: list[str] = Field(min_length=1)
    orientation: FilmStripOrientation = "vertical"
    filmStockLabel: str = Field(default="KODAK PORTRA 400", max_length=60)
    words: list[TimedWord] = Field(default_factory=list)
    stopDurationFrames: int = Field(default=60, ge=15, le=300)


class SceneFilmStripRoll(SceneBase):
    module: Literal["FILM_STRIP_ROLL"]
    props: FilmStripRollProps


class NewspaperMagazineCollageProps(StrictBlueprintModel):
    mastheadSlot: str
    issueDateSlot: str
    headlineSlot: str
    photoSlots: list[str] = Field(min_length=1)
    words: list[TimedWord] = Field(default_factory=list)
    highlightColor: HexColor = "#F4D35E"
    paperTone: NewspaperPaperTone = "newsprint_warm"


class SceneNewspaperMagazineCollage(SceneBase):
    module: Literal["NEWSPAPER_MAGAZINE_COLLAGE"]
    props: NewspaperMagazineCollageProps


class NotesStoryLine(StrictBlueprintModel):
    text: str = Field(min_length=1, max_length=200)
    textSlotId: Optional[str] = None
    startFrame: int = Field(ge=0)
    endFrame: int = Field(ge=1)
    emphasis: NotesEmphasis = "none"


class NotesStoryTypingProps(StrictBlueprintModel):
    dateHeaderSlot: str
    titleSlot: str
    photoSlot: Optional[str] = None
    paperStyle: NotesPaperStyle = "apple_notes_light"
    lines: list[NotesStoryLine] = Field(min_length=1)


class SceneNotesStoryTyping(SceneBase):
    module: Literal["NOTES_STORY_TYPING"]
    props: NotesStoryTypingProps


class SpotifyWrappedCardProps(StrictBlueprintModel):
    coverPhotoSlot: str
    titleSlot: str
    subtitleSlot: str
    statNumberSlot: Optional[str] = None
    statLabelSlot: Optional[str] = None
    gradientColors: list[HexColor] = Field(
        default_factory=lambda: ["#FF3B5C", "#7B2FF7", "#0E101A"],
        min_length=2,
        max_length=4,
    )
    tiltDeg: float = Field(default=-4, ge=-25, le=25)
    words: list[TimedWord] = Field(default_factory=list)


class SceneSpotifyWrappedCard(SceneBase):
    module: Literal["SPOTIFY_WRAPPED_CARD"]
    props: SpotifyWrappedCardProps


class CelebrationGreetingStageProps(StrictBlueprintModel):
    badgeTopSlot: str
    mainTitleSlot: str
    subtitleSlot: str
    photoSlots: list[str] = Field(min_length=1, max_length=4)
    frameShape: CelebrationFrameShape = "arch"
    mood: CelebrationMood = "warm_festive"


class SceneCelebrationGreetingStage(SceneBase):
    module: Literal["CELEBRATION_GREETING_STAGE"]
    props: CelebrationGreetingStageProps


class GlassAlbumShowcaseProps(StrictBlueprintModel):
    photoSlot: str
    titleSlot: str
    artistOrTagSlot: str
    stickerAssetSlot: Optional[str] = None
    words: list[TimedWord] = Field(default_factory=list)
    showWaveform: bool = True


class SceneGlassAlbumShowcase(SceneBase):
    module: Literal["GLASS_ALBUM_SHOWCASE"]
    props: GlassAlbumShowcaseProps


class JjMulticamVelocityProps(StrictBlueprintModel):
    photoSlots: list[str] = Field(min_length=1)
    cutFrames: list[Annotated[int, Field(ge=0)]] = Field(min_length=1)
    choreography: JjChoreography = "alight_4step"
    flashIntensity: float = Field(default=0.55, ge=0.0, le=1.0)
    rgbSplitOnBeat: bool = True
    blurIntensity: float = Field(default=0.7, ge=0.0, le=1.0)
    enable3DCamera: bool = True
    perspectivePx: float = Field(default=1150, ge=500, le=3000)
    panStrengthPx: float = Field(default=110, ge=0, le=400)
    zPunchPx: float = Field(default=140, ge=0, le=500)
    rotateYDeg: float = Field(default=14, ge=0, le=45)
    rotateZDeg: float = Field(default=8, ge=0, le=35)
    useMotionTile: bool = True
    words: list[TimedWord] = Field(default_factory=list)


class SceneJjMulticamVelocity(SceneBase):
    module: Literal["JJ_MULTICAM_VELOCITY"]
    props: JjMulticamVelocityProps


class SplitScreenBentoBeatProps(StrictBlueprintModel):
    photoSlots: list[str] = Field(min_length=2, max_length=4)
    layout: BentoLayout = "bento_4"
    animateOnBeat: bool = True
    gapPx: float = Field(default=10, ge=0, le=40)
    words: list[TimedWord] = Field(default_factory=list)


class SceneSplitScreenBentoBeat(SceneBase):
    module: Literal["SPLIT_SCREEN_BENTO_BEAT"]
    props: SplitScreenBentoBeatProps


class ThreeDCardCarouselProps(StrictBlueprintModel):
    photoSlots: list[str] = Field(min_length=2, max_length=6)
    arrangement: CarouselArrangement = "curved_arc"
    switchEveryFrames: int = Field(default=60, ge=15, le=300)
    switchFrames: Optional[list[Annotated[int, Field(ge=0)]]] = None
    words: list[TimedWord] = Field(default_factory=list)


class SceneThreeDCardCarousel(SceneBase):
    module: Literal["THREE_D_CARD_CAROUSEL"]
    props: ThreeDCardCarouselProps


class Kinetic3DGridStageProps(StrictBlueprintModel):
    gridMood: KineticGridMood = "cyber_blue"
    showFloorGrid: bool = True
    showRedTiles3D: bool = False
    marqueeText: Optional[str] = Field(default=None, max_length=200)
    hudCode: Optional[str] = Field(default=None, max_length=40)
    rgbGlitchFrames: list[Annotated[int, Field(ge=0)]] = Field(default_factory=list)
    words: list[TimedWord] = Field(min_length=1)


class SceneKinetic3DGridStage(SceneBase):
    module: Literal["KINETIC_3D_GRID_STAGE"]
    props: Kinetic3DGridStageProps


class VhsRetroCamcorderProps(StrictBlueprintModel):
    photoSlots: list[str] = Field(min_length=1)
    cutFrames: list[Annotated[int, Field(ge=0)]] = Field(min_length=1)
    dateStamp: str = Field(default="DEC 28 2026", max_length=40)
    camLabel: str = Field(default="SP · 60FPS", max_length=40)
    showRecBlink: bool = True
    trackingGlitchIntensity: float = Field(default=0.45, ge=0.0, le=1.0)
    words: list[TimedWord] = Field(default_factory=list)


class SceneVhsRetroCamcorder(SceneBase):
    module: Literal["VHS_RETRO_CAMCORDER"]
    props: VhsRetroCamcorderProps


class MangaHalftonePanelProps(StrictBlueprintModel):
    photoSlots: list[str] = Field(min_length=1, max_length=3)
    panelAngleDeg: float = Field(default=-6, ge=-25, le=25)
    accentColor: HexColor = "#FF2438"
    showSpeedlines: bool = True
    words: list[TimedWord] = Field(default_factory=list)


class SceneMangaHalftonePanel(SceneBase):
    module: Literal["MANGA_HALFTONE_PANEL"]
    props: MangaHalftonePanelProps


class AudioSpectrumStageProps(StrictBlueprintModel):
    centerPhotoSlot: Optional[str] = None
    titleSlot: Optional[str] = None
    visualizerType: AudioVisualizerType = "circular_radar"
    accentColor: HexColor = "#E6FF2A"
    words: list[TimedWord] = Field(default_factory=list)


class SceneAudioSpectrumStage(SceneBase):
    module: Literal["AUDIO_SPECTRUM_STAGE"]
    props: AudioSpectrumStageProps


KeyframeEasing = Union[EasingPreset, tuple[float, float, float, float]]
FreeformCanvasBackgroundType = Literal[
    "solid",
    "linear_gradient",
    "radial_gradient",
    "notebook_lined",
    "blueprint_grid",
    "comic_sunburst",
    "halftone_radial",
    "crumpled_kraft",
]
FreeformLayerType = Literal[
    "image",
    "text",
    "shape",
    "svg_path",
    "glass_card",
    "gradient_orb",
    "starburst",
    "stamp_badge",
]
FreeformBlendMode = Literal[
    "normal",
    "screen",
    "multiply",
    "overlay",
    "difference",
    "plus-lighter",
]


class FreeformCanvasBackground(StrictBlueprintModel):
    type: FreeformCanvasBackgroundType
    colors: list[HexColor] = Field(min_length=1, max_length=4)
    angleDeg: float = Field(default=135.0, ge=-360.0, le=360.0)
    rayCount: Optional[int] = Field(default=None, ge=6, le=48)
    spinDegPerSec: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    grainOpacity: Optional[float] = Field(default=None, ge=0.0, le=1.0)


class FreeformCameraKeyframe(StrictBlueprintModel):
    frame: int = Field(ge=0)
    x: Optional[float] = None
    y: Optional[float] = None
    z: Optional[float] = None
    scale: Optional[float] = Field(default=None, ge=0.1, le=8.0)
    zoom: Optional[float] = Field(default=None, ge=0.1, le=8.0)
    rotate: Optional[float] = None
    rotateZ: Optional[float] = None
    rotateX: Optional[float] = None
    rotateY: Optional[float] = None
    easing: Optional[KeyframeEasing] = None


class FreeformLayerStyle(StrictBlueprintModel):
    widthPct: Optional[float] = Field(default=None, ge=0.0, le=300.0)
    heightPct: Optional[float] = Field(default=None, ge=0.0, le=300.0)
    borderRadius: Optional[float] = Field(default=None, ge=0.0, le=9999.0)
    color: Optional[HexColor] = None
    backgroundColor: Optional[HexColor] = None
    borderColor: Optional[HexColor] = None
    borderWidth: Optional[float] = Field(default=None, ge=0.0, le=40.0)
    fontFamily: Optional[CuratedFont] = None
    fontSize: Optional[float] = Field(default=None, ge=8.0, le=400.0)
    fontWeight: Optional[float] = Field(default=None, ge=100.0, le=900.0)
    textAlign: Optional[Literal["left", "center", "right"]] = None
    textShadow: Optional[str] = Field(default=None, max_length=240)
    boxShadow: Optional[str] = Field(default=None, max_length=240)
    backdropBlurPx: Optional[float] = Field(default=None, ge=0.0, le=80.0)
    blendMode: Optional[FreeformBlendMode] = None
    useMotionTile: Optional[bool] = None
    objectFit: Optional[Literal["cover", "contain"]] = None
    useCutout: Optional[bool] = None
    stickerOutline: Optional[bool] = None
    duotoneEchoColor: Optional[HexColor] = None
    textStyle: Optional[TextStylePreset] = None
    textAnimation: Optional[TextAnimationPreset] = None
    bubbleTail: Optional[ComicBubbleTail] = None
    zPx: Optional[float] = Field(default=None, ge=-3000.0, le=3000.0)
    depthBlurPx: Optional[float] = Field(default=None, ge=0.0, le=60.0)


class FreeformLayerKeyframe(StrictBlueprintModel):
    frame: int = Field(ge=0)
    xPct: Optional[float] = None
    yPct: Optional[float] = None
    scale: Optional[float] = Field(default=None, ge=0.0, le=10.0)
    scaleX: Optional[float] = Field(default=None, ge=-10.0, le=10.0)
    scaleY: Optional[float] = Field(default=None, ge=-10.0, le=10.0)
    rotate: Optional[float] = None
    rotateX: Optional[float] = None
    rotateY: Optional[float] = None
    skewX: Optional[float] = None
    opacity: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    blurPx: Optional[float] = Field(default=None, ge=0.0, le=120.0)
    brightness: Optional[float] = Field(default=None, ge=0.0, le=5.0)
    letterSpacingPx: Optional[float] = Field(default=None, ge=-20.0, le=120.0)
    clipInsetTopPct: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    clipInsetBottomPct: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    strokeProgress: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    easing: Optional[KeyframeEasing] = None


class FreeformBeatReaction(StrictBlueprintModel):
    enabled: bool
    scaleBoost: Optional[float] = Field(default=None, ge=-0.5, le=1.5)
    yKickPx: Optional[float] = Field(default=None, ge=-200.0, le=200.0)
    rotateKickDeg: Optional[float] = Field(default=None, ge=-45.0, le=45.0)
    blurKickPx: Optional[float] = Field(default=None, ge=0.0, le=40.0)
    flashBoost: Optional[float] = Field(default=None, ge=0.0, le=2.0)
    decayFrames: Optional[float] = Field(default=None, ge=1.0, le=30.0)


class FreeformLayer(StrictBlueprintModel):
    id: str = Field(min_length=1, max_length=80)
    type: FreeformLayerType
    zIndex: int
    zPx: Optional[float] = Field(default=None, ge=-3000.0, le=3000.0)
    depthBlurPx: Optional[float] = Field(default=None, ge=0.0, le=60.0)
    startFrame: int = Field(ge=0)
    endFrame: int = Field(ge=1)
    photoSlotId: Optional[str] = None
    textSlotId: Optional[str] = None
    assetSlotId: Optional[str] = None
    content: Optional[str] = Field(default=None, max_length=4000)
    style: FreeformLayerStyle = Field(default_factory=FreeformLayerStyle)
    keyframes: list[FreeformLayerKeyframe]
    beatReaction: Optional[FreeformBeatReaction] = None


class FreeformMotionCanvasProps(StrictBlueprintModel):
    canvasBackground: FreeformCanvasBackground
    stopMotionFps: StopMotionFpsPreset = 60
    perspectivePx: float = Field(default=1200.0, ge=200.0, le=4000.0)
    worldSpaceMode: bool = False
    motionBlurIntensity: float = Field(default=1.0, ge=0.0, le=3.0)
    driftIntensity: float = Field(default=1.0, ge=0.0, le=2.0)
    cameraKeyframes: list[FreeformCameraKeyframe] = Field(default_factory=list)
    layers: list[FreeformLayer] = Field(min_length=1, max_length=20)


class SceneFreeformMotionCanvas(SceneBase):
    module: Literal["FREEFORM_MOTION_CANVAS"]
    props: FreeformMotionCanvasProps


# -----------------------------------------------------------------------------
# Pack C — Mixed-Media, Paper-Craft & Pop-Art Motion (6 Modules)
# -----------------------------------------------------------------------------

PostageStampLetterMode = Literal["postage_stamp", "airmail_letter", "combined"]


class PopartSpeechBubble(StrictBlueprintModel):
    text: str = Field(min_length=1, max_length=80)
    textSlotId: Optional[str] = None
    atFrame: int = Field(ge=0)
    endFrame: Optional[int] = Field(default=None, ge=1)
    side: Literal["left", "right"] = "left"
    fillColor: Optional[HexColor] = None


class NotebookStampCollageProps(StrictBlueprintModel):
    photoSlot: str
    stampTextSlot: Optional[str] = None
    stampText: str = Field(default="MILIKKU?", min_length=1, max_length=48)
    stampColor: HexColor = "#C92A2A"
    starburstColor: HexColor = "#FFD447"
    symbolText: str = Field(default="?", max_length=8)
    pencilAssetSlot: Optional[str] = None
    scribbleAtFrame: int = Field(default=84, ge=0)
    stopMotionFps: StopMotionFpsPreset = 15
    words: list[TimedWord] = Field(default_factory=list)


class SceneNotebookStampCollage(SceneBase):
    module: Literal["NOTEBOOK_STAMP_COLLAGE"]
    props: NotebookStampCollageProps


class PuzzleDuoStageProps(StrictBlueprintModel):
    photoSlotA: str
    photoSlotB: str
    gridBgColor: HexColor = "#144272"
    pieceAColor: HexColor = "#FF595E"
    pieceBColor: HexColor = "#FFCA3A"
    lockAtFrame: int = Field(default=36, ge=0)
    separateAtFrame: int = Field(default=110, ge=1)
    stopMotionFps: StopMotionFpsPreset = 15
    words: list[TimedWord] = Field(default_factory=list)


class ScenePuzzleDuoStage(SceneBase):
    module: Literal["PUZZLE_DUO_STAGE"]
    props: PuzzleDuoStageProps


class PopartSpeechStarburstProps(StrictBlueprintModel):
    photoSlot: str
    sunburstPrimaryColor: HexColor = "#FF542E"
    sunburstSecondaryColor: HexColor = "#FFD447"
    starburstColor: HexColor = "#FFF3B0"
    megaphoneColor: HexColor = "#2EC4B6"
    megaphoneAssetSlot: Optional[str] = None
    revealAtFrame: int = Field(default=72, ge=0)
    bubbles: list[PopartSpeechBubble] = Field(default_factory=list)
    words: list[TimedWord] = Field(default_factory=list)


class ScenePopartSpeechStarburst(SceneBase):
    module: Literal["POPART_SPEECH_STARBURST"]
    props: PopartSpeechStarburstProps


class AirmailAirplaneRevealProps(StrictBlueprintModel):
    photoSlot: str
    sunburstPrimaryColor: HexColor = "#1D4E89"
    sunburstSecondaryColor: HexColor = "#2B7DE9"
    scrapTexts: list[Annotated[str, Field(min_length=1, max_length=40)]] = Field(
        default_factory=lambda: ["UNTUKMU", "AIRMAIL", "MILIKKU?", "DEC 28", "BERKORBAN"]
    )
    unfoldAtFrame: int = Field(default=54, ge=0)
    showFlowers: bool = True
    crossOutStampText: Optional[str] = Field(default=None, max_length=40)
    crossOutStampSlot: Optional[str] = None
    crossOutAtFrame: int = Field(default=114, ge=0)
    pencilAssetSlot: Optional[str] = None
    words: list[TimedWord] = Field(default_factory=list)


class SceneAirmailAirplaneReveal(SceneBase):
    module: Literal["AIRMAIL_AIRPLANE_REVEAL"]
    props: AirmailAirplaneRevealProps


class DuotoneVinylCutoutProps(StrictBlueprintModel):
    photoSlot: str
    bgPrimaryColor: HexColor = "#FFF1CC"
    halftoneDotColor: HexColor = "#FF6B9D"
    duotoneEchoColor: HexColor = "#2563EB"
    vinylAccentColor: HexColor = "#FF4D2D"
    miniVinylCount: int = Field(default=2, ge=0, le=2)
    spinRpm: float = Field(default=33.0, ge=10.0, le=78.0)
    closingTapeText: Optional[str] = Field(default=None, max_length=60)
    closingTapeSlot: Optional[str] = None
    words: list[TimedWord] = Field(default_factory=list)


class SceneDuotoneVinylCutout(SceneBase):
    module: Literal["DUOTONE_VINYL_CUTOUT"]
    props: DuotoneVinylCutoutProps


class PostageStampLetterFinaleProps(StrictBlueprintModel):
    mode: PostageStampLetterMode = "combined"
    switchToLetterAtFrame: int = Field(default=96, ge=1)
    mainPhotoSlot: str
    polaroidPhotoSlots: list[str] = Field(default_factory=list, max_length=6)
    stampCaptionSlot: Optional[str] = None
    stampCaption: str = Field(default="POS / UNTUKMU", min_length=1, max_length=48)
    postmarkTopText: str = Field(default="POS · UNTUKMU", min_length=1, max_length=36)
    postmarkDateText: str = Field(default="28 DEC 26", min_length=1, max_length=24)
    tapeLabelText: str = Field(default="SPECIAL DELIVERY", min_length=1, max_length=48)
    wrongStampText: str = Field(default="SALAH", min_length=1, max_length=32)
    rightStampText: str = Field(default="BENAR", min_length=1, max_length=32)
    wrongStampSlot: Optional[str] = None
    rightStampSlot: Optional[str] = None
    stampFlipAtFrame: int = Field(default=165, ge=0)
    gridBgColor: HexColor = "#123C73"
    letterSunburstPrimary: HexColor = "#FFBE0B"
    letterSunburstSecondary: HexColor = "#FFD966"
    pencilAssetSlot: Optional[str] = None
    words: list[TimedWord] = Field(default_factory=list)


class ScenePostageStampLetterFinale(SceneBase):
    module: Literal["POSTAGE_STAMP_LETTER_FINALE"]
    props: PostageStampLetterFinaleProps


class CustomForgedModuleProps(StrictBlueprintModel):
    customModuleSlug: str = Field(min_length=1, max_length=80)
    customModuleVersion: Optional[int] = Field(default=None, ge=1)
    compiledJs: Optional[str] = None
    moduleConfig: dict[str, Any] = Field(default_factory=dict)
    words: list[TimedWord] = Field(default_factory=list)
    photoSlots: list[str] = Field(default_factory=list)
    textSlots: list[str] = Field(default_factory=list)
    assetSlots: list[str] = Field(default_factory=list)


class SceneCustomForgedModule(SceneBase):
    module: Literal["CUSTOM_FORGED_MODULE"]
    props: CustomForgedModuleProps


# -----------------------------------------------------------------------------
# Pack D — Batch 01 Reference Replication Modules (8 Modules)
# -----------------------------------------------------------------------------

CloudSkyStyle = Literal[
    "cobalt_dream", "sunset_peach", "twilight_lavender", "morning_pastel"
]
PastelMographStageMode = Literal[
    "cutout_morph", "strip_slice", "micro_grid_outro", "combined"
]
SocialMultiAppMode = Literal[
    "ig_notes_search",
    "ig_profile_follow",
    "ios_reminder_dialog",
    "ig_story_carousel",
    "ig_feed_post",
    "tiktok_comment_reply",
    "ios_calendar_scroll",
    "spotify_green_lyrics",
    "spotify_now_playing",
]


class CloudTypoStageProps(StrictBlueprintModel):
    headlineSlot: Optional[str] = None
    headlineText: str = Field(default="I hope", min_length=1, max_length=120)
    scriptOverlaySlot: Optional[str] = None
    scriptOverlayText: Optional[str] = Field(default=None, max_length=120)
    subtitleSlot: Optional[str] = None
    subtitleText: Optional[str] = Field(default=None, max_length=120)
    skyStyle: CloudSkyStyle = "cobalt_dream"
    cloudTintColor: HexColor = "#FFFFFF"
    cloudShadowColor: HexColor = "#7C93C3"
    scriptColor: HexColor = "#162354"
    puffiness: float = Field(default=1.15, ge=0.2, le=2.5)
    showSunbeams: bool = True
    showCloudBirds: bool = True
    words: list[TimedWord] = Field(default_factory=list)


class SceneCloudTypoStage(SceneBase):
    module: Literal["CLOUD_TYPO_STAGE"]
    props: CloudTypoStageProps


class IgChatMessage(StrictBlueprintModel):
    id: Optional[str] = Field(default=None, max_length=40)
    text: str = Field(min_length=1, max_length=260)
    textSlotId: Optional[str] = None
    atFrame: int = Field(ge=0)
    isSender: bool = False
    reactionEmoji: Optional[str] = Field(default=None, max_length=12)
    reactionAtFrame: Optional[int] = Field(default=None, ge=0)
    photoSlotId: Optional[str] = None
    isReelPreview: bool = False
    reelCaption: Optional[str] = Field(default=None, max_length=80)
    timeLabel: Optional[str] = Field(default=None, max_length=30)


class IgChatStoryProps(StrictBlueprintModel):
    mode: Literal["dark", "light"] = "dark"
    avatarPhotoSlot: Optional[str] = None
    headerTitleSlot: Optional[str] = None
    headerTitle: str = Field(default="katarinabluu", min_length=1, max_length=60)
    subtitleSlot: Optional[str] = None
    subtitle: str = Field(default="Active now", max_length=60)
    senderBubbleFrom: HexColor = "#6B5BFF"
    senderBubbleTo: HexColor = "#C837AB"
    enable3DCameraFocus: bool = True
    showKeyboardBar: bool = True
    showTypingBeforeIncoming: bool = True
    messages: list[IgChatMessage] = Field(min_length=1)


class SceneIgChatStory(SceneBase):
    module: Literal["IG_CHAT_STORY"]
    props: IgChatStoryProps


class HeavenlyParallaxCollageProps(StrictBlueprintModel):
    subjectPhotoSlot: str
    bgPhotoSlot: Optional[str] = None
    headlineSlot: Optional[str] = None
    headlineText: Optional[str] = Field(default=None, max_length=100)
    scriptCaptionSlot: Optional[str] = None
    scriptCaptionText: Optional[str] = Field(default=None, max_length=120)
    skyColorTop: HexColor = "#082567"
    skyColorBottom: HexColor = "#4DA1F7"
    mistColor: HexColor = "#F4B8A8"
    goldAccentColor: HexColor = "#F2C97D"
    showPillars: bool = True
    showDoves: bool = True
    showMonsteraGold: bool = True
    showPrismaticVignette: bool = True
    words: list[TimedWord] = Field(default_factory=list)


class SceneHeavenlyParallaxCollage(SceneBase):
    module: Literal["HEAVENLY_PARALLAX_COLLAGE"]
    props: HeavenlyParallaxCollageProps


class PastelMographCutoutLyricsProps(StrictBlueprintModel):
    photoSlots: list[str] = Field(min_length=1)
    stageMode: PastelMographStageMode = "combined"
    gridBgColor: HexColor = "#EFAAC4"
    gridLineColor: HexColor = "#F8D6E4"
    silhouetteColor: HexColor = "#F48FB1"
    morphFromWord: str = Field(default="berbeda", min_length=1, max_length=40)
    morphToWord: str = Field(default="bersama", min_length=1, max_length=40)
    morphAtFrame: int = Field(default=48, ge=0)
    morphWordSlot: Optional[str] = None
    showEyeCensorBar: bool = True
    censorBarText: str = Field(default="EYES ONLY", max_length=32)
    showCurvedArrows: bool = True
    words: list[TimedWord] = Field(default_factory=list)


class ScenePastelMographCutoutLyrics(SceneBase):
    module: Literal["PASTEL_MOGRAPH_CUTOUT_LYRICS"]
    props: PastelMographCutoutLyricsProps


class SocialUiMultiappStoryProps(StrictBlueprintModel):
    uiMode: SocialMultiAppMode = "ig_profile_follow"
    themeMode: Literal["dark", "light"] = "dark"
    primaryPhotoSlot: Optional[str] = None
    secondaryPhotoSlots: list[str] = Field(default_factory=list)
    titleSlot: Optional[str] = None
    titleText: str = Field(default="@username", min_length=1, max_length=80)
    subtitleSlot: Optional[str] = None
    subtitleText: str = Field(default="Just now", max_length=80)
    bodySlot: Optional[str] = None
    bodyText: str = Field(default="Remember this moment?", max_length=240)
    actionLabel: str = Field(default="Follow", max_length=40)
    triggerActionAtFrame: int = Field(default=45, ge=0)
    accentColor: HexColor = "#0095F6"
    enable3DTilt: bool = True
    words: list[TimedWord] = Field(default_factory=list)


class SceneSocialUiMultiappStory(SceneBase):
    module: Literal["SOCIAL_UI_MULTIAPP_STORY"]
    props: SocialUiMultiappStoryProps


class DoodleFrameStickerJjProps(StrictBlueprintModel):
    photoSlots: list[str] = Field(min_length=1)
    cutFrames: list[Annotated[int, Field(ge=0)]] = Field(
        default_factory=lambda: [0, 45, 90, 135]
    )
    frameBgColor: HexColor = "#D8B4C4"
    innerBorderColor: HexColor = "#FFF5F8"
    cornerAccentColor: HexColor = "#18181B"
    stickerOutlineColor: HexColor = "#FFFFFF"
    stopMotionFps: StopMotionFpsPreset = 15
    showFaceDoodles: bool = True
    showOrbitTextRing: bool = True
    orbitRingText: str = Field(default="ALWAYS WITH YOU ★ ", max_length=80)
    words: list[TimedWord] = Field(default_factory=list)


class SceneDoodleFrameStickerJj(SceneBase):
    module: Literal["DOODLE_FRAME_STICKER_JJ"]
    props: DoodleFrameStickerJjProps


class TapedWallWorldJourneyProps(StrictBlueprintModel):
    photoSlots: list[str] = Field(min_length=1, max_length=6)
    wallColor: HexColor = "#E6DDD0"
    tapeColor: HexColor = "#F4E8C1"
    pinColor: HexColor = "#DC2626"
    noteTitleSlot: Optional[str] = None
    noteTitleText: str = Field(default="Memories", max_length=60)
    noteBodySlot: Optional[str] = None
    noteBodyText: str = Field(
        default="Every frame tells our story.", max_length=180
    )
    showOpenScrapbook: bool = True
    motionBlurIntensity: float = Field(default=1.1, ge=0.0, le=2.5)
    words: list[TimedWord] = Field(default_factory=list)


class SceneTapedWallWorldJourney(SceneBase):
    module: Literal["TAPED_WALL_WORLD_JOURNEY"]
    props: TapedWallWorldJourneyProps


class OrbitalSpaceLaserStageProps(StrictBlueprintModel):
    photoSlot: Optional[str] = None
    headlineSlot: Optional[str] = None
    headlineText: str = Field(
        default="ACROSS THE UNIVERSE", min_length=1, max_length=100
    )
    subtitleSlot: Optional[str] = None
    subtitleText: Optional[str] = Field(default=None, max_length=100)
    laserColor: HexColor = "#38BDF8"
    atmosphereColor: HexColor = "#2563EB"
    laserStrikeAtFrame: int = Field(default=42, ge=0)
    showNightCityOverlay: bool = True
    words: list[TimedWord] = Field(default_factory=list)


class SceneOrbitalSpaceLaserStage(SceneBase):
    module: Literal["ORBITAL_SPACE_LASER_STAGE"]
    props: OrbitalSpaceLaserStageProps


Scene = Annotated[
    Union[
        SceneDeviceCameraIntro,
        ScenePhoneMockupStage,
        SceneSyncedLyricsView,
        SceneVinylTurntable,
        SceneRibbonPathTypography,
        SceneMusicPlayerOutro,
        ScenePhotoVelocityCut,
        SceneKineticTypoSolo,
        SceneCodeEditorWindow,
        SceneScrapbookCollageJourney,
        ScenePolaroidTableShowcase,
        SceneSunlitMinimalTypo,
        SceneIosChatNotification,
        SceneFilmStripRoll,
        SceneNewspaperMagazineCollage,
        SceneNotesStoryTyping,
        SceneSpotifyWrappedCard,
        SceneCelebrationGreetingStage,
        SceneGlassAlbumShowcase,
        SceneJjMulticamVelocity,
        SceneSplitScreenBentoBeat,
        SceneThreeDCardCarousel,
        SceneKinetic3DGridStage,
        SceneVhsRetroCamcorder,
        SceneMangaHalftonePanel,
        SceneAudioSpectrumStage,
        SceneFreeformMotionCanvas,
        SceneNotebookStampCollage,
        ScenePuzzleDuoStage,
        ScenePopartSpeechStarburst,
        SceneAirmailAirplaneReveal,
        SceneDuotoneVinylCutout,
        ScenePostageStampLetterFinale,
        SceneCustomForgedModule,
        SceneCloudTypoStage,
        SceneIgChatStory,
        SceneHeavenlyParallaxCollage,
        ScenePastelMographCutoutLyrics,
        SceneSocialUiMultiappStory,
        SceneDoodleFrameStickerJj,
        SceneTapedWallWorldJourney,
        SceneOrbitalSpaceLaserStage,
    ],
    Field(discriminator="module"),
]


# -----------------------------------------------------------------------------
# Root Blueprint Schema
# -----------------------------------------------------------------------------


class MotionTemplateBlueprint(StrictBlueprintModel):
    version: Literal["1.0"]
    meta: BlueprintMeta
    theme: BlueprintTheme
    editableSlots: EditableSlots
    globalFx: Optional[GlobalFxConfig] = None
    colorGrade: Optional[ColorGradePreset] = None
    artDirection: Optional[ArtDirectionConfig] = None
    scenes: list[Scene] = Field(min_length=1, max_length=30)
