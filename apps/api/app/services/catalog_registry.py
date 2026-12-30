"""
OneRemo Motion Engine — Canonical AI Director Catalog Registry.

Auto-synced against `app.schemas.blueprint` (Pydantic v2) & `shared/blueprint.schema.json`.
Provides structured metadata for all 26 Scene Modules, 32 Curated Fonts, 15 Transitions,
14 Text Animations, 6 Text Styles, 9 Camera Shake Presets, Global Post-FX, and Color Grades,
plus the Style-to-Building-Blocks Rulebook used by Pass 1 & Pass 2 of `gemini_ai.py`.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, get_args

from app.schemas.blueprint import (
    BorderFrameStylePreset,
    ColorGradePreset,
    CuratedFont,
    GoboShadowPreset,
    LightLeakPreset,
    ParticlesPreset,
    Scene,
    ShakePreset,
    StopMotionFpsPreset,
    TextAnimationPreset,
    TextStylePreset,
    TransitionType,
)


def _extract_scene_module_names() -> tuple[str, ...]:
    """Extract every literal `module` name directly from the Pydantic `Scene` union."""
    union_args = get_args(Scene)
    # Unwrap Annotated[Union[...], Field(discriminator="module")]
    if union_args:
        inner = get_args(union_args[0])
        if inner:
            union_args = inner
    names: list[str] = []
    for model_cls in union_args:
        fields = getattr(model_cls, "model_fields", None)
        if fields and "module" in fields:
            mod_args = get_args(fields["module"].annotation)
            if mod_args:
                names.append(str(mod_args[0]))
    return tuple(names)


ALL_SCENE_MODULES: tuple[str, ...] = _extract_scene_module_names()
ALL_CURATED_FONTS: tuple[str, ...] = tuple(get_args(CuratedFont))
ALL_TRANSITIONS: tuple[str, ...] = tuple(get_args(TransitionType))
ALL_TEXT_ANIMATIONS: tuple[str, ...] = tuple(get_args(TextAnimationPreset))
ALL_TEXT_STYLES: tuple[str, ...] = tuple(get_args(TextStylePreset))
ALL_SHAKE_PRESETS: tuple[str, ...] = tuple(get_args(ShakePreset))
ALL_LIGHT_LEAKS: tuple[str, ...] = tuple(get_args(LightLeakPreset))
ALL_GOBO_SHADOWS: tuple[str, ...] = tuple(get_args(GoboShadowPreset))
ALL_PARTICLES: tuple[str, ...] = tuple(get_args(ParticlesPreset))
ALL_COLOR_GRADES: tuple[str, ...] = tuple(get_args(ColorGradePreset))
ALL_BORDER_FRAME_STYLES: tuple[str, ...] = tuple(get_args(BorderFrameStylePreset))
ALL_STOP_MOTION_FPS: tuple[int, ...] = tuple(get_args(StopMotionFpsPreset))

GLOBAL_POST_FX_SLIDERS: tuple[str, ...] = (
    "filmGrain",
    "vignette",
    "scanlines",
    "chromaticEdge",
    "chromaticBeatBoost",
    "halftoneDots",
    "halftoneOverlay",
    "paperTexture",
    "paperFoldCrease",
    "prismaticVignette",
)

# Hard-blocked photo-dependent modules when photo_count == 0 or user requests Pure-Lyrics / Kinetic Typography mode
PHOTO_BLOCKED_MODULES: frozenset[str] = frozenset(
    {
        "NOTEBOOK_STAMP_COLLAGE",
        "POPART_SPEECH_STARBURST",
        "PUZZLE_DUO_STAGE",
        "POLAROID_TABLE_SHOWCASE",
        "PHOTO_VELOCITY_CUT",
        "JJ_MULTICAM_VELOCITY",
        "FILM_STRIP_ROLL",
        "THREE_D_CARD_CAROUSEL",
        "SPLIT_SCREEN_BENTO_BEAT",
        "DUOTONE_VINYL_CUTOUT",
        "AIRMAIL_AIRPLANE_REVEAL",
        "POSTAGE_STAMP_LETTER_FINALE",
        "HEAVENLY_PARALLAX_COLLAGE",
        "PASTEL_MOGRAPH_CUTOUT_LYRICS",
        "DOODLE_FRAME_STICKER_JJ",
        "TAPED_WALL_WORLD_JOURNEY",
    }
)

# Prioritized pure-typography & 3D world-camera modules for Zero-Photo / Pure-Lyrics mode
PURE_TYPOGRAPHY_MODULES: tuple[str, ...] = (
    "FREEFORM_MOTION_CANVAS",
    "CLOUD_TYPO_STAGE",
    "ORBITAL_SPACE_LASER_STAGE",
    "IG_CHAT_STORY",
    "SOCIAL_UI_MULTIAPP_STORY",
    "SYNCED_LYRICS_VIEW",
    "KINETIC_TYPO_SOLO",
    "RIBBON_PATH_TYPOGRAPHY",
    "SUNLIT_MINIMAL_TYPO",
    "KINETIC_3D_GRID_STAGE",
    "AUDIO_SPECTRUM_STAGE",
)


@dataclass(frozen=True)
class SceneModuleSpec:
    module: str
    group: str
    best_for: str
    props_summary: str
    recommended_shake: str
    recommended_transition: str


SCENE_MODULE_REGISTRY: dict[str, SceneModuleSpec] = {
    # --- A. Aesthetic Scrapbook / Polaroid / Poetic Motion ---
    "SCRAPBOOK_COLLAGE_JOURNEY": SceneModuleSpec(
        module="SCRAPBOOK_COLLAGE_JOURNEY",
        group="Aesthetic & Storytelling",
        best_for="Paper/linen scrapbook canvas with connected SVG curve journey, paper pill lyric tags, vintage cutouts, and zoom-out finale.",
        props_summary="{ paperStyle [warm_cream|linen_beige|vintage_kraft|charcoal_paper], photoSlots[], stickerAssetSlots[], wordSlotIds?[], lineColor, pillBgColor, pillTextColor, showZoomOutFinale, words[min 1] }",
        recommended_shake="none",
        recommended_transition="warm_sunlight_flare",
    ),
    "POLAROID_TABLE_SHOWCASE": SceneModuleSpec(
        module="POLAROID_TABLE_SHOWCASE",
        group="Aesthetic & Storytelling",
        best_for="Warm wood/linen/dark desk with 1–6 staggered Polaroid cards, optional center frame, and sunlit window glare.",
        props_summary="{ surfaceStyle [wood_warm|linen_light|dark_desk], photoSlots[1..6], centerPhotoSlot?, centerTitleSlot?, centerSubtitleSlot?, polaroidCaptions[], sunlightIntensity }",
        recommended_shake="dreamy_float",
        recommended_transition="warm_sunlight_flare",
    ),
    "SUNLIT_MINIMAL_TYPO": SceneModuleSpec(
        module="SUNLIT_MINIMAL_TYPO",
        group="Aesthetic & Storytelling",
        best_for="Serene sunlit wall/paper poetic lyrics or quiet outro with drifting diagonal window blinds gobo shadow and serif defocus reveal.",
        props_summary="{ surfaceStyle [warm_wall|cream_paper|soft_charcoal], blindsAngleDeg, sunlightTint, textSlot?, wordSlotIds?[], words[] }",
        recommended_shake="none",
        recommended_transition="blur_dissolve",
    ),
    # --- B. Editorial / Phone / Vinyl / Lyrics ---
    "DEVICE_CAMERA_INTRO": SceneModuleSpec(
        module="DEVICE_CAMERA_INTRO",
        group="Editorial, Phone & Music",
        best_for="3D smartphone camera lenses intro zooming aggressively into the lens to launch a showcase.",
        props_summary="{ deviceAssetSlot, lensGlint, zoomIntoLensAtEnd, words[min 1] }",
        recommended_shake="subtle_handheld",
        recommended_transition="whip_zoom",
    ),
    "PHONE_MOCKUP_STAGE": SceneModuleSpec(
        module="PHONE_MOCKUP_STAGE",
        group="Editorial, Phone & Music",
        best_for="Tilted smartphone frame with Dynamic Island displaying a hero photo + kinetic captions.",
        props_summary="{ deviceAssetSlot?, photoSlot, showDynamicIsland, initialTiltDeg, slideDownAtFrame?, words[] }",
        recommended_shake="dreamy_float",
        recommended_transition="slide_up",
    ),
    "SYNCED_LYRICS_VIEW": SceneModuleSpec(
        module="SYNCED_LYRICS_VIEW",
        group="Editorial, Phone & Music",
        best_for="Apple Music / Spotify style scrolling synced lyrics view with album cover & song title.",
        props_summary="{ coverPhotoSlot, songTitleSlot, tiltDeg, lines[{text, startFrame, endFrame, isFocusLine}] }",
        recommended_shake="dreamy_float",
        recommended_transition="cross_fade",
    ),
    "VINYL_TURNTABLE": SceneModuleSpec(
        module="VINYL_TURNTABLE",
        group="Editorial, Phone & Music",
        best_for="Spinning vinyl LP turntable with album sleeve, center label photo, tonearm, and lyric hooks.",
        props_summary="{ sleevePhotoSlot, centerLabelPhotoSlot, songTitleSlot, showTonearm, spinRpm, accentUnderline, words[] }",
        recommended_shake="subtle_handheld",
        recommended_transition="circular_iris",
    ),
    "RIBBON_PATH_TYPOGRAPHY": SceneModuleSpec(
        module="RIBBON_PATH_TYPOGRAPHY",
        group="Editorial, Phone & Music",
        best_for="Flowing gradient SVG ribbon waves + paper plane flying along Bezier curve with clean editorial lyrics.",
        props_summary="{ ribbonStyle [dual_edge_waves|diagonal_flow|minimal_lines], pathAssetSlot?, flightCues?[], words[min 1] }",
        recommended_shake="none",
        recommended_transition="cross_fade",
    ),
    "MUSIC_PLAYER_OUTRO": SceneModuleSpec(
        module="MUSIC_PLAYER_OUTRO",
        group="Editorial, Phone & Music",
        best_for="Tilted frosted-glass music player card outro showing cover art, song title, subtitle, and progress bar.",
        props_summary="{ deviceAssetSlot?, coverPhotoSlot, songTitleSlot, subtitleSlot, playerTintColor?, tiltDeg, displayElapsed, displayRemaining }",
        recommended_shake="dreamy_float",
        recommended_transition="blur_dissolve",
    ),
    # --- C. Core High-Energy / Code / Kinetic ---
    "PHOTO_VELOCITY_CUT": SceneModuleSpec(
        module="PHOTO_VELOCITY_CUT",
        group="Jedag-Jedug & Velocity",
        best_for="Classic TikTok Jedag-Jedug (JJ) beat-drop photo cuts with optional TikTok caption bars/pills, watermark, and outro flash.",
        props_summary="{ photoSlots[min 1], cutFrames[min 1], flashOnCut, directionalBlur, overlayCaptionSlot?, secondaryCaptionSlot?, centerStickerAssetSlot?, watermarkSlot?, captionStyle, jjStyle, introFlash, flipBeatStep, captionHideAtFrame?, dropStartFrame?, outroStartFrame?, outroBgColor, stickerLines? }",
        recommended_shake="none",
        recommended_transition="whip_zoom",
    ),
    "KINETIC_TYPO_SOLO": SceneModuleSpec(
        module="KINETIC_TYPO_SOLO",
        group="3D Kinetic & Code",
        best_for="High-impact kinetic typography scenes (editorial, neon 3D grid, red tiles, RGB glitch, ticker rings, glow particles, radar outro).",
        props_summary="{ layout [center_stack|staggered_diagonal|big_hook], logoAssetSlot?, visualStyle, tickerText, hudLabel, echoSubtitle, showBottomWaveform, words[min 1] }",
        recommended_shake="impact_micro",
        recommended_transition="whip_pan_left",
    ),
    "CODE_EDITOR_WINDOW": SceneModuleSpec(
        module="CODE_EDITOR_WINDOW",
        group="3D Kinetic & Code",
        best_for="3D macro VS Code typing editor with cursor-follow spring camera, neon syntax highlighting, error underlines, and optional terminal.",
        props_summary="{ fileName, language, codeSnippet, theme [dark|monokai|dracula], typingSpeed, highlightLines[], showTerminalOutput, terminalText, tiltDeg, cameraMode [window|macro_follow], breadcrumb, errorTokens[], lineStartFrames?[] }",
        recommended_shake="none",
        recommended_transition="blur_dissolve",
    ),
    # --- D. Pack A — UI Storytelling, Analog Film, Print & Greeting ---
    "IOS_CHAT_NOTIFICATION": SceneModuleSpec(
        module="IOS_CHAT_NOTIFICATION",
        group="UI, Film & Print (Pack A)",
        best_for="iMessage, WhatsApp Dark, or iOS Lockscreen notification storytelling with bouncing typing indicator & glass bubbles.",
        props_summary="{ bgPhotoSlot?, headerTitleSlot, style [imessage|whatsapp_dark|ios_lockscreen_notif], messages[{sender, text, textSlotId?, atFrame, isMe, timeLabel}] }",
        recommended_shake="dreamy_float",
        recommended_transition="slide_up",
    ),
    "FILM_STRIP_ROLL": SceneModuleSpec(
        module="FILM_STRIP_ROLL",
        group="UI, Film & Print (Pack A)",
        best_for="Authentic 35mm analog film strip with sprocket holes & edge codes gliding and pausing softly on each photo.",
        props_summary="{ photoSlots[min 1], orientation [vertical|horizontal], filmStockLabel, words[], stopDurationFrames }",
        recommended_shake="subtle_handheld",
        recommended_transition="film_burn",
    ),
    "NEWSPAPER_MAGAZINE_COLLAGE": SceneModuleSpec(
        module="NEWSPAPER_MAGAZINE_COLLAGE",
        group="UI, Film & Print (Pack A)",
        best_for="Editorial newspaper/zine layout with masthead, giant serif headline, SVG brush highlighter sweep, and mono-to-color photo reveal.",
        props_summary="{ mastheadSlot, issueDateSlot, headlineSlot, photoSlots[min 1], words[], highlightColor, paperTone [newsprint_warm|editorial_white|dark_zine] }",
        recommended_shake="dreamy_float",
        recommended_transition="paper_fold",
    ),
    "NOTES_STORY_TYPING": SceneModuleSpec(
        module="NOTES_STORY_TYPING",
        group="UI, Film & Print (Pack A)",
        best_for="Apple Notes / lined journal storytelling with smooth typing caret, hand-drawn SVG circles/underlines, and taped mini photo.",
        props_summary="{ dateHeaderSlot, titleSlot, photoSlot?, paperStyle [apple_notes_light|apple_notes_dark|lined_journal], lines[{text, textSlotId?, startFrame, endFrame, emphasis}] }",
        recommended_shake="none",
        recommended_transition="paper_fold",
    ),
    "SPOTIFY_WRAPPED_CARD": SceneModuleSpec(
        module="SPOTIFY_WRAPPED_CARD",
        group="UI, Film & Print (Pack A)",
        best_for="Fluid animated mesh gradient + 3D beveled glass Wrapped card with diagonal specular sheen and animated stat count-up.",
        props_summary="{ coverPhotoSlot, titleSlot, subtitleSlot, statNumberSlot?, statLabelSlot?, gradientColors[2..4], tiltDeg, words[] }",
        recommended_shake="orbit_tilt",
        recommended_transition="whip_spin",
    ),
    "CELEBRATION_GREETING_STAGE": SceneModuleSpec(
        module="CELEBRATION_GREETING_STAGE",
        group="UI, Film & Print (Pack A)",
        best_for="Holiday, birthday, anniversary, or luxury promo greeting with arch/oval/stamp photo frame and minimalist architectural ornaments.",
        props_summary="{ badgeTopSlot, mainTitleSlot, subtitleSlot, photoSlots[1..4], frameShape [arch|oval|rounded_card|stamp_scallop], mood [warm_festive|minimal_luxury|pastel_playful] }",
        recommended_shake="dreamy_float",
        recommended_transition="warm_sunlight_flare",
    ),
    "GLASS_ALBUM_SHOWCASE": SceneModuleSpec(
        module="GLASS_ALBUM_SHOWCASE",
        group="UI, Film & Print (Pack A)",
        best_for="3D tilted frosted glass album/photo card over adaptive blurred backdrop with micro-waveform and rotating corner badge.",
        props_summary="{ photoSlot, titleSlot, artistOrTagSlot, stickerAssetSlot?, words[], showWaveform }",
        recommended_shake="orbit_tilt",
        recommended_transition="blur_dissolve",
    ),
    # --- E. Pack B — Advanced Velocity, 3D Kinetic & Viral Motion ---
    "JJ_MULTICAM_VELOCITY": SceneModuleSpec(
        module="JJ_MULTICAM_VELOCITY",
        group="Jedag-Jedug & Viral Motion (Pack B)",
        best_for="Next-gen Alight Motion JJ velocity with 4 choreography patterns (alight_4step/whip_bounce/pendulum_swing/zoom_pump), MotionTile, velocity blur, and RGB split on beat.",
        props_summary="{ photoSlots[min 1], cutFrames[min 1], choreography [alight_4step|whip_bounce|pendulum_swing|zoom_pump], flashIntensity, rgbSplitOnBeat, blurIntensity, words[] }",
        recommended_shake="none",
        recommended_transition="whip_zoom",
    ),
    "SPLIT_SCREEN_BENTO_BEAT": SceneModuleSpec(
        module="SPLIT_SCREEN_BENTO_BEAT",
        group="Jedag-Jedug & Viral Motion (Pack B)",
        best_for="Multi-panel split screen / bento grid (2–4 photos) whose cells elastically resize and breathe in sync with beatFrames.",
        props_summary="{ photoSlots[2..4], layout [split_vertical_2|split_horizontal_2|trio_asym|bento_4], animateOnBeat, gapPx, words[] }",
        recommended_shake="none",
        recommended_transition="shutter_slice",
    ),
    "THREE_D_CARD_CAROUSEL": SceneModuleSpec(
        module="THREE_D_CARD_CAROUSEL",
        group="Jedag-Jedug & Viral Motion (Pack B)",
        best_for="3D perspective photo card showcase (curved_arc / stacked_deck / tilted_fan) with depth-blurred neighbors and elastic swipe-flip.",
        props_summary="{ photoSlots[2..6], arrangement [curved_arc|stacked_deck|tilted_fan], switchEveryFrames, switchFrames?[], words[] }",
        recommended_shake="dreamy_float",
        recommended_transition="whip_spin",
    ),
    "KINETIC_3D_GRID_STAGE": SceneModuleSpec(
        module="KINETIC_3D_GRID_STAGE",
        group="Jedag-Jedug & Viral Motion (Pack B)",
        best_for="Modular 3D perspective floor grid (cyber_blue / aggressive_red / mono_obsidian / acid_lime), 3D red tiles, marquee ticker, RGB glitch frames, and HUD code.",
        props_summary="{ gridMood [cyber_blue|aggressive_red|mono_obsidian|acid_lime], showFloorGrid, showRedTiles3D, marqueeText?, hudCode?, rgbGlitchFrames[], words[min 1] }",
        recommended_shake="impact_micro",
        recommended_transition="glitch_tear",
    ),
    "VHS_RETRO_CAMCORDER": SceneModuleSpec(
        module="VHS_RETRO_CAMCORDER",
        group="Jedag-Jedug & Viral Motion (Pack B)",
        best_for="90s handycam viewfinder (blinking REC, running timecode, battery/zoom bar, dateStamp) with horizontal VHS tracking glitch & handheld drift.",
        props_summary="{ photoSlots[min 1], cutFrames[min 1], dateStamp, camLabel, showRecBlink, trackingGlitchIntensity, words[] }",
        recommended_shake="none",
        recommended_transition="film_burn",
    ),
    "MANGA_HALFTONE_PANEL": SceneModuleSpec(
        module="MANGA_HALFTONE_PANEL",
        group="Jedag-Jedug & Viral Motion (Pack B)",
        best_for="Angled comic/manga panels (1–3 photos) with thick ink frames, halftone dot overlay, beat-pulsing radial action speedlines, and impact typography.",
        props_summary="{ photoSlots[1..3], panelAngleDeg, accentColor, showSpeedlines, words[] }",
        recommended_shake="none",
        recommended_transition="shutter_slice",
    ),
    "AUDIO_SPECTRUM_STAGE": SceneModuleSpec(
        module="AUDIO_SPECTRUM_STAGE",
        group="Jedag-Jedug & Viral Motion (Pack B)",
        best_for="Beat-reactive 60fps audio spectrum stage (circular_radar / mirror_bars / minimal_wave / orbit_rings) with optional cover disc & track title.",
        props_summary="{ centerPhotoSlot?, titleSlot?, visualizerType [circular_radar|mirror_bars|minimal_wave|orbit_rings], accentColor, words[] }",
        recommended_shake="dreamy_float",
        recommended_transition="circular_iris",
    ),
    # --- F. Universal Declarative Keyframe Engine ---
    "FREEFORM_MOTION_CANVAS": SceneModuleSpec(
        module="FREEFORM_MOTION_CANVAS",
        group="Universal Keyframe Engine",
        best_for="Custom freeform 3D WorldCamera (`worldSpaceMode: true`) + velocity-mapped directional motion blur + multi-layer (up to 20 layers with 3D `zPx` parallax & `depthBlurPx` DOF: text with `char_spring_bounce`/collage textStyle, shape, svg_path, glass_card, gradient_orb, starburst, stamp_badge, image) with ProceduralBackground, stopMotionFps, custom cubic-bezier [x1,y1,x2,y2], clip mask reveals, SVG stroke drawing, MotionTile, and beatReaction.",
        props_summary="{ canvasBackground {type [solid|linear_gradient|radial_gradient|notebook_lined|blueprint_grid|comic_sunburst|halftone_radial|crumpled_kraft], colors[], angleDeg?, rayCount?, spinDegPerSec?, grainOpacity?}, stopMotionFps [60|24|15|12], perspectivePx, worldSpaceMode?, motionBlurIntensity?, driftIntensity?, cameraKeyframes[{frame, x?, y?, z?, zoom?, scale?, rotateX?, rotateY?, rotateZ?, rotate?, easing?}], layers[{id, type [image|text|shape|svg_path|glass_card|gradient_orb|starburst|stamp_badge], zIndex, zPx?, depthBlurPx?, startFrame, endFrame, photoSlotId?, textSlotId?, assetSlotId?, content?, style {..., textAnimation?, useCutout?, stickerOutline?, duotoneEchoColor?, textStyle?, bubbleTail?}, keyframes[], beatReaction?}] }",
        recommended_shake="none",
        recommended_transition="cross_fade",
    ),
    # --- G. Pack C — Mixed-Media, Paper-Craft & Pop-Art Motion (6 Modules) ---
    "NOTEBOOK_STAMP_COLLAGE": SceneModuleSpec(
        module="NOTEBOOK_STAMP_COLLAGE",
        group="Mixed-Media & Paper-Craft (Pack C)",
        best_for="15fps stop-motion lined notebook collage with rubber stamp slam, comic symbol, starburst badge + die-cut StickerCutout, and animated pencil underline scribble.",
        props_summary="{ photoSlot, stampTextSlot?, stampText, stampColor, starburstColor, symbolText, pencilAssetSlot?, scribbleAtFrame, stopMotionFps, words[] }",
        recommended_shake="none",
        recommended_transition="paper_rip_wipe",
    ),
    "PUZZLE_DUO_STAGE": SceneModuleSpec(
        module="PUZZLE_DUO_STAGE",
        group="Mixed-Media & Paper-Craft (Pack C)",
        best_for="Blueprint grid stage with 2 interlocking SVG jigsaw puzzle pieces carrying 2 photos that slide in, snap-lock with impact, and tilt in 3D with sticker/ransom tape lyrics.",
        props_summary="{ photoSlotA, photoSlotB, gridBgColor, pieceAColor, pieceBColor, lockAtFrame, separateAtFrame, stopMotionFps, words[] }",
        recommended_shake="none",
        recommended_transition="origami_unfold",
    ),
    "POPART_SPEECH_STARBURST": SceneModuleSpec(
        module="POPART_SPEECH_STARBURST",
        group="Mixed-Media & Paper-Craft (Pack C)",
        best_for="Rotating comic sunburst + dual pulsing megaphones launching comic speech bubbles before a central starburst explodes to reveal a StickerCutout subject and mixed collage text.",
        props_summary="{ photoSlot, sunburstPrimaryColor, sunburstSecondaryColor, starburstColor, megaphoneColor, megaphoneAssetSlot?, revealAtFrame, bubbles[], words[] }",
        recommended_shake="none",
        recommended_transition="starburst_explode",
    ),
    "AIRMAIL_AIRPLANE_REVEAL": SceneModuleSpec(
        module="AIRMAIL_AIRPLANE_REVEAL",
        group="Mixed-Media & Paper-Craft (Pack C)",
        best_for="Blue sunburst + 3D swirling paper scraps where an airmail paper airplane flies zig-zag along a Bezier curve, unfolds into a pocket revealing StickerCutout + blooming pop flowers, with optional pencil cross-out stamp.",
        props_summary="{ photoSlot, sunburstPrimaryColor, sunburstSecondaryColor, scrapTexts[], unfoldAtFrame, showFlowers, crossOutStampText?, crossOutStampSlot?, crossOutAtFrame, pencilAssetSlot?, words[] }",
        recommended_shake="none",
        recommended_transition="envelope_slide_in",
    ),
    "DUOTONE_VINYL_CUTOUT": SceneModuleSpec(
        module="DUOTONE_VINYL_CUTOUT",
        group="Mixed-Media & Paper-Craft (Pack C)",
        best_for="Bright pastel halftone radial backdrop with large + mini spinning LP vinyl discs behind a StickerCutout with animated parallax duotone silhouette echo & closing ransom tape.",
        props_summary="{ photoSlot, bgPrimaryColor, halftoneDotColor, duotoneEchoColor, vinylAccentColor, miniVinylCount, spinRpm, closingTapeText?, closingTapeSlot?, words[] }",
        recommended_shake="none",
        recommended_transition="comic_wipe_diagonal",
    ),
    "POSTAGE_STAMP_LETTER_FINALE": SceneModuleSpec(
        module="POSTAGE_STAMP_LETTER_FINALE",
        group="Mixed-Media & Paper-Craft (Pack C)",
        best_for="Chained or standalone scalloped postage stamp (with postmark slam & envelope slide) + yellow sunburst airmail letter finale with peeking cutout, floating mini polaroids, and SALAH-crossed-to-BENAR stamp punch.",
        props_summary="{ mode [postage_stamp|airmail_letter|combined], switchToLetterAtFrame, mainPhotoSlot, polaroidPhotoSlots[], stampCaptionSlot?, stampCaption, postmarkTopText, postmarkDateText, tapeLabelText, wrongStampText, rightStampText, stampFlipAtFrame, words[] }",
        recommended_shake="none",
        recommended_transition="camera_pan_slide",
    ),
    "CUSTOM_FORGED_MODULE": SceneModuleSpec(
        module="CUSTOM_FORGED_MODULE",
        group="Admin Forged Custom Modules",
        best_for="Admin-forged bespoke React/Remotion component compiled via esbuild. Use ONLY with a verified customModuleSlug listed below.",
        props_summary="{ customModuleSlug, customModuleVersion?, moduleConfig{}, words[], photoSlots[], textSlots[], assetSlots[] }",
        recommended_shake="none",
        recommended_transition="cross_fade",
    ),
    # --- E. Pack D — Batch 01 Reference Replication Modules (8 Modules) ---
    "CLOUD_TYPO_STAGE": SceneModuleSpec(
        module="CLOUD_TYPO_STAGE",
        group="Dreamy Sky & Volumetric Cloud (Pack D)",
        best_for="Volumetric 3D fluffy cumulus cloud typography (`Bagel Fat One` + SVG turbulence/displacement/inner shadow) over animated sky with sunbeams, birds, and delicate `Allura` cursive script.",
        props_summary="{ headlineSlot?, headlineText, scriptOverlaySlot?, scriptOverlayText?, subtitleSlot?, subtitleText?, skyStyle [cobalt_dream|sunset_peach|twilight_lavender|morning_pastel], cloudTintColor, cloudShadowColor, scriptColor, puffiness, showSunbeams, showCloudBirds, words[] }",
        recommended_shake="dreamy_float",
        recommended_transition="meadow_cloud_parting",
    ),
    "IG_CHAT_STORY": SceneModuleSpec(
        module="IG_CHAT_STORY",
        group="Authentic Social UI & Storytelling (Pack D)",
        best_for="Authentic Instagram DM chat story (dark & light mode) with top nav bar, avatar + green dot, IG gradient sender bubbles, emoji reactions, 3-dot typing indicator, mini photo/Reel cards, and 3D camera bubble focus.",
        props_summary="{ mode [dark|light], avatarPhotoSlot?, headerTitleSlot?, headerTitle, subtitleSlot?, subtitle, senderBubbleFrom, senderBubbleTo, enable3DCameraFocus, showKeyboardBar, showTypingBeforeIncoming, messages[{text, textSlotId?, atFrame, isSender, reactionEmoji?, reactionAtFrame?, photoSlotId?, isReelPreview?, reelCaption?, timeLabel?}] }",
        recommended_shake="none",
        recommended_transition="slide_up",
    ),
    "HEAVENLY_PARALLAX_COLLAGE": SceneModuleSpec(
        module="HEAVENLY_PARALLAX_COLLAGE",
        group="Dreamy Sky & Volumetric Cloud (Pack D)",
        best_for="5-plane 3D WorldCamera parallax heavenly collage with cobalt sky, fluted Grecian marble columns, arched golden portrait cutout, soaring white doves, peach mist, golden monstera, and prismatic rainbow vignette.",
        props_summary="{ subjectPhotoSlot, bgPhotoSlot?, headlineSlot?, headlineText?, scriptCaptionSlot?, scriptCaptionText?, skyColorTop, skyColorBottom, mistColor, goldAccentColor, showPillars, showDoves, showMonsteraGold, showPrismaticVignette, words[] }",
        recommended_shake="dreamy_float",
        recommended_transition="meadow_cloud_parting",
    ),
    "PASTEL_MOGRAPH_CUTOUT_LYRICS": SceneModuleSpec(
        module="PASTEL_MOGRAPH_CUTOUT_LYRICS",
        group="Pastel Mograph & Kawaii Collage (Pack D)",
        best_for="Pastel-pink grid motion graphics with curved SVG arrows, B&W cutout + pink silhouette echo + EyeCensorBar, PerCharWordMorph ('berbeda'->'bersama'), 3-strip photo slice, and 3x3 micro-grid outro.",
        props_summary="{ photoSlots[min 1], stageMode [cutout_morph|strip_slice|micro_grid_outro|combined], gridBgColor, gridLineColor, silhouetteColor, morphFromWord, morphToWord, morphAtFrame, morphWordSlot?, showEyeCensorBar, censorBarText, showCurvedArrows, words[] }",
        recommended_shake="none",
        recommended_transition="horizontal_strip_slice",
    ),
    "SOCIAL_UI_MULTIAPP_STORY": SceneModuleSpec(
        module="SOCIAL_UI_MULTIAPP_STORY",
        group="Authentic Social UI & Storytelling (Pack D)",
        best_for="3D macro multi-app UI storytelling: IG Profile Follow, IG Notes/Feed/Story, iOS Reminder Dialog, TikTok Comment Reply, iOS Calendar Scroll, Spotify Green Lyrics, and Spotify Now Playing.",
        props_summary="{ uiMode [ig_notes_search|ig_profile_follow|ios_reminder_dialog|ig_story_carousel|ig_feed_post|tiktok_comment_reply|ios_calendar_scroll|spotify_green_lyrics|spotify_now_playing], themeMode [dark|light], primaryPhotoSlot?, secondaryPhotoSlots[], titleSlot?, titleText, subtitleSlot?, subtitleText, bodySlot?, bodyText, actionLabel, triggerActionAtFrame, accentColor, enable3DTilt, words[] }",
        recommended_shake="dreamy_float",
        recommended_transition="swirl_spin_blur",
    ),
    "DOODLE_FRAME_STICKER_JJ": SceneModuleSpec(
        module="DOODLE_FRAME_STICKER_JJ",
        group="Pastel Mograph & Kawaii Collage (Pack D)",
        best_for="Double-bordered pastel/mauve card over 15fps stop-motion B&W doodle wallpaper + jagged dark corners + inner 3D JJ bounce + Kawaii face doodles + rotating CircularOrbitTextRing + die-cut sticker lyrics.",
        props_summary="{ photoSlots[min 1], cutFrames[], frameBgColor, innerBorderColor, cornerAccentColor, stickerOutlineColor, stopMotionFps, showFaceDoodles, showOrbitTextRing, orbitRingText, words[] }",
        recommended_shake="none",
        recommended_transition="whip_zoom_blur",
    ),
    "TAPED_WALL_WORLD_JOURNEY": SceneModuleSpec(
        module="TAPED_WALL_WORLD_JOURNEY",
        group="3D World Camera & Cosmic (Pack D)",
        best_for="Warm textured plaster gallery wall with taped photo prints, red pushpins, and open scrapbook card explored via `<WorldCamera>` whip-pans with velocity directional motion blur.",
        props_summary="{ photoSlots[1..6], wallColor, tapeColor, pinColor, noteTitleSlot?, noteTitleText, noteBodySlot?, noteBodyText, showOpenScrapbook, motionBlurIntensity, words[] }",
        recommended_shake="none",
        recommended_transition="camera_pan_slide",
    ),
    "ORBITAL_SPACE_LASER_STAGE": SceneModuleSpec(
        module="ORBITAL_SPACE_LASER_STAGE",
        group="3D World Camera & Cosmic (Pack D)",
        best_for="Curved Earth horizon in starfield space with electric atmospheric limb glow, animated blue SVG orbital laser strike + shockwaves, night-city dive overlay, and 3D tilted kinetic lyrics.",
        props_summary="{ photoSlot?, headlineSlot?, headlineText, subtitleSlot?, subtitleText?, laserColor, atmosphereColor, laserStrikeAtFrame, showNightCityOverlay, words[] }",
        recommended_shake="impact_micro",
        recommended_transition="vhs_scanline_glitch_tear",
    ),
}

# Dynamic in-memory registry of Admin-forged modules promoted to AI (`PUBLISHED_FOR_AI` / `PUBLISHED_STORE`)
DYNAMIC_FORGED_MODULES: dict[str, dict[str, Any]] = {}


def register_forged_module_in_catalog(
    *,
    slug: str,
    name: str,
    description: str,
    module_kind: str,
    style_tags: list[str],
    props_schema_json: dict[str, Any],
    version: int = 1,
) -> dict[str, Any]:
    """Register or update an Admin-forged module so Gemini Pass 1 & Pass 2 can select it."""
    entry = {
        "slug": slug,
        "name": name,
        "description": description,
        "module_kind": module_kind,
        "style_tags": list(style_tags or []),
        "props_schema_json": dict(props_schema_json or {}),
        "version": int(version or 1),
    }
    DYNAMIC_FORGED_MODULES[slug] = entry
    return entry


def unregister_forged_module_from_catalog(slug: str) -> None:
    DYNAMIC_FORGED_MODULES.pop(slug, None)


def list_registered_forged_modules() -> list[dict[str, Any]]:
    return list(DYNAMIC_FORGED_MODULES.values())


async def sync_forged_modules_from_db(db: Any) -> int:
    """Hydrate `DYNAMIC_FORGED_MODULES` from PostgreSQL `custom_modules` table."""
    from sqlalchemy import select
    from app.models import CustomModule, CustomModuleStatus

    res = await db.execute(
        select(CustomModule).where(
            CustomModule.status.in_(
                [CustomModuleStatus.PUBLISHED_FOR_AI, CustomModuleStatus.PUBLISHED_STORE]
            )
        )
    )
    rows = res.scalars().all()
    DYNAMIC_FORGED_MODULES.clear()
    for row in rows:
        register_forged_module_in_catalog(
            slug=row.slug,
            name=row.name,
            description=row.description,
            module_kind=row.module_kind.value,
            style_tags=list(row.style_tags or []),
            props_schema_json=dict(row.props_schema_json or {}),
            version=row.version,
        )
    return len(rows)


CURATED_FONT_GROUPS: dict[str, dict[str, Any]] = {
    "Editorial & Luxury Serif": {
        "fonts": [
            "Playfair Display",
            "Instrument Serif",
            "Cormorant Garamond",
            "DM Serif Display",
            "Bodoni Moda",
        ],
        "vibe": "Poetic, romantic, sunlit minimalism, luxury greeting, newspaper/editorial headlines.",
        "pair_with": "DM Sans / Plus Jakarta Sans / Caveat",
    },
    "Clean UI & Modern Sans": {
        "fonts": [
            "Plus Jakarta Sans",
            "Inter",
            "DM Sans",
            "Outfit",
            "Manrope",
            "Poppins",
        ],
        "vibe": "Apple/iOS chat UI, music player cards, clean subtitles, modern storytelling.",
        "pair_with": "Playfair Display / Syne / Space Grotesk",
    },
    "Bold Display, Kinetic & Promo": {
        "fonts": [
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
        "vibe": "Jedag-Jedug hooks, Manga/AMV impact, Spotify Wrapped, aggressive 3D kinetic lyrics, bold bento promos.",
        "pair_with": "JetBrains Mono / Inter / Space Mono",
    },
    "Handwritten, Scrapbook & Polaroid": {
        "fonts": [
            "Caveat",
            "Reenie Beanie",
            "Shadows Into Light",
            "Homemade Apple",
            "Dancing Script",
            "Satisfy",
            "Allura",
            "Sacramento",
        ],
        "vibe": "Scrapbook collage notes, Polaroid captions, dreamy fine script overlays (Allura/Sacramento), personal diary/Apple Notes accents.",
        "pair_with": "Bagel Fat One / Cormorant Garamond / Instrument Serif / DM Sans",
    },
    "Tech, Coding, HUD & Cyber": {
        "fonts": [
            "JetBrains Mono",
            "Space Mono",
            "Fira Code",
            "Orbitron",
            "Silkscreen",
            "VT323",
        ],
        "vibe": "VS Code 3D macro, VHS camcorder HUD, cyberpunk 3D grid, audio spectrum telemetry.",
        "pair_with": "Unbounded / Archivo Black / Space Grotesk",
    },
    "Retro Bubble & Groovy Serif": {
        "fonts": [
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
        "vibe": "Volumetric fluffy cloud text (Bagel Fat One), kawaii die-cut sticker lyrics (Lilita One), pop-art lyric stickers, bubbly captions.",
        "pair_with": "Allura / Fredoka / Sora / DM Sans",
    },
    "Comic, Stamp & Impact Bold": {
        "fonts": [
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
        "vibe": "Comic sunburst callouts, grunge rubber stamps, playful bold impact stickers (Luckiest Guy), marker scribbles.",
        "pair_with": "Special Elite / Space Mono / Rubik",
    },
    "Expressive Serif Italic & Magazine": {
        "fonts": [
            "Lora",
            "Merriweather",
            "Libre Baskerville",
            "Abril Fatface",
            "Yeseva One",
            "Newsreader",
        ],
        "vibe": "Editorial print journalism, expressive notebook quotes, poetic magazine layouts.",
        "pair_with": "Archivo / Lexend / DM Sans",
    },
    "Clean Geometric & Modern Kinetic": {
        "fonts": ["Sora", "Archivo", "Lexend", "Rubik", "Kanit"],
        "vibe": "Ultra-clean geometric headlines, punchy italic kinetic lyrics (Kanit), modern mixed-media UI.",
        "pair_with": "Fraunces / JetBrains Mono / Bangers",
    },
}


TRANSITION_DESCRIPTIONS: dict[str, str] = {
    "cut": "Hard instant cut (zero overlap) for abrupt rhythmic switches.",
    "cross_fade": "Smooth opacity dissolve for calm lyrical/editorial continuity.",
    "whip_pan_left": "Fast horizontal whip-pan left with directional motion blur.",
    "whip_pan_right": "Fast horizontal whip-pan right with directional motion blur.",
    "whip_zoom": "High-velocity zoom punch transition (signature for JJ drops & lens entries).",
    "whip_spin": "Elastic rotational spin transition (great for 3D carousels & Wrapped cards).",
    "slide_up": "Clean vertical slide-up reveal (great for iOS chat / phone UI flows).",
    "flash_white": "Bright exposure white flash peak fading cleanly into next scene.",
    "blur_dissolve": "Soft optical defocus-to-sharp cross dissolve for dreamy/code transitions.",
    "warm_sunlight_flare": "Golden warm light leak flare (signature for scrapbook, polaroid, celebration).",
    "circular_iris": "Expanding radial iris wipe (signature for Vinyl Turntable & Audio Spectrum).",
    "film_burn": "Analog 35mm warm amber light-burn splice (signature for Film Strip & VHS).",
    "paper_fold": "Tactile 3D paper crease/fold transition (signature for Newspaper & Notes).",
    "glitch_tear": "Horizontal RGB scanline tear (signature for Kinetic 3D Grid & cyber/AMV).",
    "shutter_slice": "Crisp diagonal/vertical shutter slice (signature for Bento Beat & Manga Panel).",
    "paper_rip_wipe": "Jagged horizontal paper tear wipe with torn white paper fiber edge (signature for scrapbook/collage).",
    "origami_unfold": "3D origami panel fold/unfold with rotateX/rotateY hinge & dynamic crease shadow.",
    "envelope_slide_in": "Scene glides cleanly out of/into an airmail striped envelope flap.",
    "starburst_explode": "Spiky comic starburst badge explodes from center with double black-white outline to switch scenes.",
    "whip_zoom_blur": "Extreme high-speed center zoom punch with peak radial/directional SVG blur mid-transition.",
    "comic_wipe_diagonal": "Angled diagonal comic wipe accented with multi-color comic speed stripes.",
    "camera_pan_slide": "Seamless continuous camera glide panning across a single shared large paper board.",
    "swirl_spin_blur": "Vortex 360-deg spin with heavy radial motion blur (signature for social UI & kinetic reels).",
    "meadow_cloud_parting": "Dreamy center-parting cloud/meadow reveal with soft sunlit mist glow (signature for Cloud Typo & Heavenly Collage).",
    "vhs_scanline_glitch_tear": "Heavy analog VHS tracking bar & horizontal chromatic scanline tear (signature for Orbital Space & retro transitions).",
    "horizontal_strip_slice": "3 staggered horizontal slices wiping cleanly across the canvas (signature for Pastel Mograph Cutout).",
}


STYLE_TO_BUILDING_BLOCKS_RULEBOOK = """
=== STYLE-TO-BUILDING-BLOCKS MOTION DIRECTOR RULEBOOK ===
NEVER lazily default every video to `PHOTO_VELOCITY_CUT` or `Plus Jakarta Sans`! Match the reference video's true visual DNA or user prompt to the exact building blocks below:

