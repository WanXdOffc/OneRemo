# Skill 09: Kinetic Typography Craft & 58-Font Pairing System (Tier 3 — Design Craft)

> Dimuat dinamis untuk video berbasis lirik, kutipan, kolase teks, iklan tipografi, atau storytelling. Memanfaatkan seluruh 58 `CuratedFont`, 14 `TextAnimationPreset`, dan 11 `TextStylePreset` agar setiap kalimat hidup dan berkarakter.

## 1. Hukum Kontras Skala 3:1 (Keyword Dominance)
Kalimat dengan satu ukuran font seragam terlihat datar. Pecah kalimat menjadi **Kata Penghubung (Connector)** dan **Kata Kunci Emosional (Hero Keyword)**:
- **Rasio Skala:** Hero Keyword berukuran `1.6× – 3.0×` lebih besar atau lebih tebal dari Connector (contoh: `"dan kau"` `44px italic` → `"MILIKKU?"` `104px bold sticker_outline`).
- **Mixed-Style Emphasis dalam 1 Kalimat (Sangat Kuat untuk Kolase & Editorial):**
  - Kombinasikan `textStyle` berbeda pada `TimedWord` di kalimat yang sama!
  - Contoh 1 (Pop-Art Collage): `kau` (`ransom_tape`, kuning) + `milikku?` (`sticker_outline`, merah-putih) + `TOLAK` (`rubber_stamp` dicoret pensil).
  - Contoh 2 (Editorial Luxury): `sebuah` (`solid`, italic tipis) + `kenangan` (`editorial_shadow`, serif raksasa) + `abadi` (`underline_scribble`).
  - Contoh 3 (Cyber / Aggressive): `AND` (`stroke_outline`) + `YOU!` (`neon_bloom`, cyan/putih) + `04 / 08` (`glass_badge`, mono).

## 2. Panduan Font Pairing dari 58 `CuratedFont` (Dilarang Malas Pakai Plus Jakarta Sans Terus!)
Pasangkan 2 keluarga font dengan **kontras bentuk yang jelas** (`theme.fontHeading` + `theme.fontBody`, plus `layer.style.fontFamily` di `FREEFORM_MOTION_CANVAS`):

| Mood / Atmosfer | `fontHeading` (Karakter Utama) | `fontBody` (Kontras Pendukung) |
| :--- | :--- | :--- |
| **Paper-Craft / Pop-Art / Retro Sticker** | `Fraunces`, `Shrikhand`, `Fredoka`, `Titan One`, `Modak` | `Special Elite`, `Lora`, `Space Mono`, `Rubik` |
| **Comic / Stamp / Zine / Rebel** | `Bangers`, `Bungee`, `Black Ops One`, `Permanent Marker` | `Special Elite`, `Space Mono`, `Archivo` |
| **Editorial Luxury / Poetic / Sunlit** | `Cormorant Garamond`, `Instrument Serif`, `Playfair Display`, `Bodoni Moda` | `DM Sans`, `Caveat`, `Newsreader`, `Manrope` |
| **Scrapbook / Polaroid / Diary** | `Playfair Display`, `Libre Baskerville`, `Abril Fatface` | `Caveat`, `Reenie Beanie`, `Shadows Into Light`, `Homemade Apple` |
| **Modern Promo / Wrapped / Brutalist** | `Syne`, `Bricolage Grotesque`, `Unbounded`, `Space Grotesk` | `JetBrains Mono`, `Sora`, `Lexend`, `Inter` |
| **High-Energy JJ / Manga / AMV** | `Anton`, `Bebas Neue`, `Archivo Black`, `Oswald`, `Rubik Mono One` | `JetBrains Mono`, `Orbitron`, `Space Grotesk` |
| **Tech / Coding / HUD / Cyber** | `JetBrains Mono`, `Fira Code`, `Orbitron` | `Space Mono`, `VT323`, `Silkscreen` |

