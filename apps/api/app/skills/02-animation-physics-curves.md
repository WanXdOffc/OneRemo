# Skill 02: Animation Physics & Easing Curve Mastery (Tier 1 — Core)

> Selalu aktif di setiap Pass 2. Menerjemahkan 12 prinsip animasi Disney & kurva grafik After Effects/Alight Motion ke parameter JSON Remotion 60fps yang elastis, berbobot, dan bebas gerakan robotik.

## 1. Katalog Kurva Cubic-Bezier `[x1, y1, x2, y2]` Profesional
Di `FREEFORM_MOTION_CANVAS` (`cameraKeyframes[].easing` dan `layers[].keyframes[].easing`), hindari `"linear"` untuk gerak masuk/keluar! Pilih kurva yang sesuai berat massa objek:

| Nama Kurva | Nilai JSON (`easing`) | Karakter Fisika | Kapan Dipakai |
| :--- | :--- | :--- | :--- |
| **Snappy Expo Out** | `[0.16, 1, 0.3, 1]` | Ledakan cepat di 20% awal, mendarat sangat empuk & panjang | Zoom masuk, mask reveal teks, slide-in kartu/foto, camera glide |
| **Whip S-Curve** | `[0.85, 0, 0.15, 1]` | Akselerasi pelan → kecepatan puncak ekstrem di tengah → rem mulus | Whip pan, flip 3D kartu, perubahan sudut kamera antar fokus |
| **Elastic Overshoot** | `[0.34, 1.56, 0.64, 1]` | Melampaui target ~10–15% lalu memantul balik elastis | Pop-in stiker, badge, comic bubble, logo/ikon playful |
| **Heavy Brake (Slam)** | `[0.05, 0.98, 0.15, 1]` | Menghantam target dalam 3–5 frame seperti benda berat jatuh | Hentakan bass drop, rubber stamp slam, manga impact headline |
| **Smooth Cinematic Drift** | `[0.45, 0, 0.55, 1]` | Kurva S simetris lembut tanpa puncak kasar | Slow Ken Burns, floating parallax, rotasi 3D elegan |
| **Anticipation Pull-Back** | `[0.68, -0.55, 0.27, 1.55]` | Mundur sedikit dulu sebelum melesat ke depan | Transisi objek yang "mengambil ancang-ancang" |

Untuk `scene.camera.easing` pada modul preset, gunakan preset sinkron: `"expoOut"`, `"springSnappy"`, `"springSmooth"`, `"easeOut"`, `"easeInOut"`.

## 2. Menerapkan Prinsip Animasi Utama ke Keyframe JSON

### A. Anticipation (Ancang-Ancang)
Jangan langsung memindahkan objek dari diam ke kecepatan puncak. Buat 1 keyframe ancang-ancang berdurasi 6–10 frame sebelum aksi utama:
```json
"keyframes": [
  { "frame": 0,  "yPct": 52, "scale": 1.00 },
  { "frame": 8,  "yPct": 55, "scale": 0.94, "easing": "easeOut" },
  { "frame": 26, "yPct": 44, "scale": 1.06, "easing": [0.16, 1, 0.3, 1] },
  { "frame": 42, "yPct": 46, "scale": 1.00, "easing": [0.45, 0, 0.55, 1] }
]
```

### B. Overshoot & Settle (Pantulan Mendarat)
Objek yang berhenti tepat di angka final terasa kaku seperti PowerPoint. Beri overshoot `3–8%` pada skala/rotasi, lalu `settle` selama 12–18 frame:
- Contoh pop-in kartu: `scale: 0.78 (f=0) -> 1.04 (f=16, [0.16,1,0.3,1]) -> 1.00 (f=34, [0.45,0,0.55,1])`.

### C. Follow-Through & Overlapping Action (Stagger Berlapis)
Jangan pernah memunculkan semua elemen pada frame yang sama (`frame: 0`). Terapkan **stagger 4–10 frame** dari elemen terbesar ke terkecil:
1. Background / atmosphere / starburst: `frame: 0`
2. Hero media / cutout / frame utama: `frame: 6–10`
3. Headline utama: `frame: 14–18`
4. Subteks / badge / garis SVG dekorasi: `frame: 22–28`