1. SCRAPBOOK / POLAROID / POETIC ESTETIK:
   - Modules: `SCRAPBOOK_COLLAGE_JOURNEY` -> `POLAROID_TABLE_SHOWCASE` -> `SUNLIT_MINIMAL_TYPO`
   - Fonts: heading `"Cormorant Garamond"` or `"Instrument Serif"`, body `"Caveat"` or `"DM Sans"`
   - FX & Look: `colorGrade: "warm_kodak"` or `"pastel_dream"`, `globalFx: { paperTexture: 0.25, filmGrain: 0.16, lightLeak: "warm_amber", goboShadow: "window_blinds" }`
   - Transitions & Shake: `warm_sunlight_flare` / `blur_dissolve`, shake `"none"` or `"dreamy_float"`

2. CHAT STORY / DM / LATE NIGHT CONFESSION:
   - Modules: `IOS_CHAT_NOTIFICATION` -> `NOTES_STORY_TYPING` -> `GLASS_ALBUM_SHOWCASE` (or `MUSIC_PLAYER_OUTRO`)
   - Fonts: heading `"Plus Jakarta Sans"` or `"Instrument Serif"`, body `"Inter"`
   - FX & Look: `colorGrade: "cool_cinema"` or `"moody_teal"`, `globalFx: { vignette: 0.28, filmGrain: 0.12 }`
   - Transitions & Shake: `slide_up` / `blur_dissolve`, shake `"dreamy_float"` or `"none"`

