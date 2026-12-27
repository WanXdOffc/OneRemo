# System Architecture (Opsi B: Next.js + FastAPI + Remotion Worker)

## 1. Struktur Monorepo
```text
root/
├── .agent/rules/project-rules.md
├── docs/                         # PRD, ARCHITECTURE, DATABASE_SCHEMA, BLUEPRINT_SPEC, DESIGN_SYSTEM, ROADMAP
├── shared/blueprint.schema.json  # JSON Schema patokan Pydantic & Zod
├── packages/remotion/            # Shared Remotion MasterComposition, scenes, effects, schema.ts
├── apps/
│   ├── web/                      # Next.js App Router (Port 3000)
│   ├── api/                      # Python FastAPI (Port 8000)
│   └── render-worker/            # Node.js BullMQ + @remotion/renderer
├── local_storage/                # Penyimpanan lokal (uploads/, renders/, temp_scrape/)
├── docker-compose.yml            # PostgreSQL (:5432) + Redis (:6379)
└── .env.example
```

## 2. Alur Data Utama

### A. Pipeline AI Generate (TikTok Link + Prompt + Custom Assets)
1. Frontend mengunggah aset kustom user (misal gambar HP, foto, stiker) ke `POST /api/assets/upload` -> mendapat daftar `{ asset_id, role, url }`.
2. Frontend mengirim request ke `POST /api/ai/generate` berisi `{ mode, tiktok_url?, prompt?, assets[] }`.
3. FastAPI memvalidasi status `PREMIUM` & `ai_quota_left > 0`, membuat record `ai_jobs`, dan mendorong job ke Redis Queue (ARQ).
4. **Worker Python** menjalankan pipeline:
   - *(Jika ada `tiktok_url`)*: Unduh video bersih via `yt-dlp` ke `local_storage/temp_scrape/`.
   - Jalankan `FFmpeg` + `PySceneDetect` untuk daftar *exact scene cut timestamps* (dalam detik & frame 60fps).
   - Jalankan `librosa` pada track audio untuk mengekstrak *beat timestamps* dan BPM.
   - Kirim video referensi (jika ada) + data timestamp beat/scene + prompt user + daftar `assets[]` + ringkasan katalog komponen (`BLUEPRINT_SPEC`) + 1–2 *Golden Example JSON* ke **Gemini API (Structured Output)**.
   - Validasi output JSON menggunakan **Pydantic**. Jika invalid, lakukan auto-repair loop maksimal 2x.
   - Hapus file `temp_scrape/`, simpan Blueprint JSON ke tabel `templates` & `user_templates`, buat `project` awal, lalu ubah status job menjadi `DONE`.

### B. Pipeline Render MP4 60fps
1. Di `/studio/[projectId]`, user klik **Export MP4** -> `POST /api/renders`.
2. FastAPI cek kepemilikan template & `render_quota_left > 0`, potong kuota sementara, buat record `render_jobs` (`QUEUED`), kirim payload `{ render_job_id, blueprint_json, custom_props_json }` ke Redis BullMQ queue (`remotion-render`).
3. **Render Worker (`apps/render-worker`)** mengambil job, memanggil `@remotion/renderer` menggunakan `packages/remotion`, melaporkan progress ke FastAPI (`PATCH /internal/renders/{id}/progress`), lalu menyimpan MP4 ke `StorageProvider` (`local_storage/renders/` saat dev).
4. Jika gagal, FastAPI otomatis mengembalikan kuota user (`refund_quota`).

## 3. Kontrak Endpoint API Utama (`apps/api`)
- **Auth:** `POST /api/auth/google`, `GET /api/auth/me`
- **Store & Library:** `GET /api/store/templates`, `GET /api/store/templates/{id}`, `GET /api/library/templates`
- **Assets:** `POST /api/assets/upload` (multipart: file + `role` enum)
- **Projects (Studio):** `POST /api/projects`, `GET /api/projects/{id}`, `PATCH /api/projects/{id}`
- **AI Studio (Premium Only):** `POST /api/ai/storyboard`, `POST /api/ai/generate`, `GET /api/ai/jobs/{id}`
- **Render:** `POST /api/renders`, `GET /api/renders/{id}`, `GET /api/renders/history`
- **Billing & Payment:** `POST /api/checkout/template`, `POST /api/checkout/premium`, `POST /api/checkout/quota`, `POST /api/webhooks/payment`, *(Dev Only)* `POST /api/dev/mock-pay/{transaction_id}`

## 4. Konfigurasi Switch Lokal vs Cloud (`.env`)
- `STORAGE_DRIVER=local` (`local` | `r2`)
- `PAYMENT_DRIVER=mock` (`mock` | `midtrans` | `xendit`)
- `PUBLIC_STORAGE_BASE_URL=http://localhost:8000/storage`