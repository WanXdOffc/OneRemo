from __future__ import annotations

from types import SimpleNamespace

from app.services.gemini_ai import VisionObservation
from app.services.skill_loader import (
    CORE_SKILL_IDS,
    DYNAMIC_SKILL_IDS,
    PASS1_SKILL_ID,
    SKILL_CATALOG,
    compose_pass2_skills_block,
    get_all_skills_audit,
    get_pass1_deconstruction_skill_block,
    normalize_skill_id,
)


def test_all_15_motion_craft_skills_exist_and_have_technical_depth() -> None:
    """Every single one of the 15 Orthogonal Motion Craft Skills must exist and have >= 60 lines."""
    audit = get_all_skills_audit()
    assert len(SKILL_CATALOG) == 15
    assert len(audit) == 15
    assert len(CORE_SKILL_IDS) == 3
    assert len(DYNAMIC_SKILL_IDS) == 11
    assert PASS1_SKILL_ID == "15-reference-deconstruction-method"

    for item in audit:
        assert item["exists"] is True, f"Missing skill file: {item['filename']}"
        assert item["line_count"] >= 60, (
            f"Skill {item['filename']} too short ({item['line_count']} lines < 60)"
        )

    pass1_block = get_pass1_deconstruction_skill_block()
    assert "motionGrammar" in pass1_block
    assert "freeformOpportunities" in pass1_block
    for sid in DYNAMIC_SKILL_IDS:
        assert sid in pass1_block

    assert normalize_skill_id("09") == "09-kinetic-typography-craft"
    assert normalize_skill_id("13-freeform") == "13-freeform-canvas-mastery"
    assert normalize_skill_id("14_ui_code_and_data_storytelling") == "14-ui-code-and-data-storytelling"


def test_skill_composer_selects_distinct_combinations_for_three_scenarios() -> None:
    """Verify Smart Skill Composer always loads Core(3) + selects distinct 4..6 dynamic skills for 3 scenarios."""
    # Scenario 1: Video Kolase Paper-Craft / Pop-Art (cutouts + 15fps stop-motion + stamps)
    obs_collage = VisionObservation.model_validate(
        {
            "primaryStyle": "PAPER_CRAFT_POPART",
            "motionGrammar": "15fps stop-motion paper collage with slamming stamps and cutout reveals",
            "pacingProfile": "mixed_dynamic",
            "visualDensity": "rich_collage",
            "usesSubjectCutouts": True,
            "hasStopMotionFeel": True,
            "detectedGraphicElements": ["rubber_stamp", "puzzle", "sunburst", "pencil_scribble"],
            "needsFreeformCanvas": True,
            "freeformOpportunities": ["3.0s-6.0s: Cutout pop-art burst with mixed tape/sticker words"],
            "requiredSkills": [
                "11-tactile-materials-and-fx",
                "09-kinetic-typography-craft",
                "06-motivated-transitions",
                "13-freeform-canvas-mastery",
            ],
            "colorPalette": {"background": "#F8F2E4", "primaryText": "#141210", "accent": "#FF4D2D"},
            "scenesObserved": [
                {
                    "startSec": 0.0,
                    "endSec": 4.0,
                    "visualDescription": "Notebook stamp collage with cutout",
                    "suggestedModule": "NOTEBOOK_STAMP_COLLAGE",
                }
            ],
            "onScreenTexts": [
                {"text": "kau", "startSec": 0.5, "endSec": 1.2, "styleHint": "pill_tag"},
                {"text": "milikku?", "startSec": 1.2, "endSec": 2.4, "styleHint": "kinetic_bold"},
            ],
        }
    )
    res_collage = compose_pass2_skills_block(
        observation=obs_collage,
        prompt_text="video kolase kertas pop art dengan stiker cutout dan stempel",
        has_recalled_recipes=True,
        log=False,
    )

    # Scenario 2: Video JJ Cepat / High-Energy Velocity Drop
    obs_jj = VisionObservation.model_validate(
        {
            "primaryStyle": "JJ_VELOCITY",
            "motionGrammar": "calm slow zoom intro exploding into 4-step Alight Motion beat impulses",
            "pacingProfile": "high_energy_cuts",
            "visualDensity": "kinetic_dense",
            "usesSubjectCutouts": False,
            "hasStopMotionFeel": False,
            "requiredSkills": [
                "07-high-energy-impulse-physics",
                "05-audio-visual-phrasing",
                "06-motivated-transitions",
                "04-camera-cinematography",
            ],
            "colorPalette": {"background": "#07080A", "primaryText": "#FFFFFF", "accent": "#E6FF2A"},
            "scenesObserved": [
                {
                    "startSec": 0.0,
                    "endSec": 5.0,
                    "visualDescription": "High-energy bass drop cuts",
                    "suggestedModule": "JJ_MULTICAM_VELOCITY",
                }
            ],
        }
    )
    fake_analysis = SimpleNamespace(beat_frames=[0, 27, 54, 81, 108, 135], drop_frame=180)
    res_jj = compose_pass2_skills_block(
        observation=obs_jj,
        prompt_text="jedag jedug velocity bass drop cepat tanpa teks",
        analysis=fake_analysis,
        has_recalled_recipes=True,
        log=False,
    )

    # Scenario 3: Prompt Promo Produk Minimalis (tanpa video referensi)
    res_promo = compose_pass2_skills_block(
        observation=None,
        prompt_text="promo produk SaaS minimalis gaya Apple dengan kartu UI kaca 3D, warna gelap elegan, dan ruang kosong bersih",
        has_recalled_recipes=False,
        log=False,
    )

    for res in (res_collage, res_jj, res_promo):
        assert res.core_ids == CORE_SKILL_IDS
        assert 4 <= len(res.dynamic_ids) <= 6
        assert len(res.all_ids) == 3 + len(res.dynamic_ids)
        assert PASS1_SKILL_ID not in res.all_ids

    # Anti-Copy Guard appears ONLY when recalled recipes exist
    assert "ANTI-COPY GUARD" in res_collage.prompt_block
    assert "ANTI-COPY GUARD" in res_jj.prompt_block
    assert "ANTI-COPY GUARD" not in res_promo.prompt_block

    # Domain-accurate selections
    assert "11-tactile-materials-and-fx" in res_collage.dynamic_ids
    assert "09-kinetic-typography-craft" in res_collage.dynamic_ids
    assert "13-freeform-canvas-mastery" in res_collage.dynamic_ids

    assert "07-high-energy-impulse-physics" in res_jj.dynamic_ids
    assert "05-audio-visual-phrasing" in res_jj.dynamic_ids
    assert "06-motivated-transitions" in res_jj.dynamic_ids

    assert "14-ui-code-and-data-storytelling" in res_promo.dynamic_ids
    assert "08-composition-and-hierarchy" in res_promo.dynamic_ids
    assert "12-3d-spatial-layering" in res_promo.dynamic_ids

    # All 3 dynamic sets must be genuinely distinct!
    assert set(res_collage.dynamic_ids) != set(res_jj.dynamic_ids)
    assert set(res_collage.dynamic_ids) != set(res_promo.dynamic_ids)
    assert set(res_jj.dynamic_ids) != set(res_promo.dynamic_ids)