3. ANALOG 35MM FILM / NOSTALGIA / TRAVEL REEL:
   - Modules: `FILM_STRIP_ROLL` + `VHS_RETRO_CAMCORDER` + `POLAROID_TABLE_SHOWCASE`
   - Fonts: heading `"Playfair Display"` or `"VT323"`, body `"Caveat"` or `"Space Mono"`
   - FX & Look: `colorGrade: "warm_kodak"` or `"muted_film"`, `globalFx: { filmGrain: 0.34, vignette: 0.32, lightLeak: "vintage_burn" }`
   - Transitions & Shake: `film_burn`, shake `"subtle_handheld"`

4. EDITORIAL PRINT / MAGAZINE / STORYTELLING ZINE:
   - Modules: `NEWSPAPER_MAGAZINE_COLLAGE` + `NOTES_STORY_TYPING` + `RIBBON_PATH_TYPOGRAPHY`
   - Fonts: heading `"Playfair Display"` or `"Bodoni Moda"`, body `"DM Sans"` or `"Reenie Beanie"`
   - FX & Look: `colorGrade: "bw_editorial"` or `"muted_film"`, `globalFx: { paperTexture: 0.32, filmGrain: 0.18 }`
   - Transitions & Shake: `paper_fold`, shake `"none"` or `"dreamy_float"`

