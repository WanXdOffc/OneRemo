# Skill 07: High-Energy Impulse Physics & Velocity Choreography (Tier 2 — Motion & Space)

> Dimuat dinamis untuk segala video berenergi tinggi (Jedag-Jedug, Velocity, AMV, Sports Highlights, Promo Produk Agresif, Beat-Heavy Showcase). Berbasis kurva Alight Motion/After Effects — tajam saat impact, empuk saat mendarat, ZERO jitter acak.

## 1. Anatomi Fisika Hentakan (Exponential Decay Impulse)
Energi tinggi yang profesional TIDAK pernah berupa getaran acak (`Math.random()`). Ia mengikuti pola **Impulse → Peak Blur → Elastic Rebound → Alive Idle**:
- **Hentakan Instan (`dt = 0..3 frame`):** Skala/posisi melonjak curam menggunakan kurva Heavy Brake `[0.05, 0.98, 0.15, 1]`.
- **Peluruhan Eksponensial (`dt = 3..20 frame`):** Energi meluruh halus mengikuti `impact = exp(-dt / 4.2)` — terasa "nendang" sekaligus licin.
- **Velocity-Mapped FX (HANYA di `dt = 0..5 frame`):**
  - *Directional / Radial Blur* (`blurKickPx: 6..12`) dan *Exposure Flash* (`flashBoost: 0.25..0.48`) HANYA menyala saat kecepatan puncak lalu segera kembali ke `0` agar gambar tetap tajam saat terbaca.
  - *Chromatic Beat Boost* (`globalFx.chromaticBeatBoost: 0.35..0.65`) memberikan split RGB sesaat tepat di puncak beat.

## 2. Pola Koreografi 4-Langkah Anti-Monoton (Alight Motion Pattern)
Saat membangun beat drop di `JJ_MULTICAM_VELOCITY`, `PHOTO_VELOCITY_CUT`, atau `FREEFORM_MOTION_CANVAS`, **JANGAN** mengulang zoom-in yang sama di setiap ketukan! Putar siklus 4 sumbu:
1. **Beat 0 — Heavy Slam Zoom-In:** `scale: 1.00 -> 1.24 (f+3) -> 1.02 (f+18)`, `rotate: +4.5deg -> 0deg`, `brightness: 1.38 -> 1.0`.
2. **Beat 1 — Whip Left + Dip:** `xPct: 50 -> 44 (f+3) -> 50 (f+18)`, `scale: 1.16 -> 1.02`, `rotate: -4.0deg -> 0deg`.
3. **Beat 2 — Elastic Zoom-Out Rebound:** `scale: 0.94 -> 1.18 -> 1.02` (aman karena `<MotionTile>`!), `yPct: 50 -> 54 -> 50`.
4. **Beat 3 — Whip Right + Anticipation:** `xPct: 50 -> 56 -> 50`, `rotate: +5.0deg -> 0deg`, menyambung mulus ke siklus Beat 0 berikutnya.

## 3. Hukum Wajib `<MotionTile>` (Anti-Black-Edge)
Setiap kali foto/media melakukan `scale < 1.02`, `rotate != 0`, `yKickPx != 0`, atau whip pan cepat:
- Di modul preset: `JJ_MULTICAM_VELOCITY` dan `PHOTO_VELOCITY_CUT` sudah membungkus media dalam `<MotionTile>` 3×3 mirrored grid.
- Di `FREEFORM_MOTION_CANVAS`: **WAJIB** set `style.useMotionTile: true` pada layer `image` yang memiliki `beatReaction.enabled: true` atau rotasi/pan besar! Tanpa `useMotionTile: true`, sudut hitam akan bocor saat foto miring atau zoom-out.

```json
{
  "id": "velocity_hero_img",
  "type": "image",
  "zIndex": 2,
  "startFrame": 0,
  "endFrame": 180,
  "photoSlotId": "photo_1",
  "style": { "widthPct": 100, "heightPct": 100, "useMotionTile": true, "objectFit": "cover" },
  "keyframes": [
    { "frame": 0,   "xPct": 50, "yPct": 50, "scale": 1.18, "rotate": 4,  "easing": [0.05, 0.98, 0.15, 1] },
    { "frame": 16,  "xPct": 50, "yPct": 50, "scale": 1.02, "rotate": -1, "easing": [0.16, 1, 0.3, 1] },
    { "frame": 90,  "xPct": 48, "yPct": 50, "scale": 1.06, "rotate": 2,  "easing": [0.45, 0, 0.55, 1] },
    { "frame": 180, "xPct": 52, "yPct": 50, "scale": 1.04, "rotate": -2, "easing": [0.45, 0, 0.55, 1] }
  ],
  "beatReaction": {
    "enabled": true, "scaleBoost": 0.16, "yKickPx": -18,
    "rotateKickDeg": 4.2, "blurKickPx": 8, "flashBoost": 0.36, "decayFrames": 4.2
  }
}
```

