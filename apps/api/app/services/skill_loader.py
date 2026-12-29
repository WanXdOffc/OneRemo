"""
Smart Skill Composer (`skill_loader.py`) for OneRemo's Orthogonal Motion Craft Engine.

Loads 15 deep motion-craft skill playbooks from `apps/api/app/skills/`:
- Tier 1 (`01`, `02`, `03`): Universal Core Laws — ALWAYS loaded in Pass 2.
- Pass 1 Exclusive (`15`): Genre-Free Reference Deconstruction Method — ALWAYS loaded in Pass 1.
- Tier 2–4 (`04`–`14`): 11 Orthogonal Craft Skills — dynamically composed (4–6 skills)
  for Pass 2 based on Pass 1 `requiredSkills`, visual/pacing signals, audio analysis,
  and user prompt semantics.
- Includes Anti-Copy Guard when combining Craft Skills with `pgvector` recalled recipes.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, Optional

SKILLS_DIR = Path(__file__).resolve().parent.parent / "skills"


@dataclass(frozen=True)
class SkillMetadata:
    skill_id: str
    filename: str
    tier: int
    title: str
    summary: str
    keywords: tuple[str, ...]


SKILL_CATALOG: tuple[SkillMetadata, ...] = (
    # --- Tier 1: Universal Core Laws (ALWAYS loaded in Pass 2) ---
    SkillMetadata(
        skill_id="01-remotion-technical-laws",
        filename="01-remotion-technical-laws.md",
        tier=1,
        title="Remotion Technical Laws & Safe-Zone Engineering",
        summary="60fps frame math, 9:16/4:5/1:1/16:9 safe zones, font-size anti-overflow limits, strict deterministic JSON rules.",
        keywords=("remotion", "60fps", "safe zone", "schema", "overflow"),
    ),
    SkillMetadata(
        skill_id="02-animation-physics-curves",
        filename="02-animation-physics-curves.md",
        tier=1,
        title="Animation Physics & Easing Curve Mastery",
        summary="12 animation principles, cubic-bezier catalog ([0.16,1,0.3,1], [0.85,0,0.15,1], elastic overshoot, slam), alive idle drift.",
        keywords=("spring", "bezier", "easing", "anticipation", "overshoot", "physics"),
    ),
    SkillMetadata(
        skill_id="03-anti-monotony-direction",
        filename="03-anti-monotony-direction.md",
        tier=1,
        title="Anti-Monotony Direction & Contrast Architecture",
        summary="Scene-to-scene 2-dimension contrast mandate, anti-repetition rules, hybrid preset + FREEFORM_MOTION_CANVAS freedom.",
        keywords=("contrast", "direction", "anti-monotony", "pacing", "hybrid"),
    ),
    # --- Tier 2: Motion, Space & Rhythm (Dynamic) ---
    SkillMetadata(
        skill_id="04-camera-cinematography",
        filename="04-camera-cinematography.md",
        tier=2,
        title="Camera Cinematography & Parallax Framing",
        summary="Dolly, pull-back reveal, Dutch tilt, rack-focus blurPx, 3D orbital drift, and multi-depth foreground/midground/background parallax.",
        keywords=(
            "camera",
            "cinematic",
            "sinematik",
            "parallax",
            "dolly",
            "pan",
            "orbit",
            "rack focus",
            "blur",
            "depth",
            "glide",
            "dutch tilt",
            "travel",
            "vlog",
            "film",
        ),
    ),
    SkillMetadata(
        skill_id="05-audio-visual-phrasing",
        filename="05-audio-visual-phrasing.md",
        tier=2,
        title="Audio-Visual Phrasing & Musical Synchronization",
        summary="Macro vs micro beat architecture, -2..-3f pre-hit anticipation, build-up silence before drop, lyric phrasing & beatReaction tuning.",
        keywords=(
            "beat",
            "bpm",
            "drop",
            "bass",
            "music",
            "musik",
            "lagu",
            "lirik",
            "lyrics",
            "song",
            "audio",
            "rhythm",
            "ritme",
            "sync",
            "chorus",
            "vinyl",
            "spectrum",
        ),
    ),
    SkillMetadata(
        skill_id="06-motivated-transitions",
        filename="06-motivated-transitions.md",
        tier=2,
        title="Motivated Transitions & Seamless Continuity",
        summary="10-18f overlap transitions mapped to visual motivation (match-cut, whip-blur, paper rip, origami, starburst, exposure bridge).",
        keywords=(
            "transition",
            "transisi",
            "match cut",
            "whip",
            "paper rip",
            "origami",
            "envelope",
            "flare",
            "iris",
            "seamless",
            "smooth",
            "mulus",
            "wipe",
        ),
    ),
    SkillMetadata(
        skill_id="07-high-energy-impulse-physics",
        filename="07-high-energy-impulse-physics.md",
        tier=2,
        title="High-Energy Impulse Physics & Velocity Choreography",
        summary="Exponential decay post-impact, 4-step multi-axis Alight Motion choreography, mandatory MotionTile, velocity blur & chromatic beat split.",
        keywords=(
            "jj",
            "jedag",
            "jedug",
            "velocity",
            "alight motion",
            "bass drop",
            "amv",
            "anime",
            "sports",
            "manga",
            "hype",
            "aggressive",
            "agresif",
            "glitch",
            "bento",
            "fast cut",
            "timur",
            "energi tinggi",
        ),
    ),
    # --- Tier 3: Graphic Design, Typography & Materiality (Dynamic) ---
    SkillMetadata(
        skill_id="08-composition-and-hierarchy",
        filename="08-composition-and-hierarchy.md",
        tier=3,
        title="Composition, Visual Hierarchy & Swiss Grid Design",
        summary="Single focal anchor rule, Swiss modular grids, asymmetric tension, intentional negative space (35-60%), responsive 9:16/4:5/1:1/16:9 balance.",
        keywords=(
            "minimal",
            "minimalis",
            "clean",
            "bersih",
            "editorial",
            "poster",
            "swiss",
            "grid",
            "promo",
            "produk",
            "product",
            "brand",
            "luxury",
            "mewah",
            "negative space",
            "magazine",
            "koran",
            "greeting",
            "ucapan",
        ),
    ),
    SkillMetadata(
        skill_id="09-kinetic-typography-craft",
        filename="09-kinetic-typography-craft.md",
        tier=3,
        title="Kinetic Typography Craft & 58-Font Pairing System",
        summary="3:1 scale contrast, mixed collage textStyles within 1 sentence, 58 CuratedFont pairings, mask reveals & tracking expansion.",
        keywords=(
            "typography",
            "tipografi",
            "font",
            "lirik",
            "lyrics",
            "quote",
            "kutipan",
            "teks",
            "text",
            "kinetic",
            "headline",
            "kata",
            "bubble",
            "stamp",
            "stempel",
            "tape",
            "scribble",
            "puitis",
            "poetic",
        ),
    ),
    SkillMetadata(
        skill_id="10-color-science-and-lighting",
        filename="10-color-science-and-lighting.md",
        tier=3,
        title="Color Science, Contrast Legibility & Lighting Design",
        summary="60-30-10 color balance, >=4.5:1 photo-text legibility scrims/outlines, colorGrade calibration, gobo shadows & studio gradient orbs.",
        keywords=(
            "color",
            "warna",
            "lighting",
            "cahaya",
            "sunlit",
            "golden",
            "pastel",
            "neon",
            "monochrome",
            "dark",
            "gelap",
            "warm",
            "hangat",
            "glow",
            "bloom",
            "minimal",
            "promo",
            "produk",
            "product",
            "brand",
        ),
    ),
    SkillMetadata(
        skill_id="11-tactile-materials-and-fx",
        filename="11-tactile-materials-and-fx.md",
        tier=3,
        title="Tactile Materials, Stop-Motion Boil & Post-FX Precision",
        summary="Calibrated film grain, paper texture/fold crease, halftone dots, 12/15fps stopMotionFps boil, die-cut StickerCutout + duotone echo, VHS/CRT.",
        keywords=(
            "collage",
            "kolase",
            "paper",
            "kertas",
            "scrapbook",
            "polaroid",
            "stiker",
            "sticker",
            "cutout",
            "pop-art",
            "pop art",
            "stop motion",
            "stop-motion",
            "stamp",
            "stempel",
            "perangko",
            "airmail",
            "puzzle",
            "sunburst",
            "notebook",
            "buku",
            "halftone",
            "vhs",
            "retro",
            "vintage",
            "analog",
            "35mm",
            "film",
            "zine",
        ),
    ),
    SkillMetadata(
        skill_id="12-3d-spatial-layering",
        filename="12-3d-spatial-layering.md",
        tier=3,
        title="3D Spatial Layering & Depth Architecture",
        summary="perspectivePx lens feel, 4-plane Z-stack discipline, 3D card elevation, rotateX/Y/Z choreography & depth-of-field blur.",
        keywords=(
            "3d",
            "perspective",
            "perspektif",
            "carousel",
            "card",
            "kartu",
            "glass",
            "kaca",
            "layer",
            "depth",
            "floating",
            "melayang",
            "orbit",
            "wrapped",
            "iphone",
            "phone",
            "hp",
            "showcase",
            "produk",
            "product",
        ),
    ),
    # --- Tier 4: Synthesis & Specialized Craft (Dynamic + Pass 1) ---
    SkillMetadata(
        skill_id="13-freeform-canvas-mastery",
        filename="13-freeform-canvas-mastery.md",
        tier=4,
        title="FREEFORM_MOTION_CANVAS Architect Mastery",
        summary="6-12 layer custom scene blueprint architecture (ProceduralBackground, starburst, stamp_badge, cutout, SVG path, glass_card, slot binding).",
        keywords=(
            "freeform",
            "custom",
            "kustom",
            "original",
            "unik",
            "unique",
            "creative",
            "kreatif",
            "svg",
            "collage",
            "kolase",
            "promo",
            "produk",
            "product",
            "minimalis",
            "poster",
            "mixed",
        ),
    ),
    SkillMetadata(
        skill_id="14-ui-code-and-data-storytelling",
        filename="14-ui-code-and-data-storytelling.md",
        tier=4,
        title="UI, Code & Data Storytelling Craft",
        summary="Apple/Linear-grade product UI stages, iOS chat/notifications, 3D macro VS Code typing, Spotify Wrapped stats & glass feature cards.",
        keywords=(
            "ui",
            "ux",
            "app",
            "saas",
            "produk",
            "product",
            "promo",
            "iklan",
            "launch",
            "apple",
            "linear",
            "iphone",
            "hp",
            "chat",
            "imessage",
            "whatsapp",
            "notifikasi",
            "notification",
            "code",
            "coding",
            "vscode",
            "vs code",
            "terminal",
            "developer",
            "wrapped",
            "stat",
            "data",
            "kpi",
            "tech",
        ),
    ),
    SkillMetadata(
        skill_id="15-reference-deconstruction-method",
        filename="15-reference-deconstruction-method.md",
        tier=4,
        title="Genre-Free Reference Deconstruction Method",
        summary="Pass 1 forensic observation method: motionGrammar, pacingProfile, visualDensity, freeformOpportunities, verbatim lyrics & requiredSkills.",
        keywords=("pass1", "deconstruction", "vision", "reference"),
    ),
)

SKILL_REGISTRY: dict[str, SkillMetadata] = {s.skill_id: s for s in SKILL_CATALOG}
CORE_SKILL_IDS: tuple[str, ...] = tuple(s.skill_id for s in SKILL_CATALOG if s.tier == 1)
PASS1_SKILL_ID: str = "15-reference-deconstruction-method"
DYNAMIC_SKILL_IDS: tuple[str, ...] = tuple(
    s.skill_id
    for s in SKILL_CATALOG
    if s.tier in (2, 3, 4) and s.skill_id != PASS1_SKILL_ID
)


@lru_cache(maxsize=32)
def load_skill_markdown(skill_id: str) -> str:
    """Read a skill markdown file from disk with in-memory caching."""
    meta = SKILL_REGISTRY.get(skill_id)
    if meta is None:
        raise KeyError(f"Unknown motion craft skill_id: {skill_id}")
    path = SKILLS_DIR / meta.filename
    if not path.is_file():
        raise FileNotFoundError(f"Skill file missing: {path}")
    return path.read_text(encoding="utf-8").strip()


def normalize_skill_id(raw: str) -> Optional[str]:
    """Normalize shorthand ('09', '9', 'kinetic-typography') or exact IDs into canonical skill_id."""
    cleaned = (raw or "").strip().lower().replace("_", "-").replace(".md", "")
    if not cleaned:
        return None
    if cleaned in SKILL_REGISTRY:
        return cleaned
    # Numeric prefix match ("04", "4", "13-freeform")
    m = re.match(r"^0?(\d{1,2})\b", cleaned)
    if m:
        prefix = f"{int(m.group(1)):02d}-"
        for sid in SKILL_REGISTRY:
            if sid.startswith(prefix):
                return sid
    # Partial slug match
    for sid in SKILL_REGISTRY:
        if cleaned in sid:
            return sid
    return None


def get_dynamic_skills_index_text() -> str:
    """Compact 1-line-per-skill index of Tier 2-4 skills for Pass 1 selection."""
    lines = [
        "Daftar 11 Dynamic Motion Craft Skills (Tier 2-4) — pilih 4 sampai 6 ID untuk `requiredSkills`:"
    ]
    for sid in DYNAMIC_SKILL_IDS:
        meta = SKILL_REGISTRY[sid]
        lines.append(f"- `{meta.skill_id}` (Tier {meta.tier}): {meta.summary}")
    return "\n".join(lines)


def get_pass1_deconstruction_skill_block() -> str:
    """Return Skill 15 (always loaded in Pass 1) + concise catalog of Tier 2-4 dynamic skills."""
    body = load_skill_markdown(PASS1_SKILL_ID)
    return f"{body}\n\n{get_dynamic_skills_index_text()}"


def select_dynamic_skills(
    *,
    observation: Any = None,
    prompt_text: Optional[str] = None,
    storyboard: Optional[dict[str, Any]] = None,
    analysis: Any = None,
    min_skills: int = 4,
    max_skills: int = 6,
) -> list[str]:
    """
    Dynamically score and select 4..6 orthogonal skills from Tier 2-4 (`04`..`14`)
    without locking the AI Director into rigid genre silos.
    """
    scores: dict[str, float] = {sid: 0.0 for sid in DYNAMIC_SKILL_IDS}

    def boost(sid: str, delta: float) -> None:
        if sid in scores:
            scores[sid] += delta

    # 1. Explicit Pass 1 `requiredSkills` (strongest signal)
    if observation is not None:
        req = getattr(observation, "requiredSkills", None) or []
        for idx, raw_sid in enumerate(req):
            norm = normalize_skill_id(str(raw_sid))
            if norm in scores:
                boost(norm, 12.0 - idx * 0.4)

        # 2. Structured Genre-Free Signals from Pass 1 VisionObservation
        primary_style = str(getattr(observation, "primaryStyle", "") or "").upper()
        pacing = str(getattr(observation, "pacingProfile", "") or "").lower()
        density = str(getattr(observation, "visualDensity", "") or "").lower()
        uses_cutouts = bool(getattr(observation, "usesSubjectCutouts", False))
        has_stop_motion = bool(getattr(observation, "hasStopMotionFeel", False))
        needs_freeform = bool(getattr(observation, "needsFreeformCanvas", False))
        freeform_opps = getattr(observation, "freeformOpportunities", None) or []
        novel_tech = getattr(observation, "novelVisualTechniques", None) or []
        on_screen_texts = getattr(observation, "onScreenTexts", None) or []
        detected_gfx = getattr(observation, "detectedGraphicElements", None) or []
        motion_grammar = str(getattr(observation, "motionGrammar", "") or "")

        if uses_cutouts or has_stop_motion or primary_style == "PAPER_CRAFT_POPART":
            boost("11-tactile-materials-and-fx", 8.5)
            boost("09-kinetic-typography-craft", 6.5)
            boost("06-motivated-transitions", 5.5)
            boost("13-freeform-canvas-mastery", 5.0)

        if primary_style == "JJ_VELOCITY" or pacing == "high_energy_cuts":
            boost("07-high-energy-impulse-physics", 9.0)
            boost("05-audio-visual-phrasing", 7.5)
            boost("06-motivated-transitions", 6.0)
            boost("04-camera-cinematography", 4.5)

        if pacing == "building_contrast":
            boost("05-audio-visual-phrasing", 6.5)
            boost("07-high-energy-impulse-physics", 5.0)
            boost("06-motivated-transitions", 4.5)

        if pacing in ("slow_poetic", "rhythmic_editorial"):
            boost("04-camera-cinematography", 4.5)
            boost("10-color-science-and-lighting", 4.5)

        if density == "minimal":
            boost("08-composition-and-hierarchy", 7.5)
            boost("10-color-science-and-lighting", 6.0)
            boost("09-kinetic-typography-craft", 4.5)
        elif density == "rich_collage":
            boost("11-tactile-materials-and-fx", 7.0)
            boost("08-composition-and-hierarchy", 4.5)
            boost("09-kinetic-typography-craft", 5.0)
        elif density == "kinetic_dense":
            boost("09-kinetic-typography-craft", 7.0)
            boost("12-3d-spatial-layering", 6.0)
            boost("07-high-energy-impulse-physics", 5.0)

        if needs_freeform or len(freeform_opps) > 0 or len(novel_tech) > 0:
            boost("13-freeform-canvas-mastery", 8.0)

        if len(on_screen_texts) >= 2:
            boost("09-kinetic-typography-craft", 4.5)
            boost("05-audio-visual-phrasing", 3.5)

        if primary_style in (
            "CHAT_UI_STORY",
            "VSCODE_MACRO",
            "EDITORIAL_PHONE_VINYL",
            "MUSIC_WRAPPED_SPECTRUM",
        ):
            boost("14-ui-code-and-data-storytelling", 8.0)
            boost("12-3d-spatial-layering", 5.5)

        if primary_style in ("SCRAPBOOK_COLLAGE", "ANALOG_FILM_VHS", "EDITORIAL_PRINT_NOTES"):
            boost("11-tactile-materials-and-fx", 6.5)
            boost("10-color-science-and-lighting", 5.0)
            boost("06-motivated-transitions", 4.5)

        if primary_style in ("KINETIC_LYRICS_3D", "MANGA_COMIC"):
            boost("12-3d-spatial-layering", 6.0)
            boost("09-kinetic-typography-craft", 6.5)
            boost("07-high-energy-impulse-physics", 5.5)

        # Feed Pass 1 text descriptions into keyword scorer as well
        extra_obs_text = " ".join(
            [
                motion_grammar,
                " ".join(str(x) for x in detected_gfx),
                " ".join(str(x) for x in freeform_opps),
                str(getattr(observation, "moodSummary", "") or ""),
            ]
        )
    else:
        extra_obs_text = ""

    # 3. Audio Analyzer signals
    if analysis is not None:
        beat_frames = getattr(analysis, "beat_frames", None) or []
        drop_frame = int(getattr(analysis, "drop_frame", 0) or 0)
        if len(beat_frames) >= 4:
            boost("05-audio-visual-phrasing", 4.5)
        if drop_frame > 60:
            boost("05-audio-visual-phrasing", 2.5)
            boost("06-motivated-transitions", 2.0)

    # 4. Semantic keyword matching across user prompt, storyboard, and Pass 1 descriptions
    haystack = " ".join(
        [
            prompt_text or "",
            json.dumps(storyboard or {}, ensure_ascii=False),
            extra_obs_text,
        ]
    ).lower()

    if haystack.strip():
        for sid in DYNAMIC_SKILL_IDS:
            meta = SKILL_REGISTRY[sid]
            hits = 0
            for kw in meta.keywords:
                if kw in haystack:
                    hits += 1
            if hits > 0:
                boost(sid, min(9.5, hits * 2.4))

    # 5. Deterministic tie-breaker & enforce 4..6 dynamic skills
    ranked = sorted(
        DYNAMIC_SKILL_IDS,
        key=lambda sid: (-scores[sid], sid),
    )

    # Take all genuinely relevant skills (score >= 2.0) clamped to [min_skills, max_skills]
    selected = [sid for sid in ranked if scores[sid] >= 2.0][:max_skills]
    if len(selected) < min_skills:
        for sid in ranked:
            if sid not in selected:
                selected.append(sid)
            if len(selected) >= min_skills:
                break

    # Sort selected by canonical ID order for readable prompts & logs
    return sorted(selected[:max_skills])


@dataclass(frozen=True)
class ComposedSkillsResult:
    core_ids: tuple[str, ...]
    dynamic_ids: tuple[str, ...]
    all_ids: tuple[str, ...]
    prompt_block: str


ANTI_COPY_GUARD_BLOCK = """
=== ANTI-COPY GUARD (SKILLS vs PGVECTOR RECIPES) ===
- **Motion Craft Skills di atas adalah HUKUM FISIKA & ESTETIKA WAJIB** (safe-zone, kurva bezier, kontras antar-babak, kontras warna, tipografi).
- **Recalled Recipes dari `pgvector` adalah INSPIRASI STRUKTUR SAJA** — WAJIB di-REMIX, diadaptasi, dan dievolusikan sesuai video referensi / prompt user!
- **DILARANG KERAS** menyalin mentah susunan scene, lirik, palet warna, atau urutan modul dari resep `pgvector` atau Golden Example. Ubah minimal kurva gerak, pasangan font, tata letak, dan kombinasi modul (termasuk merakit babak baru di `FREEFORM_MOTION_CANVAS`) agar setiap hasil terasa orisinal dan 100% setia pada permintaan terbaru.
""".strip()


MAX_PASS2_SKILLS_CHARS = 18_000


def _compact_skill_markdown(text: str, max_chars: int) -> str:
    """Compact a skill markdown document cleanly to fit within `max_chars` while keeping rules & JSON blocks."""
    cleaned = re.sub(r"\n{3,}", "\n\n", text.strip())
    if len(cleaned) <= max_chars:
        return cleaned

    # Keep headings, bullet rules, DO/DON'T lines, formulas, and compact code/JSON snippets first
    kept_lines: list[str] = []
    total = 0
    for line in cleaned.splitlines():
        stripped = line.rstrip()
        if total + len(stripped) + 1 > max_chars - 24:
            break
        kept_lines.append(stripped)
        total += len(stripped) + 1
    out = "\n".join(kept_lines).rstrip()
    # Close an unclosed fenced code block if truncation happened inside ```
    if out.count("```") % 2 == 1:
        out += "\n```"
    return out


def compose_pass2_skills_block(
    *,
    observation: Any = None,
    prompt_text: Optional[str] = None,
    storyboard: Optional[dict[str, Any]] = None,
    analysis: Any = None,
    has_recalled_recipes: bool = False,
    min_dynamic_skills: int = 4,
    max_dynamic_skills: int = 6,
    max_total_chars: int = MAX_PASS2_SKILLS_CHARS,
    log: bool = True,
) -> ComposedSkillsResult:
    """
    Compose the complete Pass 2 Motion Craft Skills prompt block within a strict
    character budget (~18,000 chars default) so Gemini Structured Output stays fast:
    - Always loads Tier 1 Core Skills (`01`, `02`, `03`)
    - Dynamically selects orthogonal skills from Tier 2–4 (`04`–`14`)
    - Appends Anti-Copy Guard when combining with `pgvector` recalled recipes
    """
    dynamic_ids = tuple(
        select_dynamic_skills(
            observation=observation,
            prompt_text=prompt_text,
            storyboard=storyboard,
            analysis=analysis,
            min_skills=min_dynamic_skills,
            max_skills=max_dynamic_skills,
        )
    )
    all_ids = CORE_SKILL_IDS + dynamic_ids

    header = (
        f"=== ACTIVE ORTHOGONAL MOTION CRAFT SKILLS ({len(all_ids)} SKILLS: "
        f"{len(CORE_SKILL_IDS)} CORE + {len(dynamic_ids)} DYNAMIC) ==="
    )
    footer = ANTI_COPY_GUARD_BLOCK if has_recalled_recipes else ""
    sep = "\n\n---\n\n"
    fixed_overhead = len(header) + len(footer) + len(sep) * (len(all_ids) + (1 if footer else 0)) + 64
    available_for_skills = max(3_000, max_total_chars - fixed_overhead)
    per_skill_budget = max(1_400, available_for_skills // max(1, len(all_ids)))

    sections: list[str] = [header]
    for sid in all_ids:
        raw_md = load_skill_markdown(sid)
        sections.append(_compact_skill_markdown(raw_md, per_skill_budget))

    if footer:
        sections.append(footer)

    prompt_block = sep.join(sections)
    if len(prompt_block) > max_total_chars:
        # Final safety trim keeping ANTI_COPY_GUARD intact at the end
        if footer:
            head_limit = max(1_000, max_total_chars - len(footer) - len(sep))
            head_body = sep.join(sections[:-1])[:head_limit].rstrip()
            prompt_block = f"{head_body}{sep}{footer}"
        else:
            prompt_block = prompt_block[:max_total_chars].rstrip()

    if log:
        print(
            f"[SKILL COMPOSER] Core({len(CORE_SKILL_IDS)}) + Dynamic({len(dynamic_ids)}): "
            f"{list(all_ids)} | chars={len(prompt_block)}/{max_total_chars}",
            flush=True,
        )

    return ComposedSkillsResult(
        core_ids=CORE_SKILL_IDS,
        dynamic_ids=dynamic_ids,
        all_ids=all_ids,
        prompt_block=prompt_block,
    )


def get_all_skills_audit() -> list[dict[str, Any]]:
    """Return metadata + line counts for all 15 skills (used by diagnostics & pytest)."""
    out: list[dict[str, Any]] = []
    for meta in SKILL_CATALOG:
        path = SKILLS_DIR / meta.filename
        text = path.read_text(encoding="utf-8") if path.is_file() else ""
        lines = text.splitlines()
        out.append(
            {
                "skill_id": meta.skill_id,
                "filename": meta.filename,
                "tier": meta.tier,
                "exists": path.is_file(),
                "line_count": len(lines),
                "char_count": len(text),
            }
        )
    return out