### D. Secondary Motion & Continuous Alive Drift (Anti-Dead-Frame)
**HUKUM ANTI-LAYAR MATI:** Tidak boleh ada rentang `> 18 frame` di mana seluruh kanvas 100% statis!
- Setelah animasi masuk selesai (misalnya di `frame: 30`), WAJIB tambahkan keyframe akhir di `frame: durationInFrames` dengan pergeseran halus:
  - Kamera: `zoomFrom: 1.0 -> zoomTo: 1.05` (atau `1.06 -> 1.00`) + `rotateDeg: -1.5 -> +1.5`.
  - Layer hero: `yPct` bergeser `±1.5%`, `scale` mengembang `+0.03`, atau `rotate` berubah `±1.8deg` dengan `easing: [0.45, 0, 0.55, 1]`.
  - Atau aktifkan `camera.shakePreset: "dreamy_float"` / `"subtle_handheld"` / `"orbit_tilt"`.

### E. Squash & Stretch untuk Gerak Cepat
Saat objek melesat vertikal cepat, kombinasikan `scaleX` dan `scaleY` berlawanan untuk ilusi elastisitas kartun/motion-design:
- Meluncur naik: `scaleX: 0.90, scaleY: 1.14` → saat mendarat: `scaleX: 1.06, scaleY: 0.95` → normal: `scaleX: 1.0, scaleY: 1.0`.

## 3. Aturan DO / DON'T Fisika Gerak
- **DO:** Gunakan durasi animasi masuk yang proporsional: elemen kecil (badge/kata) `12–22 frame`; elemen besar (foto hero/kamera) `24–42 frame`; gerakan napas (*drift*) sepanjang seluruh durasi scene.
- **DO:** Gunakan `clipInsetBottomPct: 100 -> 0` + `yPct: +4% -> 0%` dengan `[0.16, 1, 0.3, 1]` untuk reveal teks editorial yang licin seperti After Effects Track Matte.
- **DON'T:** Jangan memakai `easing: "linear"` pada pergerakan posisi/skala hero (hanya boleh untuk rotasi piringan vinyl kontinu atau marquee ticker konstan).
- **DON'T:** Jangan membiarkan keyframe berhenti di tengah scene tanpa keyframe akhir — objek akan membeku kaku di separuh sisa durasi.


## 4. Resep Durasi Gerak 60fps Berdasarkan Jarak & Ukuran Objek
Semakin besar massa visual objek di layar, semakin panjang durasi gerak yang dibutuhkan agar terasa "berbobot" (tidak seperti kertas tipis yang melesat tak terkendali):
- **Micro Element (Badge, Stempel, Kata Tunggal < 20% layar):**
  - Enter: `10 – 16 frame` (`0.17 – 0.27s`) dengan `[0.34, 1.56, 0.64, 1]` atau `[0.05, 0.98, 0.15, 1]`.
  - Exit: `8 – 12 frame` dengan `opacity: 1 -> 0` + sedikit `yPct` drift (`±2%`).
- **Medium Element (Kartu Foto, Polaroid, Glass Card, Cutout 30–60% layar):**
  - Enter: `22 – 34 frame` (`0.37 – 0.57s`) dengan `[0.16, 1, 0.3, 1]`.
  - Overshoot settle: tambahan `14 – 18 frame` dengan `[0.45, 0, 0.55, 1]`.
- **Macro Element (Full-Bleed Camera Move, Scene Zoom Pull-Back, SVG Ribbon Sweep):**
  - Enter: `36 – 54 frame` (`0.60 – 0.90s`) dengan `[0.16, 1, 0.3, 1]` lalu dilanjutkan *continuous drift* hingga frame akhir scene.

## 5. Pola Multi-Keyframe Lengkap (Enter → Hold Alive → Exit Anticipation)
```json
"keyframes": [
  { "frame": 0,   "xPct": 50, "yPct": 62, "scale": 0.84, "rotate": -4, "opacity": 0, "blurPx": 10 },
  { "frame": 24,  "xPct": 50, "yPct": 49, "scale": 1.03, "rotate": 1,  "opacity": 1, "blurPx": 0, "easing": [0.16, 1, 0.3, 1] },
  { "frame": 42,  "xPct": 50, "yPct": 50, "scale": 1.00, "rotate": 0,  "opacity": 1, "blurPx": 0, "easing": [0.45, 0, 0.55, 1] },
  { "frame": 162, "xPct": 50, "yPct": 48, "scale": 1.04, "rotate": 1.5,"opacity": 1, "blurPx": 0, "easing": [0.45, 0, 0.55, 1] },
  { "frame": 180, "xPct": 50, "yPct": 42, "scale": 1.12, "rotate": 4,  "opacity": 0, "blurPx": 8, "easing": [0.85, 0, 0.15, 1] }
]
```
Perhatikan bagaimana objek **tidak pernah berhenti total**: masuk cepat → mendarat dengan sedikit overshoot → mengambang halus 120 frame → keluar dengan antisipasi blur menuju transisi berikutnya.
