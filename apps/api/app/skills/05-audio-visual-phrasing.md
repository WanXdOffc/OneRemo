# Skill 05: Audio-Visual Phrasing & Musical Synchronization (Tier 2 — Motion & Space)

> Dimuat dinamis ketika video memiliki musik/beat/lirik/tempo ritmis (dari `audio_analyzer` librosa + `onScreenTexts`). Mengubah angka `beatFrames`, `dropFrame`, dan `bpm` menjadi koreografi yang terasa "menyatu dengan telinga".

## 1. Membedakan Macro Beat vs Micro Beat
Kesalahan terbesar AI pemula adalah memukul kamera di SEMUA beat secara membabi buta. Pisahkan ritme menjadi 2 lapisan:
- **Macro Beat (Setiap 4 atau 8 ketukan / pergantian bar / `dropFrame` / `sceneCutFrames`):**
  - Digunakan untuk **perpindahan scene**, perubahan warna latar, *reveal* subjek hero (`revealAtFrame`, `unfoldAtFrame`, `switchToLetterAtFrame`), atau *starburst explode*.
  - Contoh pada `120 BPM` (`1 beat = 30 frame`): 1 bar (4 beat) = `120 frame` (`2.0 detik`), 2 bar = `240 frame` (`4.0 detik`).
- **Micro Beat (Setiap 1 atau 2 ketukan):**
  - Digunakan untuk **munculnya kata lirik (`atFrame`)**, pop-in bubble/stiker, *beatReaction* ringan (`scaleBoost: 0.06–0.12`), atau perubahan highlight kata kunci.

## 2. Pre-Hit Anticipation (Hukum -2 hingga -3 Frame)
Persepsi visual manusia sedikit lebih lambat dari pendengaran. Agar pukulan visual terasa **tepat menghentak bersamaan dengan tendangan kick/snare**:
- Mulai animasi *slam / pop / transition* **2 sampai 3 frame SEBELUM `beatFrame` target**!
  - Contoh: jika beat jatuh di `frame: 60`, mulai transisi masuk / scale-up di `frame: 57` atau `58` sehingga puncak kecepatan/kontak mendarat tepat di `frame: 60–61`.
  - Untuk `rubber_stamp` atau `tilt_slam` (durasi slam 6 frame): mulai di `atFrame = beatFrame - 4` agar hentakan kontak jatuh persis di ketukan bass.

## 3. Dinamika Kontras: Keheningan Sebelum Ledakan (Build-Up vs Drop)
Energi tinggi HANYA terasa keras jika didahului fase yang lebih tenang:
- **Fase Intro / Build-Up (`0` s/d `dropFrame`):**
  - Gunakan gerak tenang (`slow zoom`, `dreamy_float`, `shakePreset: "none"`, transisi halus).
  - Jika ada `dropFrame > 120` dari `audio_analyzer`, **WAJIB** tempatkan batas scene tepat di `dropFrame` (atau `dropFrame - 2`) sehingga ledakan visual/cut cepat baru aktif SETELAH drop dimulai!
- **Jeda Napas (Musical Rest / Vocal Sustain):**
  - Saat vokal memanjang atau instrumen mereda, berikan 1 babak dengan kepadatan rendah (misal 1 kalimat dengan `fade_tracking_expand` atau `blur_reveal` selama `60–90 frame`) sebelum hentakan berikutnya.

## 4. Menyelaraskan Lirik Verbatim (`onScreenTexts`) ke Frame 60fps
- Rumus lokal per scene:
  ```
  localAtFrame = max(0, round((word.startSec - scene.startSec) * 60) - 2)
  localEndFrame = min(scene.durationInFrames, round((word.endSec - scene.startSec) * 60) + 6)
  ```
- **Phrasing Grouping:** Jangan membuang satu kalimat utuh 7 kata sekaligus di `atFrame: 0`. Pecah frasa mengikuti ritme vokal:
  - Kata penghubung pendek (`"kau"`, `"dan"`, `"di"`) masuk dengan jeda `10–18 frame`.
  - Kata penekanan emosional (`"milikku?"`, `"berkorban"`, `"SALAH"`) diberi `highlight: true`, skala lebih besar, atau gaya kontras (`ransom_tape` / `rubber_stamp` / `sticker_outline`) tepat di puncak suku kata.

