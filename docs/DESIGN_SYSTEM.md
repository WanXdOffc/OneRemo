# Design System & Visual Identity — Dark Brutalist-Editorial Motion Studio

## 1. Arah Estetika Permanen
- **Tema Utama:** **Dark Brutalist-Editorial Motion Studio** di seluruh area publik, katalog, leaderboard, tutorial, dashboard, web studio, dan AI studio.
- **Karakter:** Presisi teknis, arsitektural, gelap pekat (*deep obsidian*), garis grid/border tipis 1px, kontras tinggi, tipografi display raksasa dengan tracking rapat, dan aksen tajam tunggal **Acid Lime (`#E6FF2A`)**.

## 2. Aturan Visual Mutlak (Anti AI-Slop)
1. **DILARANG KERAS** memakai ikon generik AI-slop seperti `Sparkles`, `Wand2`, `Stars`, bintang-bintang, emoji norak, badge pil kecil di atas hero headline, atau tombol gradasi neon pelangi.
2. **Hanya gunakan ikon teknis/editorial minimalis:** panah (`ArrowRight`, `ArrowUpRight`), garis, angka monospace (`01`, `#01`, `1080×1920`), `Play`, `Grid`, `Sliders`, `Layers`, `Film`, `Terminal`, `Lock`, `Check`, `Plus`, `X`.
3. **Satu Aksen Dominan:** Gunakan `#E6FF2A` (Acid Lime) dengan teks `#07080A` sebagai satu-satunya aksen aksi utama di seluruh antarmuka (jangan mencampur banyak warna aksen).
4. **Hero Bebas Video Player:** Bagian Hero atas dilarang memuat `@remotion/player`; gunakan panggung 3D interaktif Three.js (`@react-three/fiber`) yang responsif terhadap kursor & scroll. Preview video/Remotion hanya muncul di kartu katalog.

## 3. Palet Warna (CSS Variables / Tailwind)
- **Canvas Background:** `#07080A` (Deep Obsidian)
- **Panel / Card Surface:** `#0F1115`
- **Elevated Surface:** `#161921`
- **Hairline Border:** `rgba(255, 255, 255, 0.08)` (`#1D2028` solid fallback)
- **Border Hover:** `rgba(255, 255, 255, 0.20)`
- **Primary Text:** `#F4F5F7`
- **Muted Text:** `#8A909E`
- **Brand Accent (Tunggal):** `#E6FF2A` (Acid Lime) — teks di atasnya wajib `#07080A`
- **Status Semantic (Muted Technical):** Emerald `#22C55E` (PAID/DONE), Amber `#F59E0B` (PENDING/QUEUED), Crimson `#EF4444` (FAILED/ERROR).

## 4. Tipografi
- **Display / Hero Headline:** `Syne` (bold/extrabold, tracking super rapat `-0.04em`, line-height `0.92–1.02`).
- **Section Heading:** `Space Grotesk` (tracking `-0.03em`).
- **UI & Body:** `Plus Jakarta Sans`.
- **Data / Ranking / Timecode / Harga:** `JetBrains Mono` (`font-variant-numeric: tabular-nums`).

## 5. Arsitektur Halaman Utama & Komponen Kunci
- **Navbar Sticky Transparan-Blur:** Wordmark tipografi tajam (`ONEREMO // 60FPS`), link (`Katalog`, `Leaderboard`, `Tutorial`, `Harga`), dan 1 tombol minimalis `Masuk` yang membuka **AuthModal** pop-up (bukan redirect ke halaman kosong).
- **Hero 3D Interaktif:** Canvas Three.js (`dpr={[1, 1.5]}`, fallback ringan di mobile) menampilkan susunan kaca/frame vertikal 9:16 3D monokrom + spatial wireframe grid yang merespons mouse & scroll, di belakang headline editorial asimetris + 2 CTA (`Jelajahi Katalog`, `Buka AI Studio`).
- **Smooth Scroll & Parallax:** `Lenis` smooth scroll + `framer-motion` (`useScroll` + `useTransform`) untuk marquee teks raksasa berlawanan arah, parallax kedalaman kartu 9:16, dan sticky scroll tutorial 4 langkah.
- **Leaderboard Editorial:** Tabel papan skor presisi monospace dengan 2 tab (*Top Template Terlaris* & *Top Kreator / Pembeli Aktif*).
- **Katalog Terlaris (Best Sellers):** 3–4 kartu 9:16 di bagian bawah homepage dengan hover preview bersih (tanpa chrome player ramai), counter terjual monospace (`247 terjual`), harga IDR, dan tombol `Detail & Beli`.
- **Studio Editor (`/studio/[projectId]`):** Layout 3 kolom gelap (`Slot Inspector` | `@remotion/player` 60fps | `Export MP4 Panel`).