5. JEDAG-JEDUG (JJ) / ALIGHT MOTION VELOCITY / BASS DROP (ONLY when genuinely JJ/velocity!):
   - Modules: Calm intro scene before `dropFrame` (e.g. `PHOTO_VELOCITY_CUT` with `shakePreset: "none"`, or `THREE_D_CARD_CAROUSEL` / `VHS_RETRO_CAMCORDER`) -> Beat drop using `JJ_MULTICAM_VELOCITY` (or `PHOTO_VELOCITY_CUT`) + `SPLIT_SCREEN_BENTO_BEAT` + `AUDIO_SPECTRUM_STAGE` outro
   - Fonts: heading `"Unbounded"` or `"Anton"` or `"Syne"`, body `"Space Grotesk"` or `"JetBrains Mono"`
   - FX & Look: `colorGrade: "cyber_neon"` or `"cool_cinema"`, `globalFx: { chromaticEdge: 0.22, vignette: 0.35 }`
   - Transitions & Shake: `whip_zoom` / `whip_spin` / `shutter_slice`, shake `"alight_bounce"` / `"beat_punch"` (or `"none"` inside `JJ_MULTICAM_VELOCITY` since it runs its own 4-step Alight Motion physics)

6. 3D KINETIC LYRICS / AGGRESSIVE EDIT / AMV / MANGA:
   - Modules: `KINETIC_3D_GRID_STAGE` + `MANGA_HALFTONE_PANEL` + `KINETIC_TYPO_SOLO` + `AUDIO_SPECTRUM_STAGE`
   - Fonts: heading `"Anton"` or `"Archivo Black"` or `"Bebas Neue"`, body `"JetBrains Mono"` or `"Orbitron"`
   - FX & Look: `colorGrade: "cyber_neon"` or `"bw_editorial"`, `globalFx: { scanlines: 0.16, halftoneDots: 0.12, vignette: 0.35 }`
   - Transitions & Shake: `glitch_tear` / `shutter_slice` / `whip_pan_left`, shake `"impact_micro"` or `"heavy_bass"`

