# Skill 13: FREEFORM_MOTION_CANVAS Architect Mastery (Tier 4 — Synthesis)

> Dimuat dinamis saat AI perlu merancang babak 100% original (atau meniru gerakan/tata letak unik dari referensi) menggunakan `FREEFORM_MOTION_CANVAS`. Ini adalah senjata utama untuk kebebasan kreatif tanpa batas template kaku!

## 1. Arsitektur 6–12 Layer Standar Studio dalam Satu Scene Freeform
Jangan pernah membuat scene `FREEFORM_MOTION_CANVAS` yang sepi cuma 1 foto + 1 teks polos! Bangun komposisi berlapis lengkap:
1. **Canvas Background (`canvasBackground`):**
   - Gradient sinematik (`linear_gradient` / `radial_gradient`) ATAU procedural (`notebook_lined`, `blueprint_grid`, `comic_sunburst`, `halftone_radial`, `crumpled_kraft`).
   - Tambah `stopMotionFps: 15` bila bergaya paper-craft/kolase, atau biarkan `60` untuk gerak licin.
2. **Atmosphere Layer (`zIndex: 1–2`):** `gradient_orb` (`blendMode: "screen"`, `opacity: 0.35`) atau `shape` scrim pelindung kontras.
3. **Graphic Motifs (`zIndex: 3–4`):** `starburst` (berputar di belakang subjek), `svg_path` (garis lengkung/kotak/coretan yang tergambar hidup lewat `strokeProgress: 0 -> 1` pada koordinat `viewBox 0 0 1000 1000`).
4. **Hero Media (`zIndex: 5–6`):** Layer `image` terikat `photoSlotId`:
   - Untuk velocity/zoom-out: `useMotionTile: true` + `beatReaction`.
   - Untuk pop-art/kolase: `useCutout: true, stickerOutline: true, duotoneEchoColor: "#2563EB"`.
   - Untuk editorial card: `borderRadius: 24, boxShadow: "0 28px 64px rgba(0,0,0,0.45)"`.
5. **Typography System (`zIndex: 7–8`):** 2–4 layer `text` terikat `textSlotId`, menggunakan variasi `textStyle` (`sticker_outline`, `ransom_tape`, `comic_bubble`, `rubber_stamp`, `underline_scribble`, atau editorial mask reveal `clipInsetBottomPct: 100 -> 0`).
6. **Framing & Polish (`zIndex: 9–10`):** `glass_card` pill/badge metadata, `stamp_badge` (persegi grunge atau postmark bundar dengan `borderRadius: 999`), atau garis bingkai tipis.

## 2. Resep 3 Pola Freeform Original Siap Remix

### Pola A — Editorial Poster Split + SVG Line Draw (60fps Smooth)
- Background: `radial_gradient` `["#1B1F2E", "#07080D"]`, `perspectivePx: 1200`.
- `cameraKeyframes`: `scale: 1.06 -> 1.00 (f=36, [0.16,1,0.3,1]) -> 1.03 (f=end)`.
- Layer 1 (`image`, `photoSlotId`, `xPct: 50, yPct: 38, widthPct: 80, heightPct: 44, borderRadius: 22`): masuk dengan `clipInsetTopPct: 100 -> 0`.
- Layer 2 (`svg_path`, `content: "M 90 610 L 910 610"`): `strokeProgress: 0 -> 1` dari frame 14–42.
- Layer 3 (`text`, `textSlotId`, `Cormorant Garamond 92px`, `xPct: 50, yPct: 70`): `clipInsetBottomPct: 100 -> 0` + `letterSpacingPx: -2 -> 3`.
- Layer 4 (`glass_card`, `textSlotId`, `JetBrains Mono 22px`, `xPct: 50, yPct: 81`): `springSnappy`.

### Pola B — Pop-Art Cutout + Starburst + Mixed Collage Words (15fps Stop-Motion)
- Background: `comic_sunburst` `["#FF542E", "#FFD447"]`, `stopMotionFps: 15`.
- Layer 1 (`starburst`, `zIndex: 2`, `widthPct: 76`, `backgroundColor: "#FFF3B0"`): pop di `xPct: 50, yPct: 48`.
- Layer 2 (`image`, `zIndex: 4`, `photoSlotId`, `useCutout: true, stickerOutline: true, duotoneEchoColor: "#2563EB"`): `scale: 0.35 -> 1.06 -> 1.0` dengan `[0.34, 1.56, 0.64, 1]`.
- Layer 3 (`stamp_badge`, `zIndex: 6`, `content: "LIMITED"`, `color: "#C92A2A"`): slam di `xPct: 74, yPct: 22, rotate: -9`.
- Layer 4–5 (`text`, `textSlotId`, `textStyle: "ransom_tape"` & `"sticker_outline"`, font `Fraunces` / `Bangers`): masuk staggered di `yPct: 74` & `yPct: 82`.

