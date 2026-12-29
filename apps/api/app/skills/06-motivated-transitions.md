# Skill 06: Motivated Transitions & Seamless Continuity (Tier 2 — Motion & Space)

> Dimuat dinamis untuk merancang jembatan antar-babak yang punya alasan visual (*motivated*) — bukan menempelkan transisi acak yang memutus aliran mata penonton.

## 1. Aturan Overlap 10–18 Frame (Wajib Non-Cut)
Di `MasterComposition.tsx`, setiap `transitionOut` non-`cut` otomatis memperpanjang scene keluar sehingga tumpang tindih dengan scene masuk selama `durationFrames`:
- **Cepat / Energik (`10–13 frame`):** `whip_pan_left`, `whip_pan_right`, `whip_zoom`, `whip_zoom_blur`, `whip_spin`, `glitch_tear`, `shutter_slice`, `comic_wipe_diagonal`.
- **Taktil / Grafis (`13–16 frame`):** `paper_rip_wipe`, `origami_unfold`, `envelope_slide_in`, `starburst_explode`, `paper_fold`, `circular_iris`, `camera_pan_slide`, `slide_up`.
- **Atmosferik / Halus (`14–18 frame`):** `cross_fade`, `blur_dissolve`, `warm_sunlight_flare`, `film_burn`, `flash_white`.
- **Hard Cut (`type: "cut", durationFrames: 0`):** Hanya gunakan pada scene terakhir ATAU potongan presisi tepat di hentakan kick/snare yang membutuhkan kejutan instan.

## 2. Tabel Pemetaan Motivasi Visual → Jenis Transisi (22 Transisi Tersedia)
Pilih transisi yang **melanjutkan energi atau material** dari scene sebelumnya:

| Motivasi / Kondisi Scene Keluar → Masuk | Transisi Terbaik | Kenapa Berhasil |
| :--- | :--- | :--- |
| Kamera zoom ke lensa / subjek pusat → foto baru | `whip_zoom` atau `whip_zoom_blur` | Match-cut momentum Z-axis dengan puncak blur di tengah |
| Piringan vinyl / radar lingkaran → kanvas terang | `circular_iris` | Geometri lingkaran membuka langsung menjadi iris wipe |
| Kertas buku / kolase / sobekan → babak kertas baru | `paper_rip_wipe` atau `paper_fold` | Menjaga ilusi material fisik kertas yang disobek/dibalik |
| Dua babak terasa di atas satu papan/meja besar | `camera_pan_slide` atau `whip_pan_left` | Kontinuitas spasial seolah kamera hanya menggeser papan |
| Panel lipatan 3D / puzzle / kartu | `origami_unfold` atau `whip_spin` | Melanjutkan energi rotasi 3D antar bidang |
| Pesawat kertas / perangko → surat airmail | `envelope_slide_in` | Transisi naratif langsung masuk/keluar amplop airmail |
| Puncak komik / megafon / pop-art | `starburst_explode` atau `comic_wipe_diagonal` | Ledakan grafis komik menyapu bersih layar ke babak baru |
| Scrapbook / polaroid / cahaya hangat / ucapan | `warm_sunlight_flare` | Jembatan cahaya keemasan (*exposure bridge*) yang organik |
| Film 35mm / VHS retro / nostalgia | `film_burn` | Sambungan pita film terbakar otentik era analog |
| Cyber 3D grid / kode / AMV agresif | `glitch_tear` atau `shutter_slice` | Irisan tajam yang menyambung estetika digital/manga |
| Transisi dari gelap ke teks puitis / kode makro | `blur_dissolve` | Pergeseran optik defokus yang lembut di mata |

