# Design System & Visual Identity

## 1. Arah Estetika (Beda dari Referensi)
- **Tema Utama:** *Clean Editorial Studio* — dominan terang/kertas hangat di halaman publik (Home, Store, Pricing) agar video 9:16 yang penuh warna langsung mencuri perhatian, lalu beralih ke **Dark Studio Workspace** khusus di halaman `/studio` dan `/create` agar nyaman saat mengedit video lama.
- **Kesan:** Modern, presisi, teknis tapi ramah, tidak penuh gradien norak, fokus pada tipografi tegas dan kartu katalog 9:16 yang tajam.

## 2. Palet Warna (CSS Variables / Tailwind)
### Halaman Publik (Light Editorial)
- **Background:** `#F8F7F4` (Warm Off-White)
- **Surface / Card:** `#FFFFFF` dengan border halus `#E6E4DD`
- **Primary Text:** `#141413`
- **Muted Text:** `#63625E`
- **Brand Accent:** `#FF4D2D` (Vibrant Vermilion — tombol utama CTA & badge Premium)
- **Secondary Accent:** `#1F6FEB` (Electric Cobalt — status aktif & link)

### Halaman Editor & AI Studio (Dark Workspace)
- **Canvas Background:** `#0D0E11`
- **Sidebar / Panel:** `#16181D` dengan border `#262932`
- **Text:** `#F4F5F7` (utama) & `#9499A6` (sekunder)

## 3. Tipografi
- **Display / Heading:** `Space Grotesk` atau `Bricolage Grotesque` (tracking rapat `-0.03em`).
- **UI & Body:** `Plus Jakarta Sans` atau `Inter`.
- **Data / Timecode / Harga:** `JetBrains Mono` (tabular-nums).

## 4. Komponen Kunci (`shadcn/ui`)
- **Kartu Katalog Store:** Rasio potret `9:16` di bagian atas (autoplay muted saat hover), judul, badge kategori, harga IDR, dan tombol cepat `Preview` / `Beli`.
- **Layout Studio Editor (`/studio/[projectId]`):** 3 kolom di desktop:
  - Kiri: Daftar Slot Editable (Tab: Foto, Teks/Lirik, Aset & Warna, Audio).
  - Tengah: Stage Preview `@remotion/player` 9:16 + timeline scrubber sederhana.
  - Kanan: Panel Export (Resolusi 1080p 60fps, sisa kuota, tombol Render MP4, progress bar & tombol Download).
- **Layout AI Studio (`/create`):** 2 kolom — Kiri: Form input (Tab TikTok Link / Prompt / Hybrid + kotak Dropzone Upload Aset dengan pemilih role); Kanan: Live Status Pipeline (`Scraping` -> `Beat Analysis` -> `Generating Blueprint` -> `Buka di Studio`).