7. SPOTIFY WRAPPED / MUSIC SHOWCASE / PHONE & VINYL:
   - Modules: `DEVICE_CAMERA_INTRO` -> `PHONE_MOCKUP_STAGE` -> `SYNCED_LYRICS_VIEW` -> `VINYL_TURNTABLE` -> `SPOTIFY_WRAPPED_CARD` / `GLASS_ALBUM_SHOWCASE` / `MUSIC_PLAYER_OUTRO`
   - Fonts: heading `"Bricolage Grotesque"` or `"Outfit"` or `"Syne"`, body `"Manrope"` or `"DM Sans"`
   - FX & Look: `colorGrade: "cool_cinema"` or `"none"`, `globalFx: { lightLeak: "prism_rainbow", particles: "floating_dust" }`
   - Transitions & Shake: `whip_zoom` / `circular_iris` / `whip_spin`, shake `"orbit_tilt"` or `"dreamy_float"`

8. CELEBRATION / HOLIDAY / BIRTHDAY / ANNIVERSARY / LUXURY PROMO:
   - Modules: `CELEBRATION_GREETING_STAGE` + `POLAROID_TABLE_SHOWCASE` + `SUNLIT_MINIMAL_TYPO`
   - Fonts: heading `"Bodoni Moda"` or `"DM Serif Display"`, body `"Dancing Script"` or `"Plus Jakarta Sans"`
   - FX & Look: `colorGrade: "sunset_golden"` or `"pastel_dream"`, `globalFx: { particles: "bokeh_warm" or "snow_soft", lightLeak: "rose_glow", vignette: 0.22 }`
   - Transitions & Shake: `warm_sunlight_flare` / `cross_fade`, shake `"dreamy_float"`