## 3. Memilih `TextAnimationPreset` Sesuai Makna Kata
Jangan memakai `"spring_pop"` di semua kata! Cocokkan animasi dengan emosi:
- **Lembut / Puitis / Mewah:** `fade_tracking_expand`, `blur_reveal`, `slide_mask_up`, `slide_mask_down`.
- **Enerjik / Pop / Playful:** `spring_pop`, `wave_bounce`, `kinetic_stretch`, `word_highlight`, `highlighter_sweep`.
- **Tegas / Menghantam / Agresif:** `tilt_slam`, `char_stagger_3d`, `rgb_glitch_in`.
- **Naratif / Lirik Berjalan / Kode:** `karaoke_fill`, `typewriter`.

## 4. Teknik Mask Reveal & Tracking Expansion di `FREEFORM_MOTION_CANVAS`
```json
{
  "id": "editorial_mask_title",
  "type": "text",
  "zIndex": 6,
  "startFrame": 12,
  "endFrame": 160,
  "textSlotId": "headline_1",
  "style": {
    "widthPct": 84,
    "fontFamily": "Cormorant Garamond",
    "fontSize": 106,
    "fontWeight": 700,
    "color": "#FAF6EE",
    "textAlign": "center",
    "textShadow": "0 10px 32px rgba(0,0,0,0.55)"
  },
  "keyframes": [
    { "frame": 12,  "xPct": 50, "yPct": 55, "opacity": 0, "clipInsetBottomPct": 100, "letterSpacingPx": -2 },
    { "frame": 44,  "xPct": 50, "yPct": 48, "opacity": 1, "clipInsetBottomPct": 0,   "letterSpacingPx": 3, "easing": [0.16, 1, 0.3, 1] },
    { "frame": 160, "xPct": 50, "yPct": 47, "opacity": 1, "clipInsetBottomPct": 0,   "letterSpacingPx": 6, "easing": [0.45, 0, 0.55, 1] }
  ]
}
```

## 5. Aturan DO / DON'T Tipografi Kinetik
- **DO:** Ikatkan kata/lirik kunci ke `editableSlots.texts[]` agar user tetap bisa mengganti setiap lirik di Studio Editor.
- **DO:** Untuk `comic_bubble`, arahkan `bubbleTail` (`"left"` / `"right"` / `"bottom"`) menuju subjek/sumber suara.
- **DON'T:** Jangan memadukan 2 font dekoratif berat sekaligus (misal `Bangers` + `Shrikhand` + `Homemade Apple` dalam 1 scene) — batasi maksimal 2 keluarga font harmonis per video.
- **DON'T:** Jangan memakai `letterSpacingPx > 12` pada font script/handwriting (`Caveat`, `Lobster`, `Pacifico`, `Dancing Script`) karena sambungan antar-huruf akan putus!


## 6. Contoh Mixed-Style Lyric Sentence (Variasi 3 Gaya dalam 1 Scene)
```json
"words": [
  { "text": "bukan", "atFrame": 8,  "endFrame": 120, "animation": "spring_pop", "textStyle": "ransom_tape", "fillColor": "#FFE14D", "strokeColor": "#141210", "tiltDeg": -3 },
  { "text": "SEKADAR", "atFrame": 24, "endFrame": 120, "highlight": true, "animation": "tilt_slam", "textStyle": "sticker_outline", "fillColor": "#FF4D2D", "strokeColor": "#FFFFFF", "tiltDeg": 2 },
  { "text": "CERITA", "atFrame": 44, "endFrame": 120, "animation": "spring_pop", "textStyle": "underline_scribble", "strokeColor": "#2563EB", "tiltDeg": -1 }
]
```
- **Ritme Pembacaan:** Rata-rata penonton membaca `3–4 kata per detik` di layar HP. Pastikan setiap `TimedWord` tampil minimal `30–45 frame` (`0.5–0.75 detik`) sebelum hilang agar kata benar-benar tertangkap!
