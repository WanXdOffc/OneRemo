# Skill 14: UI, Code & Data Storytelling Craft (Tier 4 — Synthesis)

> Dimuat dinamis ketika video mempresentasikan produk digital, antarmuka HP/chat, coding/developer reel, metrik/statistik/Wrapped, atau promo SaaS/brand modern (gaya Apple, Linear, Stripe, Editorial Tech).

## 1. Prinsip "Hero Stage, Bukan Screenshot Kaku"
Menampilkan tangkapan layar datar di tengah layar hitam adalah kesalahan paling umum video produk. Terapkan 4 elemen ini agar UI terasa seperti iklan filmis:
1. **3D Studio Elevation:** Beri sudut perspektif ringan (`tiltDeg: -6..+8`, `rotateY: -10..+10`, `perspectivePx: 1100`) + `boxShadow` dalam + latar *ambient glow* (`gradient_orb` lembut atau `colorGrade: "cool_cinema"`).
2. **Guided Focus (Zoom & Highlight):** Arahkan mata penonton ke SATU aksi per babak — misal hanya 1 bubble chat yang baru masuk, 1 baris kode yang sedang diketik, atau 1 angka statistik utama yang membesar.
3. **Micro-Telemetry & Proof:** Lengkapi dengan detail teknis halus menggunakan `JetBrains Mono` / `Space Mono` (`18–24px`, uppercase, `letterSpacingPx: 3`): versi, FPS, tanggal, atau status badge dalam `glass_card`.
4. **Rhythmic Interaction Timing:**
   - Notifikasi / bubble chat: beri jeda `24–36 frame` (`0.4–0.6 detik`) antar pesan (bukan serentak!) agar ritme percakapan terbaca alami.
   - Angka / statistik: tampilkan angka raksasa (`96–136px`, `Unbounded` / `Syne` / `Bricolage Grotesque`) diiringi label pendek `24px` tepat di bawahnya.

## 2. Memilih Modul Spesialis vs `FREEFORM_MOTION_CANVAS` untuk Produk/Digital
- **Percakapan DM / Notifikasi HP:** `IOS_CHAT_NOTIFICATION` (`imessage` | `whatsapp_dark` | `ios_lockscreen_notif`) — sudah punya indikator mengetik bouncing dots + glass bubble otomatis!
- **Showcasing Foto/App di Layar HP:** `DEVICE_CAMERA_INTRO` → `PHONE_MOCKUP_STAGE` (Dynamic Island + 3D tilt).
- **Coding / Developer / Lirik dalam Kode:** `CODE_EDITOR_WINDOW` (`cameraMode: "macro_follow"` untuk sorotan makro 3D mengikuti kursor, atau `"window"` untuk demo fitur + terminal output).
- **Data / Recap / KPI / Music Stats:** `SPOTIFY_WRAPPED_CARD` (animated mesh gradient + 3D beveled card + diagonal specular sheen + count-up stat) & `AUDIO_SPECTRUM_STAGE`.
- **Custom SaaS / Product Hero / Feature Callout (Tidak ada di preset):** Bangun di `FREEFORM_MOTION_CANVAS`:
  - Background `radial_gradient` gelap (`#111522` → `#06070B`) + 1 `gradient_orb` warna brand (`blendMode: "screen"`, `opacity: 0.35`).
  - Layer `glass_card` sebagai UI feature card (`backdropBlurPx: 24`, `borderColor: "#FFFFFF28"`, `borderWidth: 1.5`, `borderRadius: 22`) masuk dengan `easing: [0.16, 1, 0.3, 1]` dan 3D tilt settle `rotateY: -14 -> 0`.
  - Layer `svg_path` sebagai garis penghubung callout atau grafik kurva naik (`strokeProgress: 0 -> 1`).

## 3. Tipografi & Warna Khusus Produk Modern (Anti-AI-Slop)
- **Palet Gelap Premium (Linear / Apple Pro):** BG `#07080B`, Surface `#11141C`, Border `#FFFFFF1A`, Text `#F4F6FA`, Muted `#8B93A7`, 1 Aksen Tunggal Tajam (`#E6FF2A`, `#38BDF8`, `#FF4D2D`, atau `#10B981`).
- **Palet Terang Editorial (Stripe / Notion):** BG `#F8F7F4`, Surface `#FFFFFF`, Border `#14161A18`, Text `#121418`, Aksen `#FF4D2D` atau `#2563EB`.
- **Font Pairing:** `Syne` / `Bricolage Grotesque` / `Space Grotesk` / `Sora` untuk headline + `Inter` / `DM Sans` untuk UI body + `JetBrains Mono` untuk angka, kode, & metadata.

