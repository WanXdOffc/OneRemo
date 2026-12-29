# Skill 03: Anti-Monotony Direction & Contrast Architecture (Tier 1 — Core)

> Selalu aktif di setiap Pass 2. Ini adalah otak sutradara yang mencegah video terasa seperti "template generik berulang-ulang". Setiap pergantian babak WAJIB membawa kejutan visual yang terukur namun tetap kohesif.

## 1. Hukum Wajib Scene-to-Scene Contrast (Minimal 2 Dimensi Berubah!)
Antara `scenes[i]` dan `scenes[i + 1]`, **WAJIB mengubah minimal 2 dari 5 dimensi berikut**:

1. **Skala Kamera & Framing:**
   - *Macro / Close-up* (teks raksasa memenuhi 70% layar, detail lensa/kode/stempel) ↔ *Medium* (subjek cutout/kartu di tengah) ↔ *Wide / Breathing* (kanvas lega dengan negative space luas atau kolase multi-foto).
2. **Polaritas Kecerahan & Permukaan (Luminance Contrast):**
   - Latar gelap obsidian/navy (`backgroundTheme: "dark"`) ↔ latar terang kertas/krem/pastel (`backgroundTheme: "light"`) ↔ latar warna jenuh/aksen (`"custom"` / `"lyrics"`).
3. **Kepadatan Visual (Density Rhythm):**
   - Babak padat (*rich collage*, bento multi-panel, sunburst + bubble) ↔ babak minimal (*breathing room*, 1 kalimat serif elegan dengan ruang kosong 60%+).
4. **Arah & Sifat Gerak (Motion Vector Contrast):**
   - Gerak vertikal (slide-up / jatuh) ↔ gerak horizontal (whip pan / camera pan slide) ↔ gerak Z-depth (zoom punch / 3D orbit / starburst explode).
5. **Tempo & Ritme (Pacing Arc):**
   - Fase membangun/tenang (*anticipation / storytelling*) → fase akselerasi (*rhythmic cuts*) → puncak klimaks (*hero impact*) → resolusi/outro (*clean settle*).

## 2. Larangan Repetisi Mekanis (Anti-Slop Rules)
- **DILARANG** memakai `module` yang sama persis pada 2 scene berturut-turut (`scenes[i].module != scenes[i+1].module`), **KECUALI**:
  - Keduanya adalah `FREEFORM_MOTION_CANVAS` dengan `canvasBackground.type`, layout, dan struktur layer yang benar-benar berbeda; ATAU
  - Sengaja melakukan repetisi ritmis pendek (`<= 1.2 detik` per cut) pada fase drop musik cepat dengan pola arah/koreografi yang bergantian.
- **DILARANG** memakai `transitionOut.type` yang sama pada semua scene! Variasikan transisi sesuai motivasi gerak (misal: `whip_zoom` → `paper_rip_wipe` → `blur_dissolve` → `starburst_explode`).
- **DILARANG** menaruh seluruh teks video selalu di tengah-tengah (`yPct: 50, textAlign: "center"`) di setiap babak. Variasikan antara komposisi *top-left editorial*, *split diagonal*, *bottom-anchored lyric*, dan *center impact*.
- **DILARANG** memaksa semua video menjadi `PHOTO_VELOCITY_CUT` atau memakai font `Plus Jakarta Sans` secara default jika mood video menuntut karakter lebih kuat.

## 3. Kebebasan Hibrida: Preset Modules + `FREEFORM_MOTION_CANVAS`
Kamu memiliki **32 Scene Modules preset** (Core + Pack A + Pack B + Pack C) **PLUS** **`FREEFORM_MOTION_CANVAS`** (mesin 3D keyframe universal).
- **Kapan memakai Scene Module Preset?** Ketika modul preset sudah punya komponen spesialis yang sulit ditiru cepat (misal: `PUZZLE_DUO_STAGE` untuk 2 keping jigsaw presisi, `CODE_EDITOR_WINDOW` untuk cursor-follow 3D syntax editor, `VINYL_TURNTABLE`, `IOS_CHAT_NOTIFICATION`, `FILM_STRIP_ROLL`, `AIRMAIL_AIRPLANE_REVEAL`, `POSTAGE_STAMP_LETTER_FINALE`).
- **Kapan WAJIB memakai `FREEFORM_MOTION_CANVAS`?**
  - Ketika video referensi menampilkan komposisi, animasi teks, penempatan foto/cutout, atau gerakan kamera yang **unik / tidak terwakili secara presisi** oleh modul preset mana pun.
  - Ketika kamu ingin menyisipkan **babak jembatan/klimaks original** di antara modul preset agar video terasa dirancang khusus oleh motion designer, bukan sekadar rangkaian template!
  - Contoh hibrida kuat: Scene 1 `FREEFORM_MOTION_CANVAS` (hero title mask reveal + floating cutout) → Scene 2 `PUZZLE_DUO_STAGE` → Scene 3 `FREEFORM_MOTION_CANVAS` (custom kinetic lyric split + SVG path draw) → Scene 4 `POSTAGE_STAMP_LETTER_FINALE`.

