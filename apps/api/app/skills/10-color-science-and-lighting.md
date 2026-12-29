# Skill 10: Color Science, Contrast Legibility & Lighting Design (Tier 3 — Design Craft)

> Dimuat dinamis untuk memastikan palet warna harmonis, keterbacaan teks 100% tajam di atas foto/latar kompleks, dan pencahayaan (`colorGrade`, `lightLeak`, `goboShadow`, `bloom`) tampak berkelas studio.

## 1. Hukum Proporsi Warna 60–30–10
Setiap palet video WAJIB memiliki peran warna yang disiplin — jangan mencampur 6 warna neon tanpa dominasi:
- **60% Dominant Surface (`darkBackground` / `lightBackground` / `canvasBackground`):** Penentu atmosfer utama.
  - Contoh editorial gelap: `#07080C` (deep obsidian), `#0E172A` (midnight navy), `#1C1219` (plum velvet).
  - Contoh paper/krem hangat: `#F7F1E3` (notebook cream), `#EFE6D5` (linen warm), `#FFF3CC` (sunlit butter).
- **30% Secondary Structure (`secondaryAccent`, permukaan kartu, ray sunburst, bingkai):** Mendukung kedalaman dan kontras lapisan.
- **10% Hero Accent (`accentColor`, stempel, highlight tape, kata kunci):** Titik perhatian paling kuat (misal `#FF4D2D` vermilion, `#E6FF2A` acid lime, `#FFD447` pop yellow, `#C92A2A` stamp crimson, `#2563EB` cobalt blue).

## 2. Hukum Mutlak Keterbacaan Teks di Atas Foto (Anti-Teks Tenggelam)
Setiap kali teks diletakkan di atas foto (`image` layer) atau latar berwarna ramai (`comic_sunburst`), **WAJIB** terapkan minimal 1 pelindung kontras (rasio kontras efektif `>= 4.5:1`):
1. **Dark Scrim Gradient Layer (`FREEFORM_MOTION_CANVAS`):** Tambahkan layer `shape` (`zIndex` tepat di bawah teks, di atas foto) dengan `backgroundColor: "#07080AB3"` atau kurangi `brightness: 0.62` pada layer foto saat teks masuk.
2. **Die-Cut / Tape / Bubble Surface:** Gunakan `textStyle: "sticker_outline"` (outline putih pekat + hard dark shadow), `"ransom_tape"` (latar solid kontras), `"paper_pill"`, `"comic_bubble"`, atau `"glass_badge"`.
3. **Layered Optical Shadow / Bloom:**
   - Pada latar gelap: `textShadow: "0 0 18px rgba(255,255,255,0.65), 0 8px 28px rgba(0,0,0,0.75)"` atau `textStyle: "neon_bloom"`.
   - Pada latar terang: teks gelap `#141210` / `#1C1917` (hindari teks putih polos di atas krem/kuning tanpa outline gelap!).

## 3. Memilih `colorGrade` & Pencahayaan Sesuai Mood

| Mood Video | `colorGrade` | `globalFx.lightLeak` | `globalFx.goboShadow` |
| :--- | :--- | :--- | :--- |
| **Nostalgia 35mm / Travel / Film** | `"warm_kodak"` | `"vintage_burn"` atau `"warm_amber"` | `"none"` |
| **Poetic / Scrapbook / Morning Sun** | `"pastel_dream"` atau `"sunset_golden"` | `"warm_amber"` atau `"rose_glow"` | `"window_blinds"` atau `"leaf_dapple"` |
| **Apple / Linear / Dark Showcase** | `"cool_cinema"` atau `"moody_teal"` | `"none"` atau `"cool_cyan"` | `"none"` |
| **Cyber / AMV / Aggressive 3D** | `"cyber_neon"` | `"prism_rainbow"` atau `"cool_cyan"` | `"none"` |
| **Editorial Zine / Monochrome** | `"bw_editorial"` atau `"muted_film"` | `"none"` | `"window_blinds"` |
| **Pop-Art / Paper-Craft Cerah** | `"none"` atau `"warm_kodak"` (jaga saturasi pop!) | `"none"` | `"none"` |

