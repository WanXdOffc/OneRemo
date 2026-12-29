# OneRemo Backend REST API Specification

Base URL (Local Development): `http://localhost:8000`  
Interactive Swagger UI: `http://localhost:8000/docs`  
OpenAPI JSON Schema: `http://localhost:8000/openapi.json`

Semua endpoint privat membutuhkan header autentikasi:
```http
Authorization: Bearer <access_token>
```

---

## 1. RemBG & Sticker Cutout API

Endpoint ini mengubah foto/gambar menjadi PNG transparan (RGBA) menggunakan `rembg` (`u2netp`, dengan fallback Pillow RGBA aman bila model belum terunduh) dan menyimpannya di `local_storage/uploads/cutouts/<uuid>.png` yang disajikan via static CORS route `/storage/uploads/cutouts/...`.

### `POST /api/rembg`
- **Auth:** Wajib (`Bearer JWT`)
- **Content-Type:** `multipart/form-data`
- **Request Fields** *(kirim salah satu dari 3 input berikut)*:
  - `file` (`UploadFile`, opsional): Upload gambar langsung (JPG/PNG/WEBP, maks 50 MB).
  - `asset_id` (`UUID`, opsional): ID aset gambar milik user dari tabel `user_assets`. Jika diberikan, kolom `user_assets.cutout_url` ikut diperbarui otomatis.
  - `image_url` (`string`, opsional): URL lokal `/storage/...` atau `/defaults/...` (misalnya foto default template di Studio Editor). Jika cocok dengan `public_url` milik user, `user_assets.cutout_url` ikut diperbarui.
- **Response `200 OK` (`RembgResponse`)**:
```json
{
  "cutout_url": "http://localhost:8000/storage/uploads/cutouts/6b8c4e10-xxxx-xxxx-xxxx-xxxxxxxxxxxx.png",
  "storage_key": "uploads/cutouts/6b8c4e10-xxxx-xxxx-xxxx-xxxxxxxxxxxx.png",
  "engine": "rembg:u2netp",
  "width": 1080,
  "height": 1350,
  "asset_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6"
}
```
- **Contoh cURL (upload file langsung):**
```bash
curl -X POST http://localhost:8000/api/rembg \
  -H "Authorization: Bearer <JWT>" \
  -F "file=@portrait.jpg"
```
- **Contoh cURL (potong dari URL foto default Studio):**
```bash
curl -X POST http://localhost:8000/api/rembg \
  -H "Authorization: Bearer <JWT>" \
  -F "image_url=/defaults/jedag-jedug/photo-1.png"
```

### `POST /api/assets/{asset_id}/remove-bg`
- **Auth:** Wajib (`Bearer JWT`, hanya pemilik aset)
- **Path Param:** `asset_id` (`UUID`)
- **Deskripsi:** Menjalankan `rembg` pada aset gambar yang sudah tersimpan di `user_assets`, menyimpan file PNG transparan ke `local_storage/uploads/cutouts/<uuid>.png`, dan memperbarui `cutout_url`.
- **Response `200 OK` (`UserAssetResponse`)**:
```json
{
  "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "user_id": "11111111-2222-3333-4444-555555555555",
  "file_type": "IMAGE",
  "role": "HERO_PHOTO",
  "original_name": "portrait.jpg",
  "storage_key": "uploads/11111111-.../3fa85f64-....jpg",
  "public_url": "http://localhost:8000/storage/uploads/11111111-.../3fa85f64-....jpg",
  "cutout_url": "http://localhost:8000/storage/uploads/cutouts/9f1a2b3c-....png",
  "width": 1080,
  "height": 1920,
  "created_at": "2026-12-29T00:00:00Z"
}
```

### `POST /api/assets/upload`
- **Auth:** Wajib (`Bearer JWT`)
- **Content-Type:** `multipart/form-data`
- **Form Fields:**
  - `file` (`UploadFile`, wajib): Gambar, video, atau audio (maks 50 MB).
  - `role` (`AssetRole`, wajib): `HERO_PHOTO` | `DEVICE_FRAME` | `STICKER` | `LOGO` | `BACKGROUND` | `AUDIO_TRACK` | `OTHER`.
  - `auto_cutout` (`boolean`, default `false`): Jika `true` dan file berupa gambar non-SVG, backend langsung menjalankan `rembg` saat upload dan mengisi `cutout_url`.