9. CODING / DEVELOPER / LYRICS IN VS CODE:
   - Modules: `CODE_EDITOR_WINDOW` (`cameraMode: "macro_follow"`) + `KINETIC_3D_GRID_STAGE` + `AUDIO_SPECTRUM_STAGE`
   - Fonts: heading `"JetBrains Mono"` or `"Fira Code"`, body `"Space Mono"`
   - FX & Look: `colorGrade: "moody_teal"` or `"cool_cinema"`, `globalFx: { scanlines: 0.12, vignette: 0.42 }`
   - Transitions & Shake: `blur_dissolve` / `glitch_tear`, shake `"none"`

10. MIXED-MEDIA / PAPER-CRAFT / POP-ART COLLAGE / STOP-MOTION:
   - Modules: `NOTEBOOK_STAMP_COLLAGE` -> `PUZZLE_DUO_STAGE` -> `POPART_SPEECH_STARBURST` -> `AIRMAIL_AIRPLANE_REVEAL` -> `DUOTONE_VINYL_CUTOUT` -> `POSTAGE_STAMP_LETTER_FINALE`
   - Fonts: heading `"Fraunces"`, `"Shrikhand"`, `"Bangers"`, `"Fredoka"`, or `"Titan One"`; body `"Special Elite"`, `"Lora"`, or `"Space Mono"`
   - Text Styles: Mix per-word `"rubber_stamp"`, `"sticker_outline"`, `"ransom_tape"`, `"comic_bubble"`, `"underline_scribble"`
   - FX & Look: `globalFx: { stopMotionFps: 15, paperTexture: 0.25, paperFoldCrease: 0.3, halftoneOverlay: 0.2 }`
   - Transitions & Shake: `paper_rip_wipe` / `origami_unfold` / `starburst_explode` / `envelope_slide_in` / `comic_wipe_diagonal` / `camera_pan_slide`, shake `"none"`