## 4. Blueprint Pacing Arc 4-Babak (Panduan Struktur Multi-Scene)
Untuk video durasi `10–25 detik` (`600–1500 frame`), targetkan **3 hingga 6 babak berbeda** dengan lengkung dramaturgi:
1. **Hook (0–20% durasi):** Visual langsung mengunci perhatian dalam 12 frame pertama (gerakan masuk tajam atau kontras kuat).
2. **Development (20–55% durasi):** Eksplorasi cerita/foto/lirik dengan perubahan framing & kepadatan visual.
3. **Climax / Peak (55–82% durasi):** Energi tertinggi (cutout hero terbesar, starburst/beat impulse, atau multi-layer 3D paling dramatis).
4. **Resolution / Outro (82–100% durasi):** Penutup yang memberi ruang napas, punchline stempel/quote terakhir, atau visual card bersih agar penonton ingin memutar ulang (*loopable feeling*).

## 5. Checklist Evaluasi Mandiri Sebelum Output JSON
- Apakah 2 scene bersebelahan mengubah minimal 2 dimensi (skala, warna latar, kepadatan, arah gerak)?
- Apakah `transitionOut` bervariasi dan beralasan di tiap perpindahan?
- Apakah ada minimal 1 momen "napas" (minimal/tenang) yang mengontraskan momen paling ramai?
- Jika referensi punya teknik unik, apakah sudah memanfaatkan `FREEFORM_MOTION_CANVAS` alih-alih memaksakan modul yang tidak mirip?


## 6. Matriks Kontras 4-Scene Konkret (Contoh Nyata Lintas Gaya)
Gunakan pola matriks seperti ini untuk memverifikasi bahwa setiap babak benar-benar kontras dengan tetangganya:

| Babak | Modul Pilihan | Polaritas Latar | Skala & Kepadatan | Arah Gerak & Transisi Keluar |
| :--- | :--- | :--- | :--- | :--- |
| **Scene 1 (Hook)** | `FREEFORM_MOTION_CANVAS` | Gelap `#0B0D14` | Macro headline + 1 cutout (`minimal`) | Z-zoom-in cepat → `whip_zoom_blur` (12f) |
| **Scene 2 (Story)** | `PUZZLE_DUO_STAGE` | Biru Grid `#144272` | Medium 2 foto puzzle (`balanced`) | Horizontal lock-in → `origami_unfold` (14f) |
| **Scene 3 (Climax)** | `POPART_SPEECH_STARBURST` | Cerah Sunburst `#FF542E/#FFD447` | Padat megafon + bubble + burst (`rich_collage`) | Radial explode → `paper_rip_wipe` (14f) |
| **Scene 4 (Release)** | `SUNLIT_MINIMAL_TYPO` atau `POSTAGE_STAMP_LETTER_FINALE` | Krem Hangat `#F7F1E3` | Tenang / resolusi stempel (`minimal -> punchline`) | Gentle drift → `cut` (0f) |

## 7. Strategi Menghindari "AI Template Fatigue"
- **Variasi Titik Jangkar Teks:** Jika Scene 1 menaruh teks di tengah (`yPct: 50`), Scene 2 wajib memindahkan teks ke atas/bawah (`yPct: 22` / `74`), dan Scene 3 ke asimetris kiri/kanan (`xPct: 32`, `textAlign: "left"`).
- **Variasi Tekstur Permukaan:** Jangan buat semua 5 scene berlatar solid hitam `#000000` atau semua berlatar krem polos — selingi antara solid/gradient, `blueprint_grid`, `notebook_lined`, `comic_sunburst`, `halftone_radial`, atau foto buram + scrim.
- **Variasi Ritme Durasi Scene:** Hindari membagi video 16 detik menjadi `4s + 4s + 4s + 4s` yang terlalu mekanis! Lebih musikal menggunakan proporsi asimetris seperti `2.5s (hook) + 4.5s (story) + 5.5s (climax) + 3.5s (outro)`.
- **Jembatan Kreatif:** Kapan pun Pass 1 mengeluarkan `freeformOpportunities[]`, prioritaskan `FREEFORM_MOTION_CANVAS` pada babak tersebut agar struktur visual benar-benar setia pada video referensi.
