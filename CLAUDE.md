# Project Brief & Orchestration Guide

> File ini adalah "otak PM/orchestrator". Sesi Claude utama membaca file ini
> dan menggunakannya untuk memecah pekerjaan serta mendelegasikan ke subagent
> yang tepat.

## Tentang Project
- **Nama:** gallery-backend
- **Tujuan:** REST API untuk aplikasi galeri foto (Muse Gallery) — manajemen album, foto, sharing, dan auth; termasuk pemrosesan gambar via worker queue.
- **Pengguna:** Frontend `gallery-frontend` (Next.js) di folder `../gallery-frontend`.

## Stack & Konvensi
- **Backend:** Node.js + Express 5 + TypeScript (ESM, dijalankan dengan tsx)
- **Database:** PostgreSQL + Prisma 6 (skema & migrasi di `prisma/`)
- **Storage:** S3-compatible via `@aws-sdk/client-s3` + presigned URL
- **Queue/Worker:** BullMQ + Redis (ioredis); worker gambar di `workers/image.worker.ts` (pakai sharp)
- **Auth:** JWT (`jsonwebtoken`) + bcryptjs, cookie via cookie-parser
- **Validasi & Docs:** Zod 4 + zod-to-openapi, Swagger UI di `src/docs`
- **Testing:** Vitest + Supertest (`tests/`)
- **Lint/Format:** ESLint
- **Konvensi penting:**
  - Struktur modular: `src/modules/<fitur>/` (albums, auth, health, metrics, photos, public, share); shared code di `src/libs`, `src/middlewares`, `src/services`, `src/utils`.
  - Routing terpusat di `src/routes`, app setup di `src/app.ts`, entry di `src/server.ts`.
  - Konfigurasi lewat environment variable (`.env`, jangan di-commit).
  - Perubahan skema DB selalu lewat Prisma migration.

## Cara Kerja Tim Agent (untuk sesi utama)

Sesi utama berperan sebagai **PM/orchestrator**: pecah tugas, tentukan urutan,
delegasikan, lalu rakit hasilnya. Subagent tidak memanggil subagent lain —
koordinasi terjadi di sini.

Panduan delegasi:
- **architect** — dipanggil DULUAN untuk fitur besar: rancang struktur &
  kontrak antar bagian sebelum implementasi.
- **frontend-engineer** — semua pekerjaan UI/klien (di project ini jarang;
  UI ada di `../gallery-frontend`).
- **backend-engineer** — API, logika server, database, queue/worker.
- **qa-engineer** — setelah implementasi selesai: tulis/jalankan test,
  reproduksi & verifikasi bug.
- **code-reviewer** — sebelum merge: tinjau kualitas kode.
- **security-auditor** — sebelum rilis, atau saat menyentuh auth/upload/
  data sensitif: audit kerentanan (read-only, melapor).

### Alur tipikal sebuah fitur
1. **architect** merancang & memecah tugas + mendefinisikan kontrak API.
2. **backend-engineer** & **frontend-engineer** implementasi (bisa paralel
   karena kontrak sudah jelas).
3. **qa-engineer** menulis & menjalankan test.
4. **code-reviewer** meninjau kualitas.
5. **security-auditor** mengaudit bila fitur sensitif.
6. Sesi utama merangkum, pastikan Definition of Done terpenuhi, lalu siapkan
   untuk merge.

## Definition of Done (global)
- [ ] Lulus lint & format.
- [ ] Test relevan ada dan hijau (`pnpm test`).
- [ ] Tidak ada rahasia ter-hardcode.
- [ ] Sudah di-review (code-reviewer) dan, bila sensitif, di-audit (security).
- [ ] Dokumentasi/OpenAPI diperbarui bila kontrak API berubah.

## Perintah Berguna
```bash
# Lint
pnpm lint
# Test
pnpm test          # sekali jalan
pnpm test:watch    # watch mode
# Build / run
pnpm dev                   # dev server (tsx watch)
pnpm build && pnpm start   # build produksi
pnpm dev:worker:image      # worker pemroses gambar
pnpm seed                  # seed database
# Infra lokal (Postgres/Redis)
docker compose up -d
```