""".strip()


def get_catalog_stats() -> dict[str, int]:
    """Return canonical counts synced directly with Pydantic blueprint types."""
    return {
        "scene_modules": len(ALL_SCENE_MODULES),
        "curated_fonts": len(ALL_CURATED_FONTS),
        "transitions": len(ALL_TRANSITIONS),
        "text_animations": len(ALL_TEXT_ANIMATIONS),
        "text_styles": len(ALL_TEXT_STYLES),
        "shake_presets": len(ALL_SHAKE_PRESETS),
        "post_fx_sliders": len(GLOBAL_POST_FX_SLIDERS),
        "light_leaks": len(ALL_LIGHT_LEAKS),
        "gobo_shadows": len(ALL_GOBO_SHADOWS),
        "particles": len(ALL_PARTICLES),
        "color_grades": len(ALL_COLOR_GRADES),
        "border_frame_styles": len(ALL_BORDER_FRAME_STYLES),
        "stop_motion_fps_options": len(ALL_STOP_MOTION_FPS),
    }


def build_director_catalog_prompt() -> str:
    """Render the complete 26-module, 32-font, 15-transition, and Global FX catalog for Gemini."""
    grouped: dict[str, list[SceneModuleSpec]] = {}
    for mod_name in ALL_SCENE_MODULES:
        spec = SCENE_MODULE_REGISTRY.get(mod_name)
        if spec is None:
            continue
        grouped.setdefault(spec.group, []).append(spec)

    lines: list[str] = [
        f"Available OneRemo Motion Engine Catalog ({len(ALL_SCENE_MODULES)} Scene Modules, {len(ALL_CURATED_FONTS)} Curated Fonts, {len(ALL_TRANSITIONS)} Transitions, {len(ALL_TEXT_ANIMATIONS)} Text Animations, {len(ALL_COLOR_GRADES)} Color Grades, 60fps):"
    ]

    idx = 1
    for group_name, specs in grouped.items():
        lines.append(f"\n[{group_name}]")
        for s in specs:
            lines.append(
                f"{idx}. {s.module}: {s.best_for}\n"
                f"   props: {s.props_summary}\n"
                f"   defaults: shake={s.recommended_shake}, transitionOut={s.recommended_transition}"
            )
            idx += 1

    lines.append(f"\n[{len(ALL_CURATED_FONTS)} CURATED GOOGLE FONTS — Pick cohesive heading+body pairs!]")
    for grp, info in CURATED_FONT_GROUPS.items():
        font_list = ", ".join(f'"{f}"' for f in info["fonts"])
        lines.append(f"- {grp}: {font_list} | Vibe: {info['vibe']}")

    lines.append(f"\n[{len(ALL_TRANSITIONS)} TRANSITION TYPES (durationFrames 10..24 when not 'cut')]")
    for t_name in ALL_TRANSITIONS:
        desc = TRANSITION_DESCRIPTIONS.get(t_name, t_name)
        lines.append(f"- {t_name}: {desc}")

    lines.append(
        "\n[TEXT ANIMATIONS, COLLAGE STYLES & PROCEDURAL BACKGROUNDS]\n"
        f"- animation ({len(ALL_TEXT_ANIMATIONS)}): {', '.join(ALL_TEXT_ANIMATIONS)}\n"
        f"- textStyle ({len(ALL_TEXT_STYLES)}): {', '.join(ALL_TEXT_STYLES)}\n"
        "  * Collage styles (can mix per TimedWord in the same sentence!): rubber_stamp (grunge double-border slam + 4f shake), sticker_outline (bold retro die-cut contour), ransom_tape (tilted torn tape strip), comic_bubble (speech bubble with bubbleTail: left|right|bottom), underline_scribble (animated SVG underline)\n"
        "- ProceduralBackground (usable in Pack C & FREEFORM_MOTION_CANVAS canvasBackground.type): notebook_lined, blueprint_grid, comic_sunburst, halftone_radial, crumpled_kraft"
    )

    lines.append(
        "\n[CAMERA & GLOBAL POST-FX]\n"
        f"- camera.easing: linear, easeOut, easeInOut, expoOut, springSnappy, springSmooth\n"
        f"- camera.shakePreset ({len(ALL_SHAKE_PRESETS)}): {', '.join(ALL_SHAKE_PRESETS)}\n"
        f"- globalFx sliders (0.0..1.0): {', '.join(GLOBAL_POST_FX_SLIDERS)}\n"
        f"- globalFx.lightLeak: {', '.join(ALL_LIGHT_LEAKS)}\n"
        f"- globalFx.goboShadow: {', '.join(ALL_GOBO_SHADOWS)}\n"
        f"- globalFx.particles: {', '.join(ALL_PARTICLES)}\n"
        f"- globalFx.stopMotionFps: {', '.join(str(x) for x in ALL_STOP_MOTION_FPS)}\n"
        f"- globalFx.borderFrameStyle: {', '.join(ALL_BORDER_FRAME_STYLES)}\n"
        f"- colorGrade ({len(ALL_COLOR_GRADES)}): {', '.join(ALL_COLOR_GRADES)}"
    )

    if DYNAMIC_FORGED_MODULES:
        lines.append(
            f"\n[CUSTOM FORGED MODULES ({len(DYNAMIC_FORGED_MODULES)} ADMIN-VERIFIED REACT COMPONENTS)]"
        )
        lines.append(
            'Invoke any verified forged component via `module: "CUSTOM_FORGED_MODULE"` with `props: { customModuleSlug, customModuleVersion, moduleConfig, photoSlots, textSlots, assetSlots, words }`:'
        )
        for slug, entry in DYNAMIC_FORGED_MODULES.items():
            tags_str = ", ".join(entry.get("style_tags") or [])
            schema_preview = entry.get("props_schema_json") or {}
            photo_ids = [
                p.get("slotId")
                for p in (schema_preview.get("photos") or [])
                if isinstance(p, dict) and p.get("slotId")
            ]
            text_ids = [
                t.get("slotId")
                for t in (schema_preview.get("texts") or [])
                if isinstance(t, dict) and t.get("slotId")
            ]
            lines.append(
                f'- slug="{slug}" (v{entry.get("version", 1)}, {entry.get("module_kind", "SCENE_MODULE")}): '
                f'{entry.get("name")} — {entry.get("description")} | tags: [{tags_str}] | '
                f"photoSlots={photo_ids}, textSlots={text_ids}"
            )

    lines.append(
        "\nSTRICT BLUEPRINT CONSTRAINTS:\n"
        '- version MUST be "1.0".\n'
        "- meta: width in {1080, 1920}, height in {1920, 1080, 1350}, fps MUST be 60, durationInFrames 60..7200.\n"
        "- All hex colors MUST match ^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$.\n"
        "- All slotId and scene id MUST match ^[a-z0-9_]+$.\n"
        "- Every photoSlot / textSlot / wordSlotIds / assetSlot referenced in scenes MUST exist in editableSlots."
    )
    return "\n".join(lines)


def build_style_rulebook_prompt() -> str:
    return STYLE_TO_BUILDING_BLOCKS_RULEBOOK


def normalize_curated_font(value: Any, fallback: str = "Plus Jakarta Sans") -> str:
    if isinstance(value, str):
        stripped = value.strip()
        if stripped in ALL_CURATED_FONTS:
            return stripped
        lower_map = {f.lower(): f for f in ALL_CURATED_FONTS}
        if stripped.lower() in lower_map:
            return lower_map[stripped.lower()]
    return fallback


def normalize_transition_type(value: Any, fallback: str = "cross_fade") -> str:
    if isinstance(value, str):
        cleaned = value.strip().lower().replace("-", "_").replace(" ", "_")
        if cleaned in ALL_TRANSITIONS:
            return cleaned
    return fallback


def normalize_shake_preset(value: Any, fallback: str = "none") -> str:
    if isinstance(value, str):
        cleaned = value.strip().lower().replace("-", "_").replace(" ", "_")
        if cleaned in ALL_SHAKE_PRESETS:
            return cleaned
    return fallback


def normalize_color_grade(value: Any) -> str:
    if isinstance(value, str):
        cleaned = value.strip().lower().replace("-", "_").replace(" ", "_")
        if cleaned in ALL_COLOR_GRADES:
            return cleaned
    return "none"
