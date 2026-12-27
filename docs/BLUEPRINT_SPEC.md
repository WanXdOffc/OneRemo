# Blueprint JSON Specification & Remotion Component Catalog

## 1. Filosofi Desain
AI bertindak sebagai **Motion Director**, bukan programmer React. AI memilih blok adegan (*Scene Modules*), efek kamera, animasi tipografi, dan mengikat aset user ke dalam struktur **Blueprint JSON** yang divalidasi oleh `shared/blueprint.schema.json`.

## 2. Struktur Utama Blueprint JSON
```json
{
  "version": "1.0",
  "meta": {
    "title": "Negoro Angin Motion",
    "width": 1080,
    "height": 1920,
    "fps": 60,
    "durationInFrames": 1440,
    "bpm": 98
  },
  "theme": {
    "background": "#FAFAFA",
    "darkBackground": "#0A0A0C",
    "primaryText": "#111111",
    "accentColor": "#D6457A",
    "secondaryAccent": "#7C5CFF",
    "fontHeading": "Plus Jakarta Sans",
    "fontBody": "Inter"
  },
  "editableSlots": {
    "photos": [
      { "slotId": "photo_main", "label": "Foto Utama (Layar HP)", "defaultUrl": "/defaults/photo1.jpg" },
      { "slotId": "photo_vinyl_sleeve", "label": "Cover Album Vinyl", "defaultUrl": "/defaults/photo2.jpg" },
      { "slotId": "photo_vinyl_center", "label": "Label Tengah Vinyl", "defaultUrl": "/defaults/photo3.jpg" }
    ],
    "texts": [
      { "slotId": "song_title", "label": "Judul Lagu / Nama", "defaultValue": "Negoro Angin" },
      { "slotId": "outro_subtitle", "label": "Subjudul Penutup", "defaultValue": "Putar lagi kenanganmu." }
    ],
    "assets": [
      { "slotId": "custom_device", "label": "Frame HP / Aset Kustom", "defaultUrl": "/defaults/iphone-15-pro.png" }
    ],
    "audio": {
      "slotId": "bgm_track",
      "label": "Audio / Lagu Latar",
      "defaultUrl": "/defaults/sample-bgm.mp3"
    }
  },
  "scenes": [
    {
      "id": "scene_1",
      "module": "DEVICE_CAMERA_INTRO",
      "startFrame": 0,
      "durationInFrames": 180,
      "backgroundTheme": "dark",
      "props": {
        "deviceAssetSlot": "custom_device",
        "words": [
          { "text": "Isih", "atFrame": 0, "highlight": false },
          { "text": "tak", "atFrame": 45, "highlight": true },
          { "text": "kangeni.", "atFrame": 95, "highlight": true, "tiltDeg": -4 }
        ]
      },
      "camera": {
        "zoomFrom": 1.0,
        "zoomTo": 1.25,
        "shakePreset": "subtle_handheld",
        "easing": "expoOut"
      },
      "transitionOut": {
        "type": "whip_zoom",
        "durationFrames": 15
      }
    }
  ]
}
```

