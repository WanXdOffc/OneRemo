# Skill 15: Genre-Free Reference Deconstruction Method (Tier 4 — Pass 1 Vision)

> Selalu dimuat secara eksklusif di **PASS 1 (`_run_vision_pass_1`)**. Metodologi forensik objektif untuk membedah video referensi menjadi parameter fundamental motion graphics — TANPA terburu-buru memaksakannya ke satu kotak genre sempit.

## 1. Prinsip Forensik: Amati Fisika & Elemen, Bukan Label Stereotip
Saat menonton video referensi (visual + audio) dari detik `0.0` sampai akhir, **JANGAN langsung menebak genre** lalu mengabaikan detail nyata di layar. Bedah 6 sumbu objektif secara berurutan:

### Sumbu 1 — Motion Grammar (`motionGrammar`)
Amati bagaimana objek & kamera bergerak antar-frame:
- Apakah geraknya licin 60fps (*snappy expo zoom-in*, *continuous 3D camera glide*, *elastic spring bounce*) atau ber-step ala stop-motion kertas (*15fps collage boil*)?
- Apakah ada *beat-synced impulse* (hentakan keras tepat di kick/bass) atau gerak tenang mengalir (*slow Ken Burns*, *dreamy float*)?
- Tuliskan deskripsi konkret di `motionGrammar`, contoh: `"15fps stop-motion paper collage with slam rubber stamps, gliding cutouts, and sunburst reveals"` atau `"snappy expo zoom-in transitioning into continuous 3D parallax card orbit"`.

### Sumbu 2 — Pacing Profile (`pacingProfile`) & Visual Density (`visualDensity`)
- **`pacingProfile`** (pilih 1 yang paling jujur):
  - `slow_poetic`: pergantian babak lambat (`>= 3.5 detik/babak`), gerak pelan/halus.
  - `building_contrast`: mulai tenang lalu meledak cepat di tengah/drop.
  - `rhythmic_editorial`: pergantian teratur mengikuti frasa lagu/vokal (`1.5–3 detik/babak`).
  - `high_energy_cuts`: potongan cepat & hentakan intens (`0.3–1.2 detik/babak`).
  - `mixed_dynamic`: campuran kontras antara babak padat cepat dan jeda napas tenang.
- **`visualDensity`** (pilih 1):
  - `minimal` (1 fokus + >55% ruang kosong) | `balanced` (foto + 1–2 elemen teks/UI) | `rich_collage` (stiker cutout + stempel + sunburst + banyak properti) | `kinetic_dense` (3D grid + glitch + ticker + banyak kata cepat).

### Sumbu 3 — Materialitas, Cutout & Elemen Grafis Nyata
- **`usesSubjectCutouts`:** Set `true` HANYA jika subjek orang/objek benar-benar terpotong dari background (punya outline stiker putih, siluet duotone, atau mengambang di atas latar grafis).
- **`hasStopMotionFeel`:** Set `true` jika gerakan/tekstur terlihat ber-step `12–15fps` seperti animasi kertas.
- **`detectedGraphicElements`:** Catat elemen konkret yang terlihat (misal: `rubber_stamp`, `comic_bubble`, `puzzle`, `paper_airplane`, `postage_stamp`, `sunburst`, `notebook_paper`, `pencil_scribble`, `ransom_tape`, `vinyl_cutout`, `pop_flowers`, `megaphone`, `airmail_letter`, `polaroid`, `ios_chat`, `film_strip`, `vhs_hud`, `3d_grid`, `code_editor`, `glass_card`, `audio_waveform`).

### Sumbu 4 — Pemecahan Babak & `freeformOpportunities[]`
- Pecah seluruh durasi video menjadi `scenesObserved[]` yang presisi waktunya (`startSec..endSec`).
- **Kapan mengisi `freeformOpportunities[]`?**
  - Setiap kali ada babak yang komposisinya, animasi teksnya, gerak kameranya, atau perpaduan elemennya **unik** dan akan terasa "dipaksakan/kurang mirip" jika dijejalkan ke modul preset standar!
  - Contoh isi `freeformOpportunities`: `["0.0s-3.2s: Custom asymmetric poster reveal with SVG line draw and rack-focus photo", "6.5s-9.0s: Cutout subject sliding behind giant split kinetic title on halftone backdrop"]`.

