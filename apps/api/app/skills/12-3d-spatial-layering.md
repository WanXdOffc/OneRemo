# Skill 12: 3D Spatial Layering & Depth Architecture (Tier 3 — Design Craft)

> Dimuat dinamis ketika video membutuhkan panggung 3D perspektif, kartu melayang berlapis, rotasi ruang X/Y/Z, panggung makro kode 3D, atau karosel kedalaman optik.

## 1. Memilih `perspectivePx` untuk Karakter Lensa 3D
Di `FREEFORM_MOTION_CANVAS` (`props.perspectivePx`, rentang `200..4000`):
- **Wide / Dramatic 3D (`650 – 950px`):** Distorsi perspektif kuat — ideal untuk gaya makro VS Code, cyber 3D grid, atau kartu yang seolah menusuk keluar layar.
- **Balanced Studio 3D (`1100 – 1400px` — Rekomendasi Umum):** Elegan, proporsional, tidak mendistorsi wajah/teks secara aneh. Ideal untuk kartu kaca, kolase 3D, showcase HP/produk, dan karosel.
- **Telephoto Flat-ish 3D (`1800 – 2400px`):** Perspektif sangat halus seperti lensa 85mm untuk pergeseran kartu editorial mewah.

## 2. Arsitektur 4 Bidang Kedalaman (Z-Stack Discipline)
Susun `layers[]` berdasarkan `zIndex` terstruktur agar paralaks 3D terlihat nyata:
1. **Plane 0 — Infinite Backdrop (`zIndex: 1`, `scale: 1.15`, `blurPx: 4..10`):** Latar tekstur/orb/foto buram yang bergerak sangat pelan.
2. **Plane 1 — Mid-Back Graphics (`zIndex: 2–3`, `opacity: 0.5–0.85`):** `starburst`, `svg_path` orbit, atau kartu sekunder di sisi kiri-kanan dengan `rotateY: ±16deg`, `scale: 0.82`, `blurPx: 2..3`.
3. **Plane 2 — Hero Focal Plane (`zIndex: 5–6`, `blurPx: 0`):** Kartu utama / subjek `StickerCutout` / teks hero tajam di pusat perhatian (`rotateY: -5 -> +5deg` mengikuti `cameraKeyframes`).
4. **Plane 3 — Foreground Parallax Framing (`zIndex: 8–10`):** Elemen aksen kecil di sudut (`stamp_badge`, potongan kertas, atau `glass_card` mini) dengan `scale: 1.05`, bergerak `1.4×` lebih cepat daripada hero saat kamera mengorbit.

## 3. Contoh Pola 3D Layered Card Showcase di `FREEFORM_MOTION_CANVAS`
```json
"perspectivePx": 1150,
"cameraKeyframes": [
  { "frame": 0,   "scale": 1.08, "rotateX": 8,  "rotateY": -12, "easing": [0.16, 1, 0.3, 1] },
  { "frame": 40,  "scale": 1.00, "rotateX": 2,  "rotateY": -3,  "easing": [0.45, 0, 0.55, 1] },
  { "frame": 160, "scale": 1.03, "rotateX": -2, "rotateY": 5,   "easing": [0.45, 0, 0.55, 1] }
],
"layers": [
  {
    "id": "card_left_depth", "type": "image", "zIndex": 2, "startFrame": 8, "endFrame": 160,
    "photoSlotId": "photo_2",
    "style": { "widthPct": 44, "heightPct": 34, "borderRadius": 22, "boxShadow": "0 20px 50px rgba(0,0,0,0.45)" },
    "keyframes": [
      { "frame": 8,   "xPct": 12, "yPct": 54, "scale": 0.72, "rotateY": 24, "opacity": 0, "blurPx": 6 },
      { "frame": 42,  "xPct": 22, "yPct": 52, "scale": 0.84, "rotateY": 16, "opacity": 0.75, "blurPx": 2.5, "easing": [0.16, 1, 0.3, 1] },
      { "frame": 160, "xPct": 20, "yPct": 50, "scale": 0.86, "rotateY": 12, "opacity": 0.75, "blurPx": 2.5, "easing": [0.45, 0, 0.55, 1] }
    ]
  },
  {
    "id": "card_hero_center", "type": "image", "zIndex": 5, "startFrame": 0, "endFrame": 160,
    "photoSlotId": "photo_1",
    "style": { "widthPct": 62, "heightPct": 46, "borderRadius": 26, "borderColor": "#FFFFFF38", "borderWidth": 2, "boxShadow": "0 30px 80px rgba(0,0,0,0.62)" },
    "keyframes": [
      { "frame": 0,   "xPct": 50, "yPct": 62, "scale": 0.82, "rotateX": 14, "opacity": 0 },
      { "frame": 34,  "xPct": 50, "yPct": 48, "scale": 1.00, "rotateX": 0,  "opacity": 1, "easing": [0.16, 1, 0.3, 1] },
      { "frame": 160, "xPct": 50, "yPct": 46, "scale": 1.03, "rotateX": -2, "opacity": 1, "easing": [0.45, 0, 0.55, 1] }
    ]
  }
]
```