## 3. Teknik Match-Cut di `FREEFORM_MOTION_CANVAS`
Saat dua babak berurutan (atau preset → freeform) menggunakan `FREEFORM_MOTION_CANVAS`, kamu bisa menciptakan *invisible match-cut* dengan menyamakan vektor akhir & awal:
- **Directional Continuity:** Jika Scene A berakhir dengan kamera meluncur ke kiri (`x: 0 -> -180`), mulai Scene B dengan kamera meluncur masuk dari kanan (`x: +180 -> 0`) + `transitionOut: { type: "camera_pan_slide", durationFrames: 12 }`.
- **Scale Match-Cut:** Jika Scene A berakhir dengan `scale: 1.0 -> 1.35`, mulai Scene B dari `scale: 0.78 -> 1.00` dengan `easing: [0.16, 1, 0.3, 1]` + `transitionOut: { type: "whip_zoom_blur", durationFrames: 12 }`.
- **Exposure Bridge:** Saat berpindah dari latar gelap (`#08090C`) ke latar sangat terang (`#FAF5E8`), gunakan `flash_white` atau `warm_sunlight_flare` (14 frame) agar mata tidak kaget oleh lonjakan kontras kasar.

## 4. Aturan DO / DON'T Transisi
- **DO:** Pastikan scene terakhir di `scenes[]` selalu memakai `transitionOut: { type: "cut", durationFrames: 0 }` (karena tidak ada scene berikutnya untuk di-overlap).
- **DO:** Variasikan minimal 3 jenis transisi berbeda dalam video 5 babak sesuai perubahan suasana tiap babak.
- **DON'T:** Jangan memasang `durationFrames > 20` untuk whip/glitch transition — whip yang terlalu lambat kehilangan rasa tajam dan malah terlihat buram kotor.
- **DON'T:** Jangan memakai `glitch_tear` pada video scrapbook romantis/sunlit atau `warm_sunlight_flare` pada video cyber/coding gelap kecuali disengaja untuk kontras ekstrem.


## 5. Rantai Transisi Berdasarkan Keluarga Estetika (Anti-Bentrokan Gaya)
Agar seluruh video terasa berasal dari satu sutradara yang konsisten, pilih 3–4 transisi dari keluarga estetika yang selaras:

- **Keluarga Paper-Craft & Pop-Art:**
  `paper_rip_wipe` (14f) → `origami_unfold` (14f) → `starburst_explode` (14f) → `envelope_slide_in` (14f) → `comic_wipe_diagonal` (12f) → `camera_pan_slide` (14f).
- **Keluarga Editorial, Scrapbook & Film Analog:**
  `warm_sunlight_flare` (16f) → `paper_fold` (14f) → `film_burn` (15f) → `blur_dissolve` (16f) → `circular_iris` (16f) → `cross_fade` (16f).
- **Keluarga High-Energy Velocity, Cyber & AMV:**
  `whip_zoom` (12f) → `whip_zoom_blur` (12f) → `whip_pan_left` (11f) → `whip_spin` (13f) → `shutter_slice` (11f) → `glitch_tear` (12f) → `flash_white` (12f).
- **Keluarga Modern Product, Apple UI & SaaS:**
  `slide_up` (14f) → `camera_pan_slide` (14f) → `blur_dissolve` (15f) → `whip_zoom` (12f) → `cross_fade` (14f).

## 6. Teknik Clip-Path Mask Wipe Custom di dalam `FREEFORM_MOTION_CANVAS`
Selain `transitionOut` antar-scene, kamu bisa menciptakan transisi **internal di dalam 1 scene** menggunakan `clipInsetTopPct` dan `clipInsetBottomPct` pada dua layer `image` berurutan:
```json
{
  "id": "photo_wipe_in",
  "type": "image",
  "zIndex": 3,
  "startFrame": 72,
  "endFrame": 180,
  "photoSlotId": "photo_2",
  "style": { "widthPct": 100, "heightPct": 100, "objectFit": "cover" },
  "keyframes": [
    { "frame": 72, "xPct": 50, "yPct": 50, "scale": 1.12, "clipInsetBottomPct": 100, "blurPx": 10 },
    { "frame": 90, "xPct": 50, "yPct": 50, "scale": 1.00, "clipInsetBottomPct": 0,   "blurPx": 0, "easing": [0.16, 1, 0.3, 1] }
  ]
}
```
Teknik ini menghasilkan sapuan tirai (*curtain reveal*) yang sangat licin tepat di ketukan macro beat tanpa perlu memotong scene!
