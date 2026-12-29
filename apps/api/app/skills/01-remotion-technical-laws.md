# Skill 01: Remotion Technical Laws & Safe-Zone Engineering (Tier 1 — Core)

> Selalu aktif di setiap Pass 2. Ini adalah hukum fisika dan batas teknis mutlak agar Blueprint JSON 60fps dirender presisi tanpa overflow, teks terpotong UI platform, celah timeline, atau kegagalan validasi.

## 1. Matematika Frame 60fps & Timeline Kontigu
- **FPS Mutlak:** `meta.fps = 60` (`1 detik = 60 frame`, `0.5 detik = 30 frame`, `100ms = 6 frame`).
- **Konversi Waktu ke Frame Lokal Scene:**
  - `sceneStartFrame = round(startSec * 60)`
  - `sceneDurationInFrames = max(30, round((endSec - startSec) * 60))`
  - Setiap properti waktu di dalam scene (`atFrame`, `endFrame`, `keyframes[].frame`, `revealAtFrame`, `unfoldAtFrame`) **WAJIB menggunakan frame lokal relatif terhadap `0..durationInFrames`**, BUKAN frame global.
- **Kontiguitas Tanpa Celah (Zero Black Gaps):**
  - `scenes[0].startFrame == 0`
  - Untuk setiap `i > 0`: `scenes[i].startFrame == scenes[i - 1].startFrame + scenes[i - 1].durationInFrames`.
  - `meta.durationInFrames == scenes[-1].startFrame + scenes[-1].durationInFrames` (rentang valid `60..7200`).
  - Overlap transisi (10–18 frame) ditangani otomatis oleh `MasterComposition.tsx` berdasarkan `transitionOut.durationFrames` — JANGAN mengurangi `startFrame` scene berikutnya secara manual.