## 4. Variasi Modul Energi Tinggi (Jangan Terkunci di 1 Modul!)
Kombinasikan modul-modul berikut agar video energi tinggi tetap bervariasi dan sinematik:
- **Build-up Tenang (sebelum `dropFrame`):** `PHOTO_VELOCITY_CUT` (`shakePreset: "none"`, `dropStartFrame > duration`) atau `THREE_D_CARD_CAROUSEL` / `VHS_RETRO_CAMCORDER`.
- **Drop Part 1 (Solo Impact):** `JJ_MULTICAM_VELOCITY` (`choreography: "alight_4step"`, `rgbSplitOnBeat: true`).
- **Drop Part 2 (Multi-Foto Ritmis):** `SPLIT_SCREEN_BENTO_BEAT` (`layout: "bento_4"` / `"trio_asym"`, `animateOnBeat: true`) atau `MANGA_HALFTONE_PANEL` (`showSpeedlines: true`).
- **Drop Part 3 / Kinetic Hook:** `KINETIC_3D_GRID_STAGE` (`rgbGlitchFrames` tepat di beat) atau `FREEFORM_MOTION_CANVAS` dengan `beatReaction`.
- **Outro Release:** `AUDIO_SPECTRUM_STAGE` atau white-flash decay halus.

## 5. Aturan DO / DON'T Fisika Energi Tinggi
- **DO:** Pastikan `cutFrames` di `JJ_MULTICAM_VELOCITY` / `PHOTO_VELOCITY_CUT` jatuh persis pada `dropBeatFrames` atau `sceneCutFrames` (lokal terhadap scene).
- **DON'T:** Jangan menggabungkan fase intro tenang dan fase bass drop ke dalam 1 scene dengan `shakePreset` aktif sejak frame 0 — penonton kehilangan sensasi "drop".
- **DON'T:** Jangan set `flashIntensity > 0.75` secara terus-menerus di setiap beat (terlalu menyilaukan); cukup `0.35–0.55` di beat reguler dan puncak `0.8` hanya di transisi drop.


## 6. Rumus Presisi Pemisahan Intro vs Drop dari `audio_analyzer`
Saat `analysis.drop_frame` tersedia (`drop_frame > 90`):
1. **Scene 1 (Intro Build-Up):** `startFrame = 0`, `durationInFrames = drop_frame`.
   - `camera`: `zoomFrom: 1.00, zoomTo: 1.07, shakePreset: "none", easing: "easeOut"`.
   - `transitionOut`: `{ "type": "whip_zoom_blur", "durationFrames": 12 }`.
   - Jika memakai `PHOTO_VELOCITY_CUT`, set `dropStartFrame = durationInFrames + 60` sehingga foto 100% tenang selama build-up!
2. **Scene 2 (Drop Part 1 — Solo Velocity):** `startFrame = drop_frame`, durasi setengah sisa drop (dibulatkan ke `drop_beat_frames` terdekat).
   - Modul: `JJ_MULTICAM_VELOCITY` (`choreography: "alight_4step"`, `flashIntensity: 0.55`, `rgbSplitOnBeat: true`, `blurIntensity: 0.78`).
   - `cutFrames`: ambil `drop_beat_frames` lokal pada rentang scene ini setiap 2 atau 4 beat!
   - `transitionOut`: `{ "type": "whip_spin", "durationFrames": 12 }` atau `"shutter_slice"`.
3. **Scene 3 (Drop Part 2 — Multi-Panel / Bento Contrast):**
   - Modul: `SPLIT_SCREEN_BENTO_BEAT` (`layout: "bento_4"` atau `"trio_asym"`, `animateOnBeat: true`) atau `MANGA_HALFTONE_PANEL`.
   - Memberikan lonjakan variasi visual agar drop tidak monoton hanya 1 foto terus-menerus!
4. **Scene 4 (Outro / Release):** `AUDIO_SPECTRUM_STAGE` atau `PHOTO_VELOCITY_CUT` dengan `outroStartFrame` untuk white-flash fade-out ke gelap.

## 7. Checklist Anti-Jitter (Wajib Verifikasi)
- `camera.shakePreset` pada `JJ_MULTICAM_VELOCITY` / `PHOTO_VELOCITY_CUT` WAJIB `"none"` (fisika JJ internal sudah berjalan deterministik; menumpuk `heavy_bass` akan menyebabkan double-shake kasar).
- `globalFx.stopMotionFps` WAJIB `60` pada video velocity agar blur kecepatan dan rebound eksponensial terasa sehalus sutra.