## 4. Aturan DO / DON'T UI & Data Storytelling
- **DO:** Pastikan transisi antar babak produk memakai `blur_dissolve`, `slide_up`, `whip_zoom`, atau `camera_pan_slide` yang bersih dan presisi.
- **DO:** Pada `CODE_EDITOR_WINDOW` mode `macro_follow`, jaga setiap baris kode ringkas (`<= 38 karakter`) agar nyaman dibaca pada ukuran font makro 56–68px.
- **DON'T:** Jangan menambahkan `filmGrain > 0.15`, `paperTexture`, atau `stopMotionFps: 15` pada video promo SaaS/tech modern (kecuali memang bergaya retro terminal/VHS).
- **DON'T:** Jangan menjejalkan 5 paragraf fitur ke dalam 1 scene — 1 scene = 1 pesan produk utama + 1 visual bukti.


## 5. Resep 3-Scene Promo Produk / SaaS Minimalis Modern (Apple / Linear Style)
Gunakan urutan ini bila user meminta promo produk digital / landing teaser / peluncuran fitur:
1. **Scene 1 — Typographic Hook (`FREEFORM_MOTION_CANVAS`, `0..150f`):**
   - BG `radial_gradient` `["#131722", "#07080B"]` + `gradient_orb` aksen (`blendMode: "screen"`, `opacity: 0.32`).
   - 1 baris headline raksasa (`Syne` / `Bricolage Grotesque`, `92px`) dengan `clipInsetBottomPct: 100 -> 0` + 1 micro-tag mono di atasnya (`JetBrains Mono`, `20px`, `VERSION 2.0 // 60FPS`).
   - `transitionOut: { type: "whip_zoom", durationFrames: 12 }`.
2. **Scene 2 — Elevated 3D Product / UI Proof (`PHONE_MOCKUP_STAGE` atau `FREEFORM_MOTION_CANVAS` dengan `glass_card` + `svg_path` callout, `150..390f`):**
   - Foto produk / screenshot UI dibingkai `borderRadius: 24`, `borderColor: "#FFFFFF22"`, `boxShadow: "0 32px 80px rgba(0,0,0,0.65)"`, `cameraKeyframes` orbit lembut `rotateY: -10 -> +6`.
   - 2 kartu `glass_card` metrik muncul staggered (`frame: 30` & `frame: 72`) dengan `easing: [0.16, 1, 0.3, 1]`.
   - `transitionOut: { type: "camera_pan_slide", durationFrames: 14 }`.
3. **Scene 3 — Metric / CTA Finale (`SPOTIFY_WRAPPED_CARD` atau `FREEFORM_MOTION_CANVAS` minimal, `390..540f`):**
   - Angka pencapaian / CTA bersih + logo/brand mark, ruang kosong `> 50%`, `transitionOut: { type: "cut", durationFrames: 0 }`.

## 6. Pola JSON `glass_card` Metrik di `FREEFORM_MOTION_CANVAS`
```json
{
  "id": "kpi_glass_badge",
  "type": "glass_card",
  "zIndex": 7,
  "startFrame": 28,
  "endFrame": 220,
  "textSlotId": "metric_cta",
  "style": {
    "widthPct": 76, "heightPct": 11, "borderRadius": 20,
    "backgroundColor": "#111521CC", "borderColor": "#FFFFFF2E", "borderWidth": 1.5,
    "backdropBlurPx": 24, "fontFamily": "JetBrains Mono", "fontSize": 24, "fontWeight": 600,
    "color": "#E6FF2A", "textAlign": "center"
  },
  "keyframes": [
    { "frame": 28,  "xPct": 50, "yPct": 82, "scale": 0.88, "rotateX": 14, "opacity": 0 },
    { "frame": 56,  "xPct": 50, "yPct": 75, "scale": 1.00, "rotateX": 0,  "opacity": 1, "easing": [0.16, 1, 0.3, 1] },
    { "frame": 220, "xPct": 50, "yPct": 74, "scale": 1.02, "rotateX": -2, "opacity": 1, "easing": [0.45, 0, 0.55, 1] }
  ]
}
```
