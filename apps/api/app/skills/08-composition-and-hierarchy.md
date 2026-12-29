# Skill 08: Composition, Visual Hierarchy & Swiss Grid Design (Tier 3 — Design Craft)

> Dimuat dinamis untuk memastikan tata letak setiap frame terlihat seperti karya studio desain grafis modern (Swiss Editorial, Poster Pop-Art, atau Apple Keynote) — bukan elemen bertumpuk acak di tengah layar.

## 1. Hukum Satu Titik Fokus (Single Focal Anchor per Moment)
Mata penonton di video pendek hanya punya waktu `0.6–1.2 detik` untuk memindai satu babak. Terapkan hierarki 3 tingkat ketat:
- **Level 1 — Hero Anchor (1 elemen dominan, 40–65% bobot visual):** Entah subjek foto/cutout raksasa, kata headline 96px+, kartu 3D utama, atau potongan puzzle yang mengunci.
- **Level 2 — Supporting Context (20–30% bobot):** Subjudul/lirik pendukung, stempel karet, gelembung dialog, atau 1–2 elemen grafis pengarah pandang (panah/garis SVG/starburst).
- **Level 3 — Micro-Detail / Atmosphere (10% bobot):** Nomor halaman, timestamp monospace (`01 / 08`, `DEC 28`), tekstur kertas, partikel debu lembut, atau garis tepi 1px.
- **LARANGAN:** Jangan pernah membuat 2 elemen berbeda berebut ukuran & warna kontras yang sama di 1 frame!

## 2. 5 Sistem Grid Komposisi yang Teruji (Koordinat `xPct, yPct` di `FREEFORM_MOTION_CANVAS`)

| Sistem Komposisi | Posisi Hero (`xPct, yPct`) | Posisi Teks (`xPct, yPct`) | Karakter Visual |
| :--- | :--- | :--- | :--- |
| **Rule of Thirds Vertical** | `x: 50, y: 38` (`h: 44%`) | `x: 50, y: 72` (`align: center`) | Editorial portrait, storytelling tenang |
| **Swiss Asymmetric Split** | `x: 62, y: 46` (`w: 56%`) | `x: 34, y: 24` (`align: left`) + micro tag `x: 24, y: 76` | Modern poster, brand promo, magazine |
| **Diagonal Tension** | `x: 44, y: 54` (`rotate: -4`) | Kata 1 `x: 32, y: 22`, Kata 2 `x: 66, y: 76` | Pop-art, komik, kinetic dinamis |
| **Hero Bleed + Anchored Bar** | `x: 50, y: 50` (`w: 100%, h: 100%`) | `glass_card` di `x: 50, y: 74` (`w: 80%`) | Sinematik, musik showcase, produk |
| **Intentional Negative Space** | Tidak ada foto (atau mini `28%`) | 1 frasa tajam di `x: 50, y: 48` dengan 65% ruang kosong | Jeda napas puitis, punchline kuat |

## 3. Ruang Negatif Disengaja (Intentional Negative Space)
Desainer amatir takut ruang kosong dan memenuhi 100% layar dengan teks + stiker + emoji. Desainer profesional justru memakai **35–60% ruang kosong** untuk membuat elemen hero terasa mahal dan mencolok:
- Minimal sisakan **breathing margin `>= 8%`** antara tepi foto/kartu dengan tepi layar (kecuali foto full-bleed `widthPct: 100`).
- Sisakan **vertical gap `>= 10%`** antara batas bawah foto utama dengan blok teks di bawahnya (kecuali efek tumpang-tindih disengaja seperti subjek `StickerCutout` mengintip di atas surat atau teks bertumpuk di depan starburst).

## 4. Menjaga Keseimbangan Lintas Rasio (`9:16` vs `4:5` vs `1:1` vs `16:9`)
- **`9:16 (1080×1920)`:** Susun vertikal 3 zona (Atas `18–30%`, Tengah `42–58%`, Bawah `68–78%`). Hindari `yPct > 82%` karena zona UI TikTok/Reels.
- **`4:5 (1080×1350)` & `1:1 (1080×1080)`:** Lebih kompak vertikal; kurangi `heightPct` foto hero menjadi `52–62%` agar teks atas/bawah tetap lega.
- **`16:9 (1920×1080)`:** Alihkan dari tumpukan vertikal ke **2 kolom horizontal** (Hero kiri `xPct: 32` + Teks kanan `xPct: 70`, atau sebaliknya) agar tidak ada ruang kosong lebar tak terpakai di sisi kiri-kanan!

