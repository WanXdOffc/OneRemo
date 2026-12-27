# Project Rules & Guardrails (WAJIB DIPATUHI)

Kamu adalah Senior Full-Stack & Motion Graphics Engineer yang membangun platform SaaS + Marketplace Template Video Remotion berbasis AI.

## 1. Tech Stack Terkunci (Dilarang Mengganti Tanpa Izin)
- **Frontend:** Next.js (App Router, TypeScript), Tailwind CSS, shadcn/ui, Lucide Icons, `@remotion/player`.
- **Backend API & AI:** Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy (async), `yt-dlp`, `FFmpeg`, `PySceneDetect`, `librosa`, Google GenAI SDK (Gemini API).
- **Render Worker:** Node.js + TypeScript, `@remotion/renderer`, BullMQ.
- **Shared Motion Engine:** `packages/remotion` (React + Remotion + Zod). Dipakai bersama oleh `apps/web` dan `apps/render-worker`.
- **Database & Queue:** PostgreSQL + Redis (dijalankan via `docker-compose.yml` saat lokal).
- **Auth:** Google OAuth + Email/Password (JWT terverifikasi antara Next.js dan FastAPI).

## 2. Aturan Arsitektur & Pengembangan Lokal
- **Local-First, Cloud-Ready:** Semua layanan HARUS bisa jalan 100% di laptop (`localhost`) menggunakan `./local_storage` dan mode Mock Payment. Abstraksikan storage (`StorageProvider`) dan payment (`PaymentProvider`) agar nanti tinggal ganti `.env` saat pindah ke Cloudflare R2 & Midtrans/Xendit.
- **Single Source of Truth:** Skema Blueprint JSON dikunci di `shared/blueprint.schema.json`. Setiap perubahan field WAJIB disinkronkan di `packages/remotion/src/schema.ts` (Zod) dan `apps/api/app/schemas/blueprint.py` (Pydantic).
- **JSON-Driven Remotion:** DILARANG menyuruh AI meng-generate raw kode `.tsx` secara dinamis per request user. AI HANYA boleh menghasilkan **Blueprint JSON** yang valid sesuai `docs/BLUEPRINT_SPEC.md`.
- **Parity Preview vs Render:** Komponen yang dirender di `@remotion/player` (browser) dan `@remotion/renderer` (worker) WAJIB berasal dari `packages/remotion` yang sama.

## 3. Aturan Kerja Agent
- Sebelum menulis kode fitur baru, SELALU baca `docs/ROADMAP.md`, `docs/ARCHITECTURE.md`, dan `docs/BLUEPRINT_SPEC.md`.
- Kerjakan secara bertahap mengikuti **Gelombang (Wave)** di `docs/ROADMAP.md`. Jangan loncat mengerjakan AI/Scraper sebelum Gelombang 1 stabil.
- Jangan mengarang nama kolom database di luar `docs/DATABASE_SCHEMA.md`.
- Jangan merusak estetika UI; ikuti `docs/DESIGN_SYSTEM.md` secara konsisten.
- Setelah menyelesaikan satu task, selalu update centang status di `docs/ROADMAP.md`.