## 2. Safe-Zone Presisi per Rasio Kanvas (Anti-Tertutup UI TikTok / Reels / Shorts)
| Rasio | Dimensi (`width × height`) | Margin Atas Aman | Margin Bawah Aman (Caption/Nav) | Margin Kiri | Margin Kanan (Like/Comment) | Zona Fokus Teks (`yPct`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **9:16 Vertical** | `1080 × 1920` | `180px` (`~9.5%`) | `360px` (`~19%`) | `72px` (`~6.5%`) | `160px` (`~15%`) | `16% – 76%` |
| **4:5 Portrait Feed** | `1080 × 1350` | `96px` (`~7%`) | `140px` (`~10.5%`) | `72px` (`~6.5%`) | `72px` (`~6.5%`) | `12% – 86%` |
| **1:1 Square** | `1080 × 1080` | `84px` (`~8%`) | `96px` (`~9%`) | `72px` (`~6.5%`) | `72px` (`~6.5%`) | `14% – 84%` |
| **16:9 Landscape** | `1920 × 1080` | `72px` (`~6.5%`) | `108px` (`~10%`) | `120px` (`~6.2%`) | `120px` (`~6.2%`) | `14% – 84%` |

- Pada `9:16`, **DILARANG** menaruh lirik utama, badge penting, atau CTA di `yPct > 82%` (tertutup deskripsi & audio bar TikTok/Reels) atau menempel ke kanan di `xPct > 84%` (tertutup tombol Like/Share).
- Pada `FREEFORM_MOTION_CANVAS`, jaga pusat layer teks utama di `xPct: 48..52` (atau `22..72` untuk layout asimetris) dan `widthPct <= 84`.

## 3. Hukum Skala Tipografi & Batas Karakter Anti-Overflow
Hitung `minDim = min(width, height)` (`1080` untuk semua rasio standar OneRemo):
- **Hero Headline / Kata Kunci Tunggal:** `fontSize: 82–128px` → maksimal **1–3 kata** (`<= 14 karakter` per baris).
- **Subheadline / Frasa Lirik:** `fontSize: 52–74px` → maksimal **3–6 kata** (`<= 28 karakter` per baris).
- **Body / Caption / Stamp Label:** `fontSize: 28–42px` → maksimal **6–9 kata** (`<= 44 karakter` per baris).
- **Micro-HUD / Timecode / Metadata:** `fontSize: 18–24px` (`JetBrains Mono` / `Space Mono`), `letterSpacingPx: 2..5`.
- Jika kalimat lirik lebih panjang dari 32 karakter, **PECAH** menjadi 2 `TimedWord` atau 2 baris berurutan (`atFrame` berjarak 12–24 frame) agar tidak pernah menabrak pinggir layar.

## 4. Determinisme Mutlak & Kepatuhan Schema Strict (`extra=forbid`)
- **Zero Non-Determinism:** Seluruh animasi OneRemo 100% deterministik terhadap `frame`. DILARANG mengandalkan efek acak (`Math.random()`). Untuk efek organik/handheld, gunakan kurva bezier, `shakePreset` deterministik (`dreamy_float`, `subtle_handheld`, `orbit_tilt`), atau `stopMotionFps: 15`.
- **Single Source of Truth Binding:**
  - Setiap `photoSlot`, `photoSlotA/B`, `mainPhotoSlot`, `coverPhotoSlot`, `photoSlotId` WAJIB terdaftar di `editableSlots.photos[]`.
  - Setiap `textSlot`, `textSlotId`, `stampTextSlot`, `songTitleSlot`, `wordSlotIds[]` WAJIB terdaftar di `editableSlots.texts[]`.
  - Semua `slotId` dan `scene.id` WAJIB cocok dengan regex `^[a-z0-9_]+$` (huruf kecil, angka, underscore saja).
  - Semua warna WAJIB format hex `#RRGGBB` atau `#RRGGBBAA` (DILARANG `"white"`, `"rgba(...)"`, atau nama warna CSS).
  - Jangan pernah mengeluarkan key bernilai `null` kecuali `editableSlots.audio` bila tanpa audio; jangan pernah menambahkan properti tak dikenal karena validator Pydantic memakai `extra="forbid"`.

## 5. Checklist DO / DON'T Teknis
- **DO:** Gunakan `durationInFrames >= 45` (0.75 detik) untuk scene teks agar mata manusia sempat membaca; gunakan `>= 90` frame untuk babak editorial/storytelling.
- **DO:** Pastikan `keyframes` di `FREEFORM_MOTION_CANVAS` selalu terurut naik berdasarkan `frame`, minimal 2 keyframe agar elemen hidup sepanjang rentang `startFrame..endFrame`.
- **DON'T:** Jangan menumpuk dua `TimedWord` dengan `endFrame` saling tumpang tindih pada koordinat yang sama di `FREEFORM_MOTION_CANVAS` tanpa memisahkan `yPct` minimal `12%` atau memudarkan kata lama (`opacity: 0`).
- **DON'T:** Jangan membiarkan `editableSlots.texts` kosong jika video referensi memiliki lirik/teks (kecuali user secara eksplisit meminta "tanpa teks").


## 6. Contoh JSON Validasi Timeline & Slot Binding Presisi
Pastikan struktur root Blueprint selalu mengikat setiap referensi slot secara 1-to-1:
```json
{
  "version": "1.0",
  "meta": {
    "title": "Editorial Contrast Reel",
    "width": 1080,
    "height": 1920,
    "fps": 60,
    "durationInFrames": 540,
    "bpm": 120,
    "beatFrames": [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360, 390, 420, 450, 480, 510]
  },
  "editableSlots": {
    "photos": [
      { "slotId": "photo_1", "label": "Foto Hero", "aspectHint": "portrait", "defaultUrl": "/defaults/negoro-angin/photo-main.jpg" }
    ],
    "texts": [
      { "slotId": "hook_line", "label": "Kalimat Hook", "defaultValue": "DETIK YANG BERARTI" }
    ],
    "assets": [],
    "audio": { "slotId": "bg_audio", "label": "Audio Utama", "defaultUrl": "/defaults/negoro-angin/sample-bgm.mp3", "startFromSec": 0, "volume": 1 }
  }
}
```

## 7. Batas Durasi & Keamanan Nilai Numerik (Schema Clamping)
- `camera.zoomFrom` / `zoomTo`: wajib dalam `[0.5, 3.0]` (rekomendasi estetika: `0.94..1.20`).
- `camera.panX` / `panY`: wajib dalam `[-500, 500]`; `rotateDeg`: `[-45, 45]`.
- `transitionOut.durationFrames`: `0` (untuk `"cut"`) atau `10..18` (untuk transisi overlap).
- `TimedWord.text`: `1..80` karakter; `TimedWord.tiltDeg`: `[-25, 25]`.
- `FreeformLayer`: maksimal `20` layer per scene; `scale`: `[0.0, 10.0]`; `opacity`: `[0.0, 1.0]`; `blurPx`: `[0.0, 120.0]`; `clipInsetTopPct` / `clipInsetBottomPct`: `[0.0, 100.0]`.
- **Parity Remotion Studio vs Render Worker:** Karena `packages/remotion` dirender identik di `@remotion/player` dan `@remotion/renderer` (Chromium headless H.264 60fps), jangan pernah mengandalkan font sistem lokal — wajib gunakan salah satu dari 58 `CuratedFont` resmi.