## 5. Aturan DO / DON'T Komposisi
- **DO:** Gunakan garis `svg_path` tipis (2–4px) atau kotak `shape` hairline untuk menautkan elemen secara visual (gaya Swiss Grid / Editorial).
- **DO:** Selaraskan alignment teks dengan posisi bloknya (blok di sisi kiri → `textAlign: "left"`, blok di tengah → `"center"`).
- **DON'T:** Jangan menaruh teks penting menabrak wajah subjek foto — letakkan di ruang negatif (atas kepala, bawah dada, atau sisi kosong).
- **DON'T:** Jangan memposisikan lebih dari 14 layer aktif bersamaan di `FREEFORM_MOTION_CANVAS` kecuali layer latar/partikel halus dengan opacity rendah.


## 6. Pola Swiss Grid & Asymmetric Editorial di `FREEFORM_MOTION_CANVAS`
Contoh nyata layout poster modern tanpa berantakan (memanfaatkan 1 foto, 2 garis Swiss grid, 1 judul besar kiri, dan 1 metadata mono kanan bawah):
```json
"layers": [
  {
    "id": "swiss_rule_h", "type": "svg_path", "zIndex": 2, "startFrame": 0, "endFrame": 180,
    "content": "M 70 210 L 930 210",
    "style": { "widthPct": 100, "heightPct": 100, "color": "#FFFFFF33", "borderWidth": 2 },
    "keyframes": [
      { "frame": 0,  "xPct": 50, "yPct": 50, "strokeProgress": 0 },
      { "frame": 28, "xPct": 50, "yPct": 50, "strokeProgress": 1, "easing": [0.16, 1, 0.3, 1] }
    ]
  },
  {
    "id": "asymmetric_hero", "type": "image", "zIndex": 4, "startFrame": 6, "endFrame": 180,
    "photoSlotId": "photo_1",
    "style": { "widthPct": 58, "heightPct": 44, "borderRadius": 16, "boxShadow": "0 28px 60px rgba(0,0,0,0.5)" },
    "keyframes": [
      { "frame": 6,   "xPct": 62, "yPct": 54, "scale": 0.92, "opacity": 0 },
      { "frame": 36,  "xPct": 60, "yPct": 48, "scale": 1.00, "opacity": 1, "easing": [0.16, 1, 0.3, 1] },
      { "frame": 180, "xPct": 59, "yPct": 47, "scale": 1.03, "opacity": 1, "easing": [0.45, 0, 0.55, 1] }
    ]
  },
  {
    "id": "asymmetric_title", "type": "text", "zIndex": 6, "startFrame": 14, "endFrame": 180,
    "textSlotId": "hero_title",
    "style": { "widthPct": 76, "fontFamily": "Syne", "fontSize": 88, "fontWeight": 800, "color": "#F8F7F4", "textAlign": "left" },
    "keyframes": [
      { "frame": 14, "xPct": 46, "yPct": 28, "opacity": 0, "clipInsetBottomPct": 100 },
      { "frame": 42, "xPct": 46, "yPct": 25, "opacity": 1, "clipInsetBottomPct": 0, "easing": [0.16, 1, 0.3, 1] }
    ]
  }
]
```

## 7. Aturan Visual Weight & Eye-Scan Flow (Z-Pattern & Vertical Drop)
- Arahkan mata secara alami dari **Atas-Kiri → Tengah Hero → Bawah-Kanan (atau Bawah-Tengah)**.
- Jika foto hero sudah sangat berwarna dan ramai, kurangi jumlah elemen dekorasi ke maksimal 1 garis/badge minimalis.
- Jika latar polos/monokrom, barulah kamu boleh memperkaya dengan `starburst`, `stamp_badge`, `svg_path` dinamis, atau `SwirlingPaperScraps`.