## 4. Menggunakan `gradient_orb` & Specular Lighting di `FREEFORM_MOTION_CANVAS`
Untuk memberi "cahaya panggung studio" di latar gelap tanpa membebani GPU:
- Pasang 1–2 layer `gradient_orb` (`zIndex: 1`, `widthPct: 65..95`, `heightPct: 45..70`, `blendMode: "screen"`, `opacity: 0.25..0.48`) yang bergeser lambat melintasi belakang hero (`xPct: 24 -> 72` sepanjang scene).
- Pasang `blurPx: 45..75` pada `gradient_orb` agar pendaran cahaya benar-benar lembut seperti lampu studio asli, bukan lingkaran keras.

## 5. Aturan DO / DON'T Warna & Pencahayaan
- **DO:** Ekstrak warna dominan asli dari `VisionObservation.colorPalette` bila ada video referensi, lalu normalkan menjadi hex `#RRGGBB` bersih agar kohesif di seluruh scene.
- **DO:** Pastikan `primaryTextLight` selalu sangat terang (`#FFFFFF` / `#F8F7F4`) dan `primaryTextDark` selalu sangat gelap (`#121318` / `#1B1815`) untuk menjamin kontras otomatis di semua modul.
- **DON'T:** Jangan menyalakan `colorGrade: "bw_editorial"` pada video pop-art penuh warna atau `lightLeak` berlebihan bersamaan dengan `goboShadow` dan `particles` berat sekaligus.
- **DON'T:** Jangan menaruh teks kuning neon (`#E6FF2A`) di atas latar putih/krem — gunakan kuning/lime hanya di atas latar gelap `#07080A`–`#181A22` atau beri outline hitam pekat.


## 6. Katalog 5 Palet Warna Studio Teruji (Siap Pakai di `theme`)
| Archetype | `darkBackground` | `lightBackground` | `accentColor` | `secondaryAccent` | `primaryTextLight` / `Dark` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Brutalist Acid Tech** | `#07080A` | `#F4F5F7` | `#E6FF2A` | `#38BDF8` | `#F8FAFC` / `#0D0E12` |
| **Paper-Craft Pop-Art** | `#144272` | `#F8F2E4` | `#FF4D2D` | `#FFD447` | `#FFFFFF` / `#141210` |
| **Warm Sunlit Editorial** | `#1E1713` | `#F5EFE6` | `#C86D51` | `#D9A760` | `#FAF6F0` / `#231B16` |
| **Deep Plum Velvet Music** | `#190B16` | `#FAF4F7` | `#F06292` | `#7B2FF7` | `#FFFFFF` / `#1E1019` |
| **Cyber Crimson AMV** | `#09050A` | `#F3EFE6` | `#FF2438` | `#5CE1FF` | `#FFFFFF` / `#111216` |

## 7. Contoh Scrim & Studio Orb Lighting di `FREEFORM_MOTION_CANVAS`
```json
{
  "id": "studio_scrim", "type": "shape", "zIndex": 3, "startFrame": 0, "endFrame": 180,
  "style": { "widthPct": 100, "heightPct": 100, "backgroundColor": "#07080C8C" },
  "keyframes": [
    { "frame": 0,  "xPct": 50, "yPct": 50, "opacity": 0.2 },
    { "frame": 24, "xPct": 50, "yPct": 50, "opacity": 0.85, "easing": [0.16, 1, 0.3, 1] }
  ]
},
{
  "id": "warm_orb_glow", "type": "gradient_orb", "zIndex": 2, "startFrame": 0, "endFrame": 180,
  "style": { "widthPct": 75, "heightPct": 50, "color": "#FF4D2D", "blendMode": "screen" },
  "keyframes": [
    { "frame": 0,   "xPct": 25, "yPct": 28, "opacity": 0.32, "blurPx": 55 },
    { "frame": 180, "xPct": 76, "yPct": 68, "opacity": 0.42, "blurPx": 65, "easing": [0.45, 0, 0.55, 1] }
  ]
}
```
