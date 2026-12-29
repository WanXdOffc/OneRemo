# Skill 04: Camera Cinematography & Parallax Framing (Tier 2 — Motion & Space)

> Dimuat dinamis ketika video mengandalkan bahasa kamera sinematik, pergerakan ruang 3D, perubahan fokus optik, atau paralaks kedalaman antar lapisan.

## 1. Bahasa Gerakan Kamera & Makna Emosionalnya
Setiap gerak kamera WAJIB melayani cerita atau ritme musik — bukan sekadar goyang acak:
- **Slow Dolly-In (`zoomFrom: 1.00 -> zoomTo: 1.08`, `easing: "easeOut"`):** Membangun keintiman, fokus emosional, atau ketegangan sebelum klimaks/drop.
- **Pull-Back Reveal (`zoomFrom: 1.18 -> zoomTo: 1.00`, `easing: "expoOut"`):** Membuka konteks ruangan/kolase secara dramatis dari detail kecil ke gambaran utuh.
- **Lateral Pan / Tracking Glide (`panX: -45 -> +45` atau `cameraKeyframes.x`):** Memindahkan perhatian dari subjek A ke subjek B di atas kanvas luas tanpa memotong emosi.
- **Dutch Tilt (`rotateDeg: -5..+6` atau `cameraKeyframes.rotate`):** Menciptakan energi rebel, dinamis, komik, atau ketegangan anak muda (sangat efektif untuk pop-art, AMV, promo streetwear).
- **3D Orbital Drift (`cameraKeyframes` dengan `rotateY: -7 -> +7`, `rotateX: 4 -> -3`, `perspectivePx: 1100`):** Memberi dimensi iklan produk kelas Apple/Linear pada kartu kaca, HP, atau kolase berlapis.

## 2. Rack-Focus Optik (Depth-of-Field via `blurPx`)
Pada `FREEFORM_MOTION_CANVAS`, tiru lensa bukaan besar (f/1.4) untuk memandu mata penonton dari satu layer ke layer lain:
- **Defocus-to-Sharp Entrance:** Layer masuk dari `blurPx: 14, scale: 1.08, opacity: 0` → mendarat di `blurPx: 0, scale: 1.0, opacity: 1` selama 18–24 frame dengan `easing: [0.16, 1, 0.3, 1]`.
- **Background Rack-Focus saat Teks Muncul:** Saat headline muncul di `frame: 30`, buramkan layer foto belakang dari `blurPx: 0 (f=24) -> blurPx: 8, brightness: 0.72 (f=42)` sehingga teks langsung mendominasi tanpa kontras kotor.

## 3. Multi-Depth Parallax (Foreground / Midground / Background)
Ilusi kedalaman paling meyakinkan muncul saat 3 lapisan bergerak dengan **rasio kecepatan berbeda** saat kamera bergeser:
- **Background (`zIndex: 1–2`):** Kecepatan `0.4×` — bergerak paling lambat (misal `xPct: 50 -> 48`, `scale: 1.06 -> 1.09`), sedikit blur (`blurPx: 2–4`) bila ramai.
- **Midground / Hero (`zIndex: 4–6`):** Kecepatan `1.0×` — tajam (`blurPx: 0`), berada di titik fokus utama (`xPct: 50 -> 50`, `yPct: 52 -> 49`).
- **Foreground Accent (`zIndex: 8–10`):** Kecepatan `1.6×` — bergerak lebih lebar melewati pinggir layar (misal elemen stiker/badge/partikel/orb melintas dari `xPct: 86 -> 78`, `blurPx: 1–3`) untuk menciptakan sensasi lensa berjalan di dunia nyata.

```json
"cameraKeyframes": [
  { "frame": 0,   "scale": 1.12, "y": 40,  "rotateY": -6, "easing": [0.16, 1, 0.3, 1] },
  { "frame": 42,  "scale": 1.00, "y": 0,   "rotateY": 0,  "easing": [0.45, 0, 0.55, 1] },
  { "frame": 180, "scale": 1.05, "y": -18, "rotateY": 5,  "easing": [0.45, 0, 0.55, 1] }
]
```

## 4. Memilih `camera.shakePreset` yang Tepat pada Scene Preset
- `none`: Saat scene sudah punya fisika gerak sendiri (`JJ_MULTICAM_VELOCITY`, `PHOTO_VELOCITY_CUT`, `NOTEBOOK_STAMP_COLLAGE`, `FREEFORM_MOTION_CANVAS` dengan `cameraKeyframes`) agar tidak bentrok ganda.
- `dreamy_float`: Gerakan napas super halus untuk scrapbook, sunlit typography, polaroid, greeting, music outro.
- `subtle_handheld`: Rasa kamera genggam dokumenter untuk film 35mm, VHS, vinyl, editorial.
- `orbit_tilt`: Ayunan perspektif elegan untuk Spotify Wrapped, glass album, showcase produk.
- `impact_micro` / `beat_punch`: Hentakan singkat sinkron beat untuk kinetic lyrics dan manga.

## 5. Aturan DO / DON'T Sinematografi
- **DO:** Jaga nilai `zoomFrom` / `zoomTo` kamera editorial di rentang realistis `0.96..1.14`; gunakan `> 1.25` hanya untuk aksi *lens zoom-in* atau *whip punch*.
- **DO:** Jika `zoom < 1.0` atau `panX`/`rotateDeg` cukup besar pada layer foto penuh, WAJIB set `useMotionTile: true` agar pinggiran kanvas tidak pernah menampilkan tepi hitam.
- **DON'T:** Jangan menumpuk `shakePreset` agresif (`heavy_bass` / `alight_bounce`) pada scene yang sudah memiliki keyframe kamera cepat di `FREEFORM_MOTION_CANVAS` — hasilnya akan memusingkan.
- **DON'T:** Jangan memutar kamera `rotateY` atau `rotateX` lebih dari `±22deg` kecuali efek flip transisi singkat, agar keterbacaan teks tetap tajam.


## 6. Pola Kamera Sinematik Spesifik di `FREEFORM_MOTION_CANVAS`

### Pola A — Dramatic Pull-Back + Rack-Focus Reveal (Intro Editorial / Promo)
Kamera mulai sangat dekat & sedikit miring, lalu mundur membuka seluruh tata letak saat fokus optik menajam:
```json
"cameraKeyframes": [
  { "frame": 0,   "x": 35,  "y": -25, "scale": 1.24, "rotate": -3.5, "rotateX": 6,  "easing": [0.16, 1, 0.3, 1] },
  { "frame": 48,  "x": 0,   "y": 0,   "scale": 1.00, "rotate": 0,    "rotateX": 0,  "easing": [0.45, 0, 0.55, 1] },
  { "frame": 180, "x": -14, "y": -10, "scale": 1.04, "rotate": 1.2,  "rotateX": -2, "easing": [0.45, 0, 0.55, 1] }
]
```

### Pola B — Two-Stop Board Pan (Menggeser Fokus dari Subjek Kiri ke Teks Kanan)
Sangat efektif di rasio `16:9`, `1:1`, maupun `9:16` (pan vertikal `y: +140 -> -120`):
```json
"cameraKeyframes": [
  { "frame": 0,   "x": 120,  "y": 0, "scale": 1.10 },
  { "frame": 60,  "x": 100,  "y": 0, "scale": 1.12, "easing": [0.45, 0, 0.55, 1] },
  { "frame": 88,  "x": -110, "y": 0, "scale": 1.06, "easing": [0.85, 0, 0.15, 1] },
  { "frame": 160, "x": -125, "y": 0, "scale": 1.02, "easing": [0.45, 0, 0.55, 1] }
]
```

## 7. Penyelarasan Kamera Antar-Scene (Momentum Continuity)
- Jika Scene 1 berakhir dengan `zoomFrom: 1.0 -> zoomTo: 1.15` (mendorong maju), mulai Scene 2 dari `zoomFrom: 0.92 -> zoomTo: 1.02` atau lanjutkan `1.00 -> 1.08` agar momentum kamera terasa mengalir satu arah.
- Jika Scene 1 memiliki `panX: -40` (geser kiri), padukan dengan `transitionOut: { type: "camera_pan_slide", durationFrames: 14 }` atau `"whip_pan_left"` agar gerakan kamera menyatu langsung dengan transisinya.
- Pada scene teks panjang atau kode (`CODE_EDITOR_WINDOW`, `NOTES_STORY_TYPING`, `SYNCED_LYRICS_VIEW`), batasi kecepatan pan kamera agar mata tidak kelelahan mengejar huruf.