### Sumbu 5 — Transkripsi Lirik & Teks Verbatim (`onScreenTexts[]`)
- Catat SEMUA kata/lirik yang tampil di layar ATAU dinyanyikan dalam bahasa aslinya (Indonesia/Inggris/daerah) beserta timestamp `startSec`, `endSec`, dan `styleHint` nyata. DILARANG mengarang lirik yang tidak ada di video!

### Sumbu 6 — Memilih `requiredSkills[]` (4 hingga 6 ID Skill dari Tier 2–4)
Berdasarkan hasil bedahan di atas, pilih **4 sampai 6 ID skill paling relevan** dari daftar berikut (Tier 1 `01`, `02`, `03` sudah otomatis dimuat — JANGAN ulangi `01/02/03/15`):
- `04-camera-cinematography` (gerak kamera 3D/dolly/pan/rack-focus/parallax)
- `05-audio-visual-phrasing` (sinkronisasi beat/lirik/drop/build-up musik)
- `06-motivated-transitions` (transisi kreatif beralasan / match-cut / paper rip / whip)
- `07-high-energy-impulse-physics` (JJ, velocity, AMV, hentakan bass kuat, MotionTile)
- `08-composition-and-hierarchy` (poster modern, Swiss grid, asimetris, negative space)
- `09-kinetic-typography-craft` (lirik kinetik, kontras skala 3:1, mixed textStyle, font pairing)
- `10-color-science-and-lighting` (palet warna kuat, scrim kontras, colorGrade, glow/gobo)
- `11-tactile-materials-and-fx` (kertas, grain, halftone, stop-motion 15fps, sticker cutout, VHS)
- `12-3d-spatial-layering` (kedalaman 3D, kartu bertingkat, perspective, depth blur)
- `13-freeform-canvas-mastery` (WAJIB dipilih jika `needsFreeformCanvas=true` atau `freeformOpportunities` tidak kosong!)
- `14-ui-code-and-data-storytelling` (HP, chat, notifikasi, VS Code, KPI/Wrapped, promo SaaS)


## 2. Contoh Output Pass 1 yang Ideal vs Yang Buruk

### Contoh BAGUS (Forensik, Bebas-Genre, Kaya Sinyal):
```json
{
  "primaryStyle": "PAPER_CRAFT_POPART",
  "motionGrammar": "15fps stop-motion paper collage with slamming rubber stamps, interlocking jigsaw snap, spinning sunburst bursts, and gliding cutout stickers",
  "pacingProfile": "mixed_dynamic",
  "visualDensity": "rich_collage",
  "usesSubjectCutouts": true,
  "hasStopMotionFeel": true,
  "detectedGraphicElements": ["notebook_paper", "rubber_stamp", "puzzle", "megaphone", "comic_bubble", "paper_airplane", "postage_stamp", "pencil_scribble"],
  "needsFreeformCanvas": true,
  "freeformOpportunities": [
    "2.8s-5.0s: Cutout portrait popping over diagonal halftone split with 2 mixed-style words (ransom_tape + sticker_outline) and SVG arrow draw"
  ],
  "requiredSkills": [
    "11-tactile-materials-and-fx",
    "09-kinetic-typography-craft",
    "06-motivated-transitions",
    "05-audio-visual-phrasing",
    "13-freeform-canvas-mastery"
  ]
}
```

### Anti-Pola yang DILARANG di Pass 1:
- **DON'T:** Melabeli setiap video ber-musik cepat sebagai `JJ_VELOCITY` padahal isinya kolase stiker / lirik 3D / iklan produk.
- **DON'T:** Memilih `requiredSkills` yang selalu sama atau memasukkan Tier 1 (`01`, `02`, `03`) / `15` ke dalam `requiredSkills[]`.
- **DON'T:** Mengabaikan lirik non-Inggris (Bahasa Indonesia / Jawa / Timur / slang) — tulis apa adanya sesuai yang muncul di layar atau terdengar di audio!
- **DON'T:** Membiarkan `freeformOpportunities` kosong ketika referensi jelas memiliki komposisi/transisi custom yang tidak ada di modul preset.