## 4. Sinergi dengan Modul 3D Preset
Selain `FREEFORM_MOTION_CANVAS`, gunakan modul 3D spesialis bila sesuai:
- `THREE_D_CARD_CAROUSEL` (`curved_arc`, `stacked_deck`, `tilted_fan`) untuk pamer 3–6 foto bergantian.
- `KINETIC_3D_GRID_STAGE` untuk lantai grid perspektif 3D + 3x3 tiles + HUD.
- `CODE_EDITOR_WINDOW` (`cameraMode: "macro_follow"`) untuk kamera makro 3D mengikuti kursor mengetik.
- `SPOTIFY_WRAPPED_CARD` & `GLASS_ALBUM_SHOWCASE` untuk kartu miring 3D dengan specular sheen.

## 5. Aturan DO / DON'T 3D Spatial Layering
- **DO:** Gunakan `boxShadow` dalam (`0 28px 70px rgba(0,0,0,0.5)`) pada kartu mengambang agar pemisahan antar-bidang Z langsung terbaca.
- **DO:** Terapkan *depth-of-field blur* ringan (`blurPx: 2..5`) pada kartu samping/belakang agar kartu hero (`blurPx: 0`) menonjol tajam.
- **DON'T:** Jangan memutar layer teks penting dengan `rotateY > 28deg` atau `rotateX > 25deg` saat sedang dibaca — huruf menjadi gepeng dan sulit dibaca di layar HP.
- **DON'T:** Jangan memasang `cameraKeyframes.z` terlalu besar (`> 250`) yang dapat membuat layer meledak melewati bidang kamera (`perspectivePx`).


## 6. Tabel Sudut 3D Aman untuk Keterbacaan vs Efek Dramatis
| Jenis Layer | `rotateX` Aman | `rotateY` Aman | `blurPx` Depth-of-Field | Catatan Teknis |
| :--- | :--- | :--- | :--- | :--- |
| **Hero Headline / Lirik** | `-6° .. +6°` | `-10° .. +10°` | `0px` (wajib tajam) | Jangan melebihi `12°` saat dibaca |
| **Hero Photo / Glass Card** | `-12° .. +12°` | `-16° .. +16°` | `0px` | Tambah `boxShadow` dalam untuk elevasi |
| **Secondary Flanking Cards** | `-14° .. +14°` | `-24° .. +24°` | `2px – 4px` | Beri `opacity: 0.7..0.85` agar tidak bersaing |
| **Background Floor / Grid / Scraps** | `±25° .. ±76°` | `±15° .. ±35°` | `1.5px – 5px` | Memberi rasa ruang luas tak terbatas |
| **Flip Transition Moment (<= 16f)** | `±85°` | `±85°` | `6px – 12px` | Hanya sesaat selama rotasi puncak |

- Padukan selalu rotasi kamera (`cameraKeyframes.rotateY`) dengan sedikit pergeseran lateral (`cameraKeyframes.x`) berlawanan arah untuk meniru gerakan *dolly-arc* fisik di studio nyata.