## 3. Katalog Scene Modules (`packages/remotion/src/scenes/`)
Setiap modul harus merespons `editableSlots` secara otomatis agar bisa diganti di Studio Editor:
1. **`DEVICE_CAMERA_INTRO`**: Close-up kamera HP / aset device dengan efek kilau lensa + kinetic typography bertahap (gaya 00:00–00:02 referensi).
2. **`PHONE_MOCKUP_STAGE`**: Mockup iPhone 3D miring (*perspective tilt*) dengan Dynamic Island animasi + foto user di dalam layar + teks kinetik & *audio waveform* di atasnya (gaya 00:03–00:06). Mendukung penggantian frame via `custom_device` jika user mengupload gambar HP sendiri.
3. **`SYNCED_LYRICS_VIEW`**: Tampilan lirik bergaya pemutar musik (latar gelap/berwarna, thumbnail mini + judul lagu di atas, baris lirik aktif terang & diperbesar, baris lain redup/blur, gulir halus per ketukan) (gaya 00:07–00:09).
4. **`VINYL_TURNTABLE`**: Cover album kotak, piringan hitam yang meluncur keluar dan berputar dengan foto user di label tengah, plus animasi lengan jarum *turntable* + teks dengan garis aksen (gaya 00:10–00:14).
5. **`RIBBON_PATH_TYPOGRAPHY`**: Latar terang/gelap dengan gelombang garis SVG animasi (*ribbon waves*) di tepi atas-bawah, teks kinetik berirama, *audio waveform*, dan objek stiker/pesawat kertas (`pathAssetSlot`) yang terbang mengikuti kurva Bezier (gaya 00:15–00:22).
6. **`MUSIC_PLAYER_OUTRO`**: Kartu / mockup HP pemutar musik penuh (cover album foto user, judul, *progress bar* berjalan, tombol kontrol, *volume slider*) + judul & subjudul penutup (gaya 00:23–00:24).
7. **`PHOTO_VELOCITY_CUT`**: Adegan serbaguna untuk template cepat/TikTok *velocity* — urutan potongan foto/video cepat sinkron beat dengan *flash*, *zoom bounce*, dan *directional motion blur*.
8. **`KINETIC_TYPO_SOLO`**: Adegan fokus tipografi layar penuh untuk hook, quote, atau promo produk dengan dukungan highlight warna per kata.
9. **`CODE_EDITOR_WINDOW`**: Jendela editor kode modern dengan *syntax highlighting*, animasi ketik (*typing animation*), penyorotan baris aktif (`highlightLines`), perspektif miring (`tiltDeg`), dan panel terminal opsional (`showTerminalOutput`, `terminalText`). Props: `fileName`, `language`, `codeSnippet`, `theme` (`dark` | `monokai` | `dracula`), `typingSpeed`, `highlightLines[]`, `showTerminalOutput`, `terminalText`, `tiltDeg`.

## 4. Katalog Effect Primitives & Transisi
- **Shake Presets:** `none`, `subtle_handheld`, `beat_punch`, `heavy_bass`, `glitch_jitter`.
- **Transitions:** `cut`, `cross_fade`, `whip_pan_left`, `whip_pan_right`, `whip_zoom`, `slide_up`, `flash_white`, `blur_dissolve`.
- **Text Animations:** `spring_pop`, `slide_mask_up`, `word_highlight`, `typewriter`, `blur_reveal`, `tilt_slam`.
- **Curated Fonts (Google Fonts via `@remotion/google-fonts`):** `Plus Jakarta Sans`, `Inter`, `Syne`, `Space Grotesk`, `Playfair Display`, `Montserrat`, `Bricolage Grotesque`, `JetBrains Mono`, `Instrument Serif`, `Poppins`.

## 5. Aturan Binding Aset Kustom dari User ke AI
Saat user melampirkan aset di `/create`:
- Jika user melampirkan aset dengan role `DEVICE_FRAME`, AI WAJIB memasukkannya ke `editableSlots.assets` dan mengikatnya ke modul `DEVICE_CAMERA_INTRO` / `PHONE_MOCKUP_STAGE` / `MUSIC_PLAYER_OUTRO`.
- Jika user melampirkan `HERO_PHOTO`, AI WAJIB memetakan foto tersebut ke `editableSlots.photos` secara berurutan di scene yang membutuhkan foto.
- Jika user melampirkan `STICKER` atau `LOGO`, AI memetakan aset tersebut ke `RIBBON_PATH_TYPOGRAPHY` (sebagai objek terbang/melayang) atau penutup `MUSIC_PLAYER_OUTRO`.
- Jika tidak ada aset yang diunggah user, AI menggunakan placeholder default dari `/defaults/` agar preview tetap langsung tampak rapi.