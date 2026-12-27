# Development Roadmap (Local-First)

## Wave 0: Fondasi Monorepo & Infrastruktur Lokal
- [x] Inisialisasi struktur folder monorepo (`apps/web`, `apps/api`, `apps/render-worker`, `packages/remotion`, `shared`) dengan `pnpm-workspace.yaml` dan `uv` (Python 3.12).
- [x] Konfigurasi `.env.example` langsung ke cloud PostgreSQL (`DATABASE_URL` Neon/Supabase) dan Upstash Redis (`REDIS_URL`) *(melewati `docker-compose.yml` sesuai konfigurasi)*.
- [x] Update `shared/blueprint.schema.json` & `docs/BLUEPRINT_SPEC.md` (termasuk modul baru `CODE_EDITOR_WINDOW`) dan sinkronkan 100% ke `packages/remotion/src/schema.ts` (Zod) & `apps/api/app/schemas/blueprint.py` (Pydantic v2).
- [x] Setup `StorageProvider` lokal (`./local_storage`) yang bisa diakses via `http://localhost:8000/storage`.

## Wave 1: Core Web, Auth Google, Motion Engine & Render Lokal
- [x] Bangun 9 *Scene Modules* di `packages/remotion` (termasuk `DEVICE_CAMERA_INTRO`, `PHONE_MOCKUP_STAGE`, `SYNCED_LYRICS_VIEW`, `VINYL_TURNTABLE`, `RIBBON_PATH_TYPOGRAPHY`, `MUSIC_PLAYER_OUTRO`, `PHOTO_VELOCITY_CUT`, `KINETIC_TYPO_SOLO`, dan `CODE_EDITOR_WINDOW`) + effect primitives (`CameraRig`, `TransitionWrapper`, `KineticText`).
- [x] Buat 5 template seed Golden JSON mengikuti video referensi di `contoh video/` (`negoro-angin.golden.json`, `jedag-jedug.golden.json`, `jj-timur-su-panas.golden.json`, `lirik-vscode.golden.json`, `lirik-video.golden.json`) beserta aset & audio lokal di `packages/remotion/public/defaults/`.
- [x] Setup database PostgreSQL + migrasi Alembic di `apps/api` sesuai `docs/DATABASE_SCHEMA.md` (8 tabel + `seed.py` Golden JSON Store + REST API Store, Library, Assets, dan Projects).
- [x] Implementasi Autentikasi (**Login Google via Supabase** + verifikasi JWT + `dev-login` development + guard `get_current_user` & `require_premium_user` di FastAPI).
- [x] Bangun halaman publik di `apps/web`: `/` (Homepage dengan live `@remotion/player`), `/store` + `/store/[slug]`, `/pricing`, `/login` & `/register` (Supabase Google Auth + dev quick login).
- [x] Bangun halaman `/dashboard` dan `/studio/[projectId]` (Dark Workspace 3 kolom) dengan `@remotion/player` live (`MasterComposition`) + panel edit slot dinamis (foto, teks/lirik/kode, aset/frame HP/warna, audio) secara real-time.
- [x] Bangun `apps/render-worker` (BullMQ + `@remotion/renderer` + cached `@remotion/bundler`) + endpoint render FastAPI (`POST /api/renders`, `GET /api/renders/{id}`, `GET /api/renders/history`, `PATCH /internal/renders/{id}/status` dengan proteksi & auto-refund kuota) + integrasi progress bar & tombol **Export / Download MP4 60fps** di `/studio/[projectId]` & `/dashboard`.

## Wave 2: Sistem Store, Kuota & Monetisasi (Mock -> Sandbox)
- [x] Implementasi `PaymentProvider` abstrak (`MockPaymentProvider` mode `PAYMENT_DRIVER=mock`) + endpoint `POST /api/checkout/template`, `POST /api/checkout/premium`, `POST /api/checkout/quota`, `POST /api/dev/mock-pay/{transaction_id}`, dan `POST /api/webhooks/payment`.
- [x] Pasang proteksi kepemilikan template (`user_templates`) di `/api/projects` & `/studio/[projectId]`, pemotongan kuota render atomik, dan auto-refund kuota idempoten jika render gagal.
- [x] Bangun modal checkout QRIS mock di `/store`, `/store/[slug]`, & `/pricing` serta halaman `/billing` (status paket, sisa kuota AI & Render, Top-Up kuota, dan tabel riwayat transaksi).
- [ ] Uji coba integrasi Midtrans/Xendit Sandbox (opsional sebelum deploy).

## Wave 3: AI Studio (Link TikTok + Prompt + Custom Asset Upload)
- [x] Bangun endpoint `POST /api/assets/upload` + UI Dropzone Multi-File Upload Aset di `/create` dengan tag role (`DEVICE_FRAME`, `HERO_PHOTO`, `STICKER`, `LOGO`, `BACKGROUND`, `AUDIO_TRACK`).
- [x] Bangun service Python `tiktok_scraper.py` (`yt-dlp` + dukungan file lokal) dan `audio_analyzer.py` (`FFmpeg` + `PySceneDetect` + `librosa`).
- [x] Bangun `gemini_ai.py` (Google GenAI SDK Structured Output + 9 Scene Modules + 1–2 Golden Examples relevan + Pydantic auto-repair loop maks 2x + auto-binding aset user) berjalan async lewat ARQ Redis worker (`app.workers.ai_worker`).
- [x] Bangun halaman `/create` (khusus `PREMIUM`, paywall elegan ke `/pricing` untuk `FREE`) dengan mode Link TikTok, Prompt (beserta Storyboard editable), Hybrid, & Live Pipeline Progress Tracker.
- [x] Pasang *auto-cleanup* file `temp_scrape/` di blok `finally` + cron ARQ pembersih MP4 kedaluwarsa (>48 jam) + auto-refund `ai_quota_left` jika job gagal.

## Wave 4: Persiapan Produksi / Hosting
- [ ] Ganti `.env` ke Cloudflare R2, PostgreSQL Cloud, Redis, dan Midtrans/Xendit Production.
- [ ] Buat `Dockerfile` untuk `apps/api` dan `apps/render-worker`, lalu deploy `apps/web` ke Vercel.