- **Response `201 Created` (`UserAssetResponse`)**

### `GET /api/assets`
- **Auth:** Wajib (`Bearer JWT`)
- **Response `200 OK`:** Daftar seluruh `UserAssetResponse` milik user (terurut terbaru).

---

## 2. Authentication

| Method | Endpoint | Auth | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/google` | Publik | Tukar `supabase_access_token` (Google OAuth) menjadi JWT OneRemo. |
| `POST` | `/api/auth/dev-login` | Publik (`ENV=development`) | Quick login dev dengan pilihan paket `FREE` / `PREMIUM`. |
| `GET` | `/api/auth/me` | Bearer | Profil user aktif beserta sisa kuota AI & Render. |

---

## 3. Store, Leaderboard & Library

| Method | Endpoint | Auth | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/store/templates` | Publik | Katalog Store dengan filter `category`, `q`, `sort`, `limit` + agregasi `purchase_count`. |
| `GET` | `/api/store/templates/{slug}` | Publik | Detail template termasuk `blueprint_json`. |
| `GET` | `/api/leaderboard` | Publik | Papan skor `top_templates` terlaris & `top_creators` aktif. |
| `GET` | `/api/library/templates` | Bearer | Daftar template milik user (dari Store & hasil AI). |

---

## 4. Studio Projects & MP4 Rendering

| Method | Endpoint | Auth | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/projects` | Bearer | Buat proyek Studio dari template yang dimiliki user. |
| `GET` | `/api/projects` | Bearer | Daftar seluruh proyek Studio milik user. |
| `GET` | `/api/projects/{id}` | Bearer | Detail proyek (`custom_props_json` termasuk `photos`, `cutouts`, `texts`, `globalFx`, `sceneOverrides`). |
| `PATCH` | `/api/projects/{id}` | Bearer | Simpan perubahan `title` dan `custom_props_json` secara live. |
| `POST` | `/api/renders` | Bearer | Antrekan job render H.264 MP4 60fps ke Redis BullMQ (memotong 1 kuota render; refund otomatis bila `FAILED`). |
| `GET` | `/api/renders/{id}` | Bearer | Status & `progress_percent` render + `output_mp4_url` bila selesai. |
| `GET` | `/api/renders/history` | Bearer | Riwayat seluruh render MP4 user. |

---

## 5. AI Template Studio & Motion Recipe Memory (`PREMIUM`)

| Method | Endpoint | Auth | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/ai/storyboard` | Premium | Hasilkan draf storyboard terstruktur untuk mode Prompt / Hybrid. |
| `POST` | `/api/ai/generate` | Premium | Jalankan pipeline ARQ async (`SCRAPING` → `ANALYZING` → `PASS 1 Vision` → *Auto-Cutout `rembg` jika `usesSubjectCutouts`* → `pgvector Recall` → `PASS 2 Synthesis`). |
| `GET` | `/api/ai/jobs/{id}` | Premium | Pantau status job AI (`QUEUED` → `DONE` / `FAILED`), `recalled_recipe_ids`, `used_freeform_canvas`, dan `project_id`. |
| `GET` | `/api/recipes/memory` | Bearer | Daftar resep motion terverifikasi di `ai_motion_recipes` (`pgvector`). |
| `POST` | `/api/projects/{id}/recipe-feedback` | Bearer | Beri rating `UP`, `DOWN`, atau `SAVE_STYLE` (sanitasi URL pribadi otomatis sebelum disimpan ke memori AI). |

---

## 6. Billing & Checkout

| Method | Endpoint | Auth | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/billing/summary` | Bearer | Status paket, sisa kuota, paket top-up, dan riwayat transaksi. |
| `POST` | `/api/checkout/template` | Bearer | Beli template satuan (+ bonus 5 kuota render). |
| `POST` | `/api/checkout/premium` | Bearer | Upgrade ke `PREMIUM` (30 hari, 30 kuota AI, +50 kuota render). |
| `POST` | `/api/checkout/quota` | Bearer | Top-up kuota render tambahan. |
| `POST` | `/api/dev/mock-pay/{transaction_id}` | Bearer (`PAYMENT_DRIVER=mock`) | Simulasikan pelunasan pembayaran lokal. |