### Pola C — Kinetic Typography Statement + Beat-Reactive Background
- Background: `blueprint_grid` `["#0C1829", "#28508A"]`.
- Layer 1 (`image`, `useMotionTile: true`, `opacity: 0.32`, `blurPx: 4`, `beatReaction.enabled: true`).
- Layer 2–4 (`text`, 3 baris raksasa skala 3:1 dengan `clipInsetBottomPct` reveal & `skewX: -8 -> 0` cepat).

## 3. Aturan Wajib Slot Binding & Safety di `FREEFORM_MOTION_CANVAS`
- **WAJIB Editable:** Setiap layer `image` yang menampilkan foto hero WAJIB memakai `photoSlotId` yang ada di `editableSlots.photos[]`. Setiap layer `text` utama WAJIB memakai `textSlotId` yang ada di `editableSlots.texts[]`.
- **Batas Layer:** Antara **4 sampai 14 layer** (maks schema 20) agar kaya visual namun tetap tajam di 60fps.
- **DON'T:** Jangan lupa memberi `startFrame` & `endFrame` yang berada di dalam `0..scene.durationInFrames`, dan jangan gunakan warna non-hex (`rgba(...)`) pada field `color`/`backgroundColor`/`borderColor` (gunakan 8-digit hex seperti `#101420B8` atau `#FFFFFF3D`!).


## 4. Contoh JSON Scene `FREEFORM_MOTION_CANVAS` Utuh (Pop-Art Cutout + Procedural BG + Stop-Motion)
```json
{
  "id": "freeform_pop_climax",
  "module": "FREEFORM_MOTION_CANVAS",
  "startFrame": 180,
  "durationInFrames": 180,
  "backgroundTheme": "light",
  "camera": { "zoomFrom": 1.0, "zoomTo": 1.0, "shakePreset": "none", "easing": "linear" },
  "transitionOut": { "type": "starburst_explode", "durationFrames": 14 },
  "props": {
    "canvasBackground": { "type": "comic_sunburst", "colors": ["#FF542E", "#FFD447"], "rayCount": 18, "spinDegPerSec": 10 },
    "stopMotionFps": 15,
    "perspectivePx": 1150,
    "cameraKeyframes": [
      { "frame": 0,   "scale": 1.08, "rotate": -2, "easing": [0.16, 1, 0.3, 1] },
      { "frame": 30,  "scale": 1.00, "rotate": 0,  "easing": [0.45, 0, 0.55, 1] },
      { "frame": 180, "scale": 1.04, "rotate": 1.5,"easing": [0.45, 0, 0.55, 1] }
    ],
    "layers": [
      {
        "id": "bg_burst", "type": "starburst", "zIndex": 2, "startFrame": 0, "endFrame": 180,
        "style": { "widthPct": 78, "backgroundColor": "#FFF3B0", "borderColor": "#141210" },
        "keyframes": [
          { "frame": 0, "xPct": 50, "yPct": 48, "scale": 0.2, "opacity": 0 },
          { "frame": 20, "xPct": 50, "yPct": 48, "scale": 1.0, "opacity": 1, "easing": [0.34, 1.56, 0.64, 1] }
        ]
      },
      {
        "id": "hero_cutout", "type": "image", "zIndex": 4, "startFrame": 6, "endFrame": 180,
        "photoSlotId": "photo_1",
        "style": { "widthPct": 56, "heightPct": 44, "useCutout": true, "stickerOutline": true, "duotoneEchoColor": "#2563EB" },
        "keyframes": [
          { "frame": 6,   "xPct": 50, "yPct": 60, "scale": 0.45, "opacity": 0 },
          { "frame": 28,  "xPct": 50, "yPct": 48, "scale": 1.00, "opacity": 1, "easing": [0.34, 1.56, 0.64, 1] },
          { "frame": 180, "xPct": 50, "yPct": 46, "scale": 1.04, "opacity": 1, "easing": [0.45, 0, 0.55, 1] }
        ]
      },
      {
        "id": "hero_stamp", "type": "stamp_badge", "zIndex": 6, "startFrame": 18, "endFrame": 180,
        "content": "LIMITED", "style": { "color": "#C92A2A", "fontFamily": "Special Elite", "fontSize": 56 },
        "keyframes": [
          { "frame": 18, "xPct": 74, "yPct": 22, "rotate": -8, "opacity": 1 }
        ]
      },
      {
        "id": "hero_lyric", "type": "text", "zIndex": 7, "startFrame": 24, "endFrame": 180,
        "textSlotId": "lyric_climax",
        "style": { "widthPct": 82, "fontFamily": "Bangers", "fontSize": 84, "color": "#141210", "backgroundColor": "#FFE14D", "textStyle": "ransom_tape" },
        "keyframes": [
          { "frame": 24, "xPct": 50, "yPct": 76, "scale": 0.78, "opacity": 0 },
          { "frame": 42, "xPct": 50, "yPct": 74, "scale": 1.00, "opacity": 1, "easing": [0.16, 1, 0.3, 1] }
        ]
      }
    ]
  }
}
```
