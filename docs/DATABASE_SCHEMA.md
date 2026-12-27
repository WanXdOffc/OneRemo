# Database Schema (PostgreSQL)

Semua Primary Key menggunakan `UUID` (v4). Semua timestamp menggunakan `TIMESTAMPTZ` (UTC).

## 1. `users`
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | UUID PK | ID unik user |
| `email` | VARCHAR(255) UNIQUE | Email utama |
| `name` | VARCHAR(120) | Nama tampilan |
| `avatar_url` | TEXT NULL | Foto profil Google |
| `google_id` | VARCHAR(255) UNIQUE NULL | Sub ID dari Google OAuth |
| `role` | ENUM(`USER`, `ADMIN`) | Default `USER` |
| `plan` | ENUM(`FREE`, `PREMIUM`) | Default `FREE` |
| `plan_expires_at` | TIMESTAMPTZ NULL | Masa aktif Premium |
| `ai_quota_left` | INT | Default `0` (Premium: `30`) |
| `render_quota_left` | INT | Default `0` |
| `created_at` | TIMESTAMPTZ | Auto |

## 2. `user_assets`
Menyimpan aset yang diupload user (gambar HP, foto subjek, stiker, logo, audio) baik untuk input AI maupun edit di Studio.
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | UUID PK | ID aset (direferensikan di Blueprint JSON) |
| `user_id` | UUID FK -> `users.id` | Pemilik aset |
| `file_type` | ENUM(`IMAGE`, `VIDEO`, `AUDIO`) | Tipe media |
| `role` | ENUM(`HERO_PHOTO`, `DEVICE_FRAME`, `STICKER`, `BACKGROUND`, `LOGO`, `AUDIO_TRACK`) | Petunjuk semantik untuk AI |
| `original_name` | VARCHAR(255) | Nama file asli |
| `storage_key` | TEXT | Path lokal atau R2 key |
| `public_url` | TEXT | URL akses untuk Remotion Player & Worker |
| `width` / `height` | INT NULL | Dimensi gambar/video |
| `created_at` | TIMESTAMPTZ | Auto |

## 3. `templates`
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | UUID PK | ID template |
| `slug` | VARCHAR(120) UNIQUE | URL-friendly slug (misal `negoro-angin`) |
| `creator_id` | UUID FK -> `users.id` | Admin (Store) atau User (AI) |
| `title` | VARCHAR(160) | Nama template |
| `description` | TEXT | Deskripsi singkat |
| `category` | ENUM(`LYRICS`, `SHOWCASE`, `VELOCITY`, `MINIMALIST`, `PROMO`) | Kategori katalog |
| `source_type` | ENUM(`STORE`, `AI_TIKTOK`, `AI_PROMPT`, `AI_HYBRID`) | Asal pembuatan |
| `is_public_store` | BOOLEAN | `true` jika dijual di `/store` |
| `price_idr` | INT | Harga satuan (0 jika khusus AI pribadi) |
| `preview_video_url` | TEXT NULL | Video preview pendek untuk katalog |
| `thumbnail_url` | TEXT NULL | Thumbnail katalog |
| `blueprint_json` | JSONB | Skema valid sesuai `BLUEPRINT_SPEC.md` |
| `created_at` | TIMESTAMPTZ | Auto |

## 4. `user_templates`
Relasi kepemilikan template (agar user `FREE` yang beli template atau user `PREMIUM` yang generate AI punya akses permanen).
- `id` (UUID PK), `user_id` (FK), `template_id` (FK), `acquired_via` ENUM(`PURCHASED`, `AI_GENERATED`, `ADMIN_GRANT`), `created_at`.
- Unique constraint: `(user_id, template_id)`.

## 5. `projects`
Instansi editan user di halaman `/studio/[projectId]`.
- `id` (UUID PK), `user_id` (FK), `template_id` (FK), `title` (VARCHAR), `custom_props_json` (JSONB — menimpa nilai `slots` di `blueprint_json`), `updated_at`, `created_at`.

## 6. `ai_jobs`
- `id` (UUID PK), `user_id` (FK), `mode` ENUM(`TIKTOK_URL`, `PROMPT`, `HYBRID`), `tiktok_url` (TEXT NULL), `prompt_text` (TEXT NULL), `attached_asset_ids` (JSONB array of UUID), `storyboard_json` (JSONB NULL), `status` ENUM(`QUEUED`, `SCRAPING`, `ANALYZING`, `GENERATING`, `DONE`, `FAILED`), `result_template_id` (UUID FK NULL), `error_message` (TEXT NULL), `created_at`, `completed_at`.

## 7. `render_jobs`
- `id` (UUID PK), `user_id` (FK), `project_id` (FK), `status` ENUM(`QUEUED`, `RENDERING`, `UPLOADING`, `DONE`, `FAILED`, `CANCELLED`), `progress_percent` (INT, 0–100), `output_mp4_url` (TEXT NULL), `error_message` (TEXT NULL), `expires_at` (TIMESTAMPTZ NULL), `created_at`.

## 8. `transactions`
- `id` (UUID PK), `user_id` (FK), `item_type` ENUM(`TEMPLATE`, `PREMIUM_SUB`, `RENDER_QUOTA`), `template_id` (UUID FK NULL), `amount_idr` (INT), `status` ENUM(`PENDING`, `PAID`, `EXPIRED`, `FAILED`), `payment_provider` (VARCHAR), `payment_ref` (VARCHAR UNIQUE), `created_at`, `paid_at`.