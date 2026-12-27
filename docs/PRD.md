# Product Requirements Document (PRD)

## 1. Ringkasan Produk
Platform web multi-halaman untuk **Marketplace & AI Studio Template Motion Graphics** berbasis Remotion (fokus awal rasio 9:16 1080x1920 60fps untuk TikTok/Reels/Shorts).
- **User Biasa (`FREE`):** Bisa menjelajahi Store, membeli template satuan, lalu mengedit foto/teks/lirik/audio di browser dan mengekspor MP4.
- **User Premium (`PREMIUM`):** Mendapat seluruh fitur Store + akses **AI Template Studio** untuk membuat template baru dari **Link Video TikTok**, **Prompt Teks**, atau **Kombinasi Keduanya + Upload Aset Kustom** (gambar HP, foto subjek, ikon, stiker, logo).

## 2. Peta Halaman Web
### Area Publik (Tanpa Login)
1. `/` (**Homepage**): Hero interaktif + live demo player, penjelasan cara kerja 3 langkah, showcase katalog unggulan, tabel perbandingan paket (Satuan vs Premium), FAQ, dan tombol Login/Sign Up.
2. `/store` (**Template Store**): Katalog template dengan filter kategori (Lyrics, Showcase, Velocity, Minimalist, Promo), pencarian, kartu preview animasi/video, harga, dan tombol beli.
3. `/pricing` (**Harga & Paket**): Penjelasan beli satuan (+ bonus kuota render & top-up kuota) vs langganan bulanan Premium (kuota AI Generate + kuota Render).
4. `/login` & `/register`: Login/Daftar wajib menggunakan **Continue with Google** (opsi email/password sebagai pendukung).

### Area Member (Wajib Login)
5. `/dashboard` (**Template Saya**): Daftar template yang dibeli dari Store, template hasil generate AI pribadi, proyek editan tersimpan, dan riwayat download MP4.
6. `/studio/[projectId]` (**Web Studio Editor**): Live preview `@remotion/player`, panel edit slot (ganti foto/video, edit lirik/teks, ganti font/warna, ganti lagu/audio), dan tombol **Render MP4 60fps** beserta progress bar.
7. `/create` (**AI Studio — Khusus `PREMIUM`**):
   - Input mode: `Link TikTok`, `Prompt Teks`, atau `Hybrid (Link TikTok + Prompt)`.
   - **Asset Uploader:** User dapat mengunggah aset tambahan (misal PNG frame HP, foto utama, objek/stiker transparan, logo, audio) dan memberi label perannya sebelum menekan Generate.
   - Tahap Storyboard Preview (khusus mode Prompt/Hybrid) agar user bisa koreksi alur sebelum konversi ke Blueprint JSON.
   - Jika user `FREE` membuka `/create`, tampilkan UI *paywall* untuk upgrade ke Premium.
8. `/billing`: Status langganan, sisa kuota AI & kuota Render, tombol Top-Up Kuota Render, dan riwayat transaksi.

## 3. Aturan Hak Akses & Kuota
- **Beli Template Satuan:** User mendapat akses permanen ke template tersebut di `/dashboard` + bonus **5x kuota render MP4**.
- **Paket Premium:** Akses fitur `/create` dengan jatah **30x AI Generate/bulan** dan **50x Render MP4/bulan** (konfigurabel lewat `.env`).
- **Proteksi Kuota:** Jika proses render MP4 atau AI Generate gagal (`FAILED`) atau dibatalkan sebelum selesai, **kuota WAJIB dikembalikan (tidak dipotong)**.
- **Masa Simpan File:** Video hasil scrape TikTok dihapus otomatis segera setelah Blueprint JSON terbentuk. File MP4 hasil export dihapus otomatis setelah 48 jam.