## 5. Mengatur `beatReaction` pada `FREEFORM_MOTION_CANVAS`
Sesuaikan intensitas `beatReaction` dengan karakter musik (bukan satu angka untuk semua lagu):
- **Lo-fi / Pop Akustik / Indie:** `scaleBoost: 0.04, yKickPx: -6, rotateKickDeg: 0.8, blurKickPx: 0, flashBoost: 0.06, decayFrames: 7.0`.
- **Pop-Art / Upbeat Funk / Promo:** `scaleBoost: 0.08, yKickPx: -12, rotateKickDeg: 2.0, blurKickPx: 2, flashBoost: 0.14, decayFrames: 5.0`.
- **High-Energy Bass Drop / EDM / JJ:** `scaleBoost: 0.15, yKickPx: -20, rotateKickDeg: 3.8, blurKickPx: 7, flashBoost: 0.35, decayFrames: 4.0`.

## 6. Aturan DO / DON'T Audio-Visual
- **DO:** Kunci batas `startFrame + durationInFrames` setiap scene ke `beatFrames` atau `sceneCutFrames` terdekat (`±4 frame`) bila `analysis` tersedia.
- **DO:** Pastikan `editableSlots.audio.defaultUrl` memakai URL audio permanen hasil ekstraksi referensi (atau upload user) agar sinkronisasi beat di Studio 100% akurat.
- **DON'T:** Jangan memicu `beatReaction` pada layer teks panjang yang perlu dibaca dengan tenang — terapkan `beatReaction` pada layer foto, starburst, orb latar, atau kata tunggal ber-impact tinggi.


## 7. Tabel Konversi BPM → Durasi Frame 60fps (Referensi Cepat)
| Tempo Lagu (`BPM`) | 1 Beat (Quarter) | 2 Beat (Half) | 1 Bar (4 Beat) | 2 Bar (8 Beat) | Ideal Scene Length |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **90 BPM** (Ballad/Lo-fi) | `40 frame` | `80 frame` | `160 frame` | `320 frame` | `160 – 320f` (`2.6 – 5.3s`) |
| **110 BPM** (Indie/Pop) | `33 frame` | `65 frame` | `131 frame` | `262 frame` | `131 – 262f` (`2.2 – 4.4s`) |
| **120 BPM** (Standard/House) | `30 frame` | `60 frame` | `120 frame` | `240 frame` | `120 – 240f` (`2.0 – 4.0s`) |
| **132 BPM** (Upbeat/JJ) | `27 frame` | `55 frame` | `109 frame` | `218 frame` | `109 – 218f` (`1.8 – 3.6s`) |
| **145 BPM** (Fast Velocity) | `25 frame` | `50 frame` | `99 frame` | `199 frame` | `99 – 199f` (`1.6 – 3.3s`) |

## 8. Contoh Pemetaan Lirik Verbatim ke `TimedWord[]` dengan Pre-Hit -2f
Misal Scene 2 dimulai di `startSec = 4.0s` (`startFrame = 240`), dan Pass 1 menangkap lirik:
- `"kau"` (`4.5s – 5.2s`) → `atFrame = round((4.5 - 4.0)*60) - 2 = 28`, `endFrame = 78`
- `"milikku?"` (`5.2s – 6.4s`) → `atFrame = round((5.2 - 4.0)*60) - 2 = 70`, `endFrame = 150`
```json
"words": [
  { "text": "kau", "atFrame": 28, "endFrame": 78, "animation": "spring_pop", "textStyle": "ransom_tape", "fillColor": "#FFE14D", "tiltDeg": -3 },
  { "text": "milikku?", "atFrame": 70, "endFrame": 150, "highlight": true, "animation": "tilt_slam", "textStyle": "sticker_outline", "fillColor": "#FF4D2D", "tiltDeg": 2 }
]
```
- Perhatikan jeda overlap natural `8 frame` antara `endFrame` kata 1 (`78`) dan `atFrame` kata 2 (`70`) sehingga percakapan visual terasa mengalir tanpa kedipan kosong yang kaku.
- Jika tidak ada `analysis` (mode Prompt murni), tetap isi `meta.bpm` realistis (misal `118` atau `124`) dan buat `meta.beatFrames` deterministik setiap `round(3600 / bpm)` frame agar `beatReaction` dan `chromaticBeatBoost` tetap hidup!
