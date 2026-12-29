# Skill 11: Tactile Materials, Stop-Motion Boil & Post-FX Precision (Tier 3 — Design Craft)

> Dimuat dinamis ketika video mengandalkan materialitas fisik (kertas, film 35mm, stiker cutout, halftone komik, glassmorphism, VHS/CRT, atau stop-motion feel). Kunci profesionalisme: **takar efek dengan presisi — terasa organik, TIDAK pernah kotor atau berlebihan**.

## 1. Kalibrasi `globalFx` Sliders (Rentang Aman Profesional)
Nilai `0.8–1.0` hampir selalu terlalu ekstrem untuk video komersial! Gunakan takaran studio ini:

| Parameter `globalFx` | Sentuhan Halus (Editorial) | Sedang (Karakter Kuat) | Kapan Dipakai |
| :--- | :--- | :--- | :--- |
| `filmGrain` | `0.12 – 0.22` | `0.25 – 0.38` | Film 35mm, editorial, polaroid, retro VHS |
| `vignette` | `0.15 – 0.28` | `0.32 – 0.48` | Mengunci fokus ke tengah (code macro, cyber, analog) |
| `paperTexture` | `0.18 – 0.28` | `0.30 – 0.45` | Scrapbook, koran/zine, notebook, paper-craft |
| `paperFoldCrease` | `0.20 – 0.35` | `0.40 – 0.55` | Bekas lipatan surat/poster kertas melintang |
| `halftoneDots` / `halftoneOverlay` | `0.12 – 0.24` | `0.28 – 0.45` | Komik, manga, pop-art sunburst, zine retro |
| `scanlines` | `0.08 – 0.16` | `0.18 – 0.30` | VS Code macro, VHS camcorder, cyber 3D grid |
| `chromaticEdge` | `0.10 – 0.20` | `0.24 – 0.36` | High-energy JJ, cyber, AMV |
| `chromaticBeatBoost` | `0.25 – 0.45` | `0.50 – 0.70` | Split RGB yang HANYA menyala di puncak beat |

## 2. Hukum `stopMotionFps` (`60` vs `24` vs `15` vs `12`)
- **`60` (Default — Ultra Smooth):** Wajib untuk UI produk (Apple/iOS), JJ velocity modern, 3D orbit, VS Code macro, dan motion editorial licin.
- **`24` (Cinema Cadence):** Memberi nuansa film bioskop pada `FILM_STRIP_ROLL` atau storytelling analog.
- **`15` (Paper-Craft / Collage Stop-Motion — Sweet Spot!):** Setiap 4 frame sekali meng-step gerak & SVG line boil (`feTurbulence + feDisplacementMap`). Sangat otentik untuk kolase kertas, stiker cutout, stempel, puzzle, dan pop-art!
- **`12` (Aggressive Hand-Cut Zine):** Hanya untuk potongan kolase pendek yang sengaja terasa sangat patah-patah seperti guntingan majalah manual.
- **TIP HIBRIDA:** Kamu bisa menjaga `globalFx.stopMotionFps: 60` di root (agar transisi & babak lain tetap licin 60fps), lalu mengaktifkan `stopMotionFps: 15` HANYA pada babak `NOTEBOOK_STAMP_COLLAGE`, `PUZZLE_DUO_STAGE`, atau `FREEFORM_MOTION_CANVAS` tertentu!

## 3. Teknik Die-Cut Cutout + Duotone Silhouette Echo
Saat `VisionObservation.usesSubjectCutouts == true` (subjek telah dipotong menjadi PNG transparan oleh `rembg`):
- Pada modul Pack C (`NOTEBOOK_STAMP_COLLAGE`, `POPART_SPEECH_STARBURST`, `AIRMAIL_AIRPLANE_REVEAL`, `DUOTONE_VINYL_CUTOUT`, `POSTAGE_STAMP_LETTER_FINALE`), `StickerCutout` otomatis memeluk kontur subjek dengan border putih tebal.
- Pada `FREEFORM_MOTION_CANVAS`: aktifkan `style: { useCutout: true, stickerOutline: true, duotoneEchoColor: "#2563EB" }` pada layer `image` untuk menciptakan efek stiker die-cut dengan siluet bayangan warna solid yang bergerak parallax!

## 4. Bingkai `borderFrameStyle` & `ProceduralBackground`
- **`globalFx.borderFrameStyle`:**
  - `"airmail_stripes"`: Garis merah-putih-biru pinggir surat (cocok untuk kolase surat/travel).
  - `"film_sprocket"`: Lubang pita film 35mm di kiri-kanan (cocok untuk nostalgia/film strip).
  - `"polaroid_mat"` / `"stamp_scallop"`: Bingkai pameran foto/perangko.
  - `"crt_bezel"`: Bingkai monitor tabung (cocok untuk retro VHS/coding).
  - `"none"`: Pilih ini bila modul scene sudah memiliki bingkai internal kuat (hindari bingkai ganda!).
- **`ProceduralBackground` (di `FREEFORM_MOTION_CANVAS` `canvasBackground.type`):**
  - `notebook_lined` (kertas buku bergaris + lubang binder), `blueprint_grid` (kertas milimeter biru/hijau/krem), `comic_sunburst` (sinar radial berputar + halftone), `halftone_radial` (titik pop pastel), `crumpled_kraft` (kertas kusut vintage).

## 5. Aturan DO / DON'T Material & FX
- **DO:** Gabungkan maksimal 2–3 FX yang berasal dari **satu dunia fisik yang sama** (misal dunia kertas: `paperTexture: 0.25` + `paperFoldCrease: 0.3` + `stopMotionFps: 15`; dunia 35mm: `filmGrain: 0.3` + `vignette: 0.3` + `lightLeak: "vintage_burn"`).
- **DON'T:** Jangan menyalakan semua slider FX bersamaan (`filmGrain` + `scanlines` + `halftoneOverlay` + `paperTexture` + `confetti` sekaligus) — visual akan kotor seperti filter murahan.
- **DON'T:** Jangan memasang `borderFrameStyle: "airmail_stripes"` di root jika sudah ada babak `POSTAGE_STAMP_LETTER_FINALE` yang juga menggambar bingkai airmail sendiri (menumpuk ganda).


## 6. Paket Resep `globalFx` Berdasarkan Dunia Material (Anti-Overcooking)

### Dunia A — Paper-Craft & Pop-Art Collage
```json
"globalFx": {
  "stopMotionFps": 15,
  "paperTexture": 0.24,
  "paperFoldCrease": 0.28,
  "halftoneOverlay": 0.22,
  "vignette": 0.14,
  "filmGrain": 0.08,
  "borderFrameStyle": "none"
}
```

### Dunia B — Analog 35mm Film / Polaroid Nostalgia
```json
"globalFx": {
  "stopMotionFps": 24,
  "filmGrain": 0.30,
  "vignette": 0.28,
  "lightLeak": "vintage_burn",
  "particles": "floating_dust",
  "borderFrameStyle": "film_sprocket"
}
```

### Dunia C — Modern Glass / Apple / Linear Dark
```json
"globalFx": {
  "stopMotionFps": 60,
  "vignette": 0.24,
  "filmGrain": 0.06,
  "lightLeak": "cool_cyan",
  "particles": "none",
  "borderFrameStyle": "none"
}
```
- Selalu pilih **1 dunia material konsisten** untuk root `globalFx`, lalu variasikan tekstur per babak melalui `ProceduralBackground` (`notebook_lined` → `blueprint_grid` → `comic_sunburst` → `halftone_radial`) agar ada kontras tanpa kehilangan kohesi.
