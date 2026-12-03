# Panduan Prompt AI Sequential: Implementasi Full Enterprise Roadmap FLOP

Dokumen ini berisi rangkaian prompt AI *end-to-end* yang dijalankan **satu per satu secara berurutan** (Tahap A hingga Tahap R) di **Hydrogen** (atau AI Coding Agent lainnya) untuk memenuhi **seluruh cakupan *Enterprise Integration Roadmap FLOP - Kelompok 04***—mulai dari Fase 0 hingga Fase 3, **Idempotency 4 Lapis**, **multi-rail payment**, **API B2B**, **ArusModal (UU PDP)**, hingga **19 halaman frontend** yang selaras dengan desain Figma.

---

## Ringkasan Pemetaan Cakupan Full Roadmap (Fase 0 – Fase 3)

| Fase Roadmap | Komponen Wajib yang Dibangun | Tahap Prompt |
|---|---|---|
| **Fondasi & Desain** | Scope penuh semua aktor, Monorepo + Docker infra lengkap, Kontrak REST `/v1` + Event Schema, PostgreSQL Ledger + Analytics DB | Tahap A – D |
| **Fase 0** | Kong API Gateway (JWT, rate limit, versioning `/v1`), RFC 7807 (`application/problem+json`), `X-Correlation-ID`, PII Masking, KYC Adapter | Tahap E |
| **Fase 1** | NestJS Payment Orchestrator, Explicit State Machine (`PROCESSING`, `PENDING_BANK`, `SUCCESS`, `FAILED`), **Idempotency Lapis 1 (Redis `SET NX`) & Lapis 2 (PostgreSQL)**, **Lapis 3 (Adapter Bank/ACL + Circuit Breaker + `external_ref_id`)**, BI-FAST, QRIS, VA, Top-Up E-Wallet, **Inquiry Worker** | Tahap F – G |
| **Fase 2** | Transactional Outbox & Outbox Relay, Apache Kafka, **Idempotency Lapis 4 (`processed_events`)**, Consumer Notifikasi, Rekonsiliasi Otomatis (<30 menit), Agregat UMKM, **Dead Letter Queue (DLQ) + SOP Replay** | Tahap H |
| **Fase 3** | API B2B Merchant (onboarding, API key, rate limit per merchant, webhook), **ArusModal UMKM** (Consent eksplisit UU PDP terpisah, Scoring awal transparan, Adapter Mitra BPR/Pindar + SLIK OJK, Pencairan rail FLOP, VA Cicilan & Reminder H-3/H-1/Hari H) | Tahap I – J |
| **Observability & QA** | OpenTelemetry + Grafana/Jaeger tracing, Uji 4-Layer Idempotency, Chaos Test (Redis mati, Bank timeout `202`, Kafka duplikat, DLQ replay) | Tahap K – L |
| **Frontend (19 Halaman)** | Portal Individu/UMKM, 4 Payment Rails, ArusModal + UU PDP Consent, Portal Merchant B2B, Portal Mitra BPR/Pindar, Portal Ops Finance & CS/SRE | Tahap M – P |
| **E2E, CI/CD & Demo** | Uji E2E 19 halaman, SQL consistency audit, GitHub Actions CI/CD, Diagram Mermaid As-Is/To-Be, Skrip Demo Presentasi | Tahap Q – R |

---

## Peta 19 Halaman Frontend (Selaras Desain Figma & Roadmap)

| No | Modul / Aktor | Nama Halaman (`flop-client`) | Route |
|---|---|---|---|
| 1 | Publik & Auth | Landing & Portal Role Switcher | `/` |
| 2 | Publik & Auth | Login & Register (JWT Auth + Quick Demo Role) | `/login` |
| 3 | Pengguna | Profil & Verifikasi KYC (Vendor KYC Adapter) | `/kyc` |
| 4 | Individu / UMKM | Dashboard Utama (Saldo Wallet, Quick Menu, Ringkasan Mutasi) | `/dashboard` |
| 5 | Pembayaran | Transfer Internal & Antarbank (BI-FAST + Idempotency) | `/payments/transfer` |
| 6 | Pembayaran | QRIS (Bayar QRIS & Generate QR Merchant UMKM) | `/payments/qris` |
| 7 | Pembayaran | Virtual Account (Generate VA & Bayar VA) | `/payments/va` |
| 8 | Pembayaran | Top-Up E-Wallet (Adapter Simulator) | `/payments/ewallet` |
| 9 | Pembayaran | Hasil Transaksi & Status Inquiry (`201 SUCCESS`, `202 PENDING_BANK`, RFC 7807) | `/payments/result/:id` |
| 10 | Pembayaran | Riwayat Transaksi & Detail Struk (Pagination + Correlation-ID) | `/history` |
| 11 | ArusModal UMKM | ArusModal Overview & Cek Eligibilitas (Syarat >= 3 Bulan & Agregat Usaha) | `/arusmodal` |
| 12 | ArusModal UMKM | Pusat Consent Eksplisit & UU PDP (Persetujuan Terpisah, Retensi, Revoke) | `/arusmodal/consent` |
| 13 | ArusModal UMKM | Form Pengajuan Pembiayaan & Skor Awal Transparan | `/arusmodal/apply` |
| 14 | ArusModal UMKM | Tracking Pengajuan, Pencairan & Jadwal VA Cicilan (Reminder H-3/H-1/H) | `/arusmodal/applications/:id` |
| 15 | Merchant B2B | Portal Merchant B2B (Onboarding, API Key/OAuth2, Rate Limit, Webhook) | `/b2b/portal` |
| 16 | Merchant B2B | B2B API Sandbox & OpenAPI `/v1` Explorer | `/b2b/sandbox` |
| 17 | Mitra BPR/Pindar | Portal Mitra Berizin OJK (Review Data Ber-Consent, Cek SLIK, Approval & Disburse) | `/partner/arusmodal` |
| 18 | Ops Finance | Dashboard Rekonsiliasi Otomatis (<30 Menit), Audit Ledger & Arsip CSV | `/ops/reconciliation` |
| 19 | Ops CS & SRE | Console Pelacakan `X-Correlation-ID`, Inquiry Worker & Kafka DLQ Replay | `/ops/observability` |

---

## Aturan Eksekusi Prompt
1. **Jalankan secara berurutan** dari Prompt 0, lalu Tahap A hingga Tahap R.
2. **Jangan melompati verifikasi** (*Definition of Done*) di setiap tahap agar tidak menumpuk error lintas layanan (Kong, Redis, PostgreSQL, Kafka, Frontend).
3. Simpan **Prompt 0** sebagai *System Instructions / Project Context* di Hydrogen.

---

## Prompt 0: Master Context (Aturan Arsitektur Full Enterprise FLOP)
*Jalankan prompt ini pertama kali sebelum membuat file apa pun.*

```text
Kamu adalah Principal Enterprise Architect & Full-Stack Engineer yang membangun implementasi Full Enterprise Roadmap untuk FLOP (Financial Link Operation Platform — Kelompok 04).

Pahami dan patuhi seluruh prinsip arsitektur To-Be berikut di setiap tahap pengerjaan:
1. Lima Prinsip Arsitektur To-Be:
   - API-First: Semua trafik dari Client & Merchant API masuk melalui Kong API Gateway berversi `/api/v1` (JWT/OAuth2, rate limit per user & merchant, standarisasi header).
   - Idempotency 4 Lapis:
     * Lapis 1 (Redis): `SET NX` lock `IN_PROGRESS` (short lease), SHA-256 hash payload kanonik, replay response `COMPLETED` minimal 24 jam.
     * Lapis 2 (PostgreSQL): Tabel `idempotency_records` (actor, endpoint, key, hash, status, response) + unique constraint sebagai perlindungan permanen & fallback jika Redis tidak tersedia.
     * Lapis 3 (Adapter Bank/ACL): `external_ref_id` deterministik, status `PENDING_BANK` (HTTP `202 Accepted` saat bank timeout), diselesaikan oleh `Inquiry Worker`.
     * Lapis 4 (Kafka Consumer): Tabel `processed_events` dengan unique `event_id` dalam transaksi lokal agar pesan at-least-once tidak menggandakan efek database.
   - Ledger ACID: PostgreSQL menyimpan saldo & `ledger_entries` (double-entry DEBIT/CREDIT) dengan row locking (`SELECT ... FOR UPDATE`). Nominal integer IDR tanpa floating point.
   - Event-Driven Asinkron: Efek samping (notifikasi, rekonsiliasi otomatis, agregat UMKM) dipisahkan via Transactional Outbox -> Outbox Relay -> Apache Kafka + Dead Letter Queue (DLQ) dengan SOP replay.
   - Anti-Corruption Layer (ACL): Semua integrasi eksternal (Bank/BI-FAST, QRIS, VA, E-Wallet, Vendor KYC, Mitra BPR/Pindar & SLIK OJK) dibungkus Adapter + Circuit Breaker.
2. Standar Kontrak & Governance (UU PDP 27/2022 & ISO/IEC 27001):
   - Header mutasi wajib: `Authorization: Bearer <token>`, `Idempotency-Key`, `X-Correlation-ID`.
   - Error WAJIB format RFC 7807 (`application/problem+json`), tanpa stack trace & tanpa data sensitif.
   - Response sukses menggunakan envelope `{ "success": true, "data": ..., "meta": { "correlation_id": ... } }`.
   - Masking PII (nama, NIK, nomor rekening, nomor HP) di seluruh log.
   - ArusModal: Flop BUKAN bank dan BUKAN lender. Consent ArusModal WAJIB terpisah dari consent aplikasi, eksplisit, dapat ditarik (revocation), hanya membagikan agregat kinerja usaha (bukan mutasi penuh) ke mitra BPR/pindar berizin OJK. Jangan mengarang nomor regulasi POJK/PBI.
3. Stack & Struktur:
   - Frontend (`/flop-client`): React + Vite + TypeScript + Tailwind CSS (19 halaman lengkap).
   - Backend (`/flop-payment-api`): NestJS + TypeScript + Prisma ORM.
   - Mock External Services (`/flop-external-mocks`): Simulator Bank/BI-FAST/QRIS/VA/E-Wallet, Vendor KYC, dan Mitra BPR/Pindar + SLIK OJK (mendukung mode normal, lambat, dan timeout).
   - Infrastruktur: Docker Compose (Kong, PostgreSQL Ledger, PostgreSQL Analytics, Redis, Kafka + DLQ, OpenTelemetry + Grafana/Jaeger).

Konfirmasi bahwa kamu memahami seluruh aturan ini. Jangan buat kode dulu, tunggu perintah Tahap A.
```

---

## Tahap A: Scope Penuh, Aktor, State Machine & Aturan Bisnis
**Peran:** Koordinator / Enterprise Architect  
**Target Output:** `documentation/scope-and-business-rules.md`

```text
[TAHAP A: SCOPE PENUH, AKTOR & ATURAN BISNIS ROADMAP]
Buat file `documentation/scope-and-business-rules.md` yang mencakup seluruh ruang lingkup Enterprise Roadmap FLOP (Fase 0 sampai Fase 3):
1. Daftar 6 Aktor Sistem: Individu, UMKM, Merchant B2B, Mitra BPR/Pindar Berizin OJK, Tim Internal Finance, dan Tim Internal CS/SRE.
2. Daftar Fitur Lengkap per Fase:
   - Pembayaran: Transfer Internal, Transfer Antarbank (BI-FAST), QRIS, Virtual Account (VA), Top-Up E-Wallet, Riwayat & Struk.
   - B2B: Onboarding Merchant, API Key/OAuth2, Rate Limit per Merchant, Webhook.
   - ArusModal (Fase 3): Syarat transaksi UMKM >= 3 bulan (asumsi draf), Consent terpisah UU PDP, Scoring awal transparan (volume, frekuensi, stabilitas, pola musim, laporan keuangan sederhana), SLIK OJK & keputusan kredit oleh Mitra, Pencairan via rail FLOP, VA Cicilan & Reminder (H-3, H-1, Hari H).
   - Operasional: Rekonsiliasi otomatis (<30 menit), Pelacakan `X-Correlation-ID`, DLQ Monitoring & Replay SOP.
3. Transaction State Machine Eksplisit:
   - Transisi valid: `INITIATED` -> `PROCESSING` -> `SUCCESS` | `FAILED` | `PENDING_BANK`.
   - Transisi dari `PENDING_BANK` (hanya via Inquiry Worker / Callback Bank): `PENDING_BANK` -> `SUCCESS` | `FAILED` (dengan auto-reversal ledger ke pengirim).
4. Matriks Idempotency 4 Lapis (Redis, PostgreSQL, Adapter Bank, Kafka Consumer).
5. Batas Peran Regulasi: Tegaskan bahwa Flop bukan bank dan bukan lender, serta seluruh data transaksi/saldo/mitra/SLIK adalah simulasi sandbox (bukan dana nyata dan tidak mengarang nomor POJK/PBI).
```
*Verifikasi: Pastikan state machine, 4 lapis idempotency, dan batas peran ArusModal terdokumentasi akurat.*

---

## Tahap B: Setup Monorepo & Infrastruktur Docker Full Stack
**Peran:** DevOps / Koordinator  
**Target Output:** Struktur folder, `docker-compose.yml`, `kong/kong.yml`, `.env.example`, `.gitignore`.

```text
[TAHAP B: MONOREPO & INFRASTRUKTUR DOCKER FULL STACK]
Siapkan struktur root repository `FLOP-ENTERPRISE-INTEGRATION` dan infrastruktur lokal:
1. Buat struktur folder:
   - `/flop-client` (React + Vite + TypeScript + Tailwind CSS + React Router)
   - `/flop-payment-api` (NestJS + TypeScript + Prisma)
   - `/flop-external-mocks` (Express/NestJS lightweight simulator untuk Bank BI-FAST/QRIS/VA/E-Wallet, Vendor KYC, dan Mitra BPR/Pindar + SLIK)
   - `/infra/kong` (konfigurasi deklaratif DB-less `kong.yml`)
   - `/infra/observability` (konfigurasi OpenTelemetry Collector & Jaeger/Grafana)
   - `/database` (script SQL audit & konsistensi)
   - `/documentation`
   - `/postman`
   - `/scripts` (script uji race condition & chaos testing)
2. Buat `docker-compose.yml` di root yang menjalankan seluruh layanan secara terorkestrasi dengan healthcheck:
   - `postgres-ledger` (PostgreSQL 16, port 5432, DB `flop_ledger_db`)
   - `postgres-analytics` (PostgreSQL 16, port 5433, DB `flop_analytics_db` — terpisah agar agregat UMKM & laporan tidak membebani ledger)
   - `redis` (Redis 7 Alpine, port 6379 — untuk Idempotency Lapis 1)
   - `kafka` (Apache Kafka KRaft mode tanpa Zookeeper, port 9092/29092) + `kafka-ui` (port 8080)
   - `kong` (Kong Gateway DB-less declarative mode, proxy port 8000, admin port 8001)
   - `jaeger` (All-in-one OpenTelemetry OTLP receiver, UI port 16686)
3. Buat `.env.example` di `/flop-payment-api`, `/flop-external-mocks`, dan `/flop-client` (dengan `VITE_API_BASE_URL=http://localhost:8000/api/v1` melewati Kong Gateway).
4. Buat `.gitignore` yang mengabaikan `.env`, `node_modules`, `dist`, dan log.
5. Berikan perintah terminal untuk menyalakan stack Docker dan memeriksa health seluruh container.
```
*Verifikasi: Jalankan `docker compose up -d` dan pastikan PostgreSQL (5432 & 5433), Redis (6379), Kafka (9092), Kong (8000), dan Jaeger (16686) berstatus healthy.*

---

## Tahap C: Kontrak REST API `/api/v1`, RFC 7807 & Skema Event Kafka
**Peran:** Architect & QA / Integrasi  
**Target Output:** `documentation/api-contract.md` dan `documentation/event-schemas.md`

```text
[TAHAP C: KONTRAK API LENGKAP & SKEMA EVENT KAFKA]
Buat dua dokumen kontrak tunggal:

1. `documentation/api-contract.md` (semua melewati Kong Gateway `http://localhost:8000/api/v1`):
   - Standar Header: `Authorization: Bearer <jwt>` (atau `X-API-Key` untuk B2B), `Idempotency-Key` (wajib semua endpoint mutasi), `X-Correlation-ID`.
   - Standar Response Envelope `{ success, data, meta: { correlation_id, pagination? } }` dan Error RFC 7807 (`application/problem+json`).
   - Spesifikasi lengkap Request/Response/Status Code (`200`, `201`, `202 Accepted` untuk `PENDING_BANK`, `400`, `401`, `403`, `404`, `409`, `422`, `429 Rate Limited`, `503`):
     * Health & Auth: `GET /health`, `POST /auth/login`, `POST /auth/register`, `GET /me`, `POST /kyc/verify`, `GET /users`.
     * Wallet: `GET /wallets/me`.
     * Payment Rails:
       - `POST /transfers` (mendukung `rail_type: INTERNAL | BI_FAST`, `bank_code`, `account_number`/`recipient_code`)
       - `GET /transfers/:id` & `GET /transfers?page=1&limit=20&rail_type=...`
       - `POST /qris/generate` & `POST /qris/pay`
       - `POST /va/generate` & `POST /va/pay`
       - `POST /ewallet/topup`
     * ArusModal & UU PDP Consent (Fase 3):
       - `GET /arusmodal/eligibility` (agregat 3 bulan UMKM dari Analytics DB)
       - `POST /consents`, `GET /consents/me`, `POST /consents/:id/revoke`
       - `POST /arusmodal/applications`, `GET /arusmodal/applications`, `GET /arusmodal/applications/:id`
       - `POST /arusmodal/installments/:id/pay`
     * Partner Mitra BPR/Pindar (Fase 3):
       - `GET /partner/applications`, `POST /partner/applications/:id/slik-check`, `POST /partner/applications/:id/decision` (APPROVE/REJECT + pencairan)
     * Merchant B2B (Fase 3):
       - `POST /b2b/merchants/onboard`, `GET /b2b/merchants/me`, `POST /b2b/merchants/api-keys`, `POST /b2b/webhooks/test`
     * Ops Finance & CS/SRE:
       - `GET /ops/reconciliation/reports`, `POST /ops/reconciliation/run`
       - `GET /ops/traces/:correlationId`, `GET /ops/dlq`, `POST /ops/dlq/:id/replay`, `POST /ops/inquiry/trigger`

2. `documentation/event-schemas.md`:
   - Definisi skema JSON berversi (`schema_version: "1.0"`, `event_id` UUID unik, `correlation_id`, `occurred_at`, `payload`) untuk topik Kafka:
     * `flop.payments.events.v1` (`TRANSFER_COMPLETED`, `TRANSFER_PENDING_BANK`, `TRANSFER_FAILED`, `QRIS_PAID`, `VA_PAID`, `EWALLET_TOPPED_UP`)
     * `flop.arusmodal.events.v1` (`CONSENT_GRANTED`, `CONSENT_REVOKED`, `APPLICATION_SUBMITTED`, `LOAN_APPROVED`, `LOAN_DISBURSED`, `INSTALLMENT_REMINDER_DUE`)
     * `flop.payments.dlq.v1` (Dead Letter Queue dengan metadata `retry_count`, `last_error`, `original_topic`)
```
*Verifikasi: Pastikan seluruh endpoint dari Bab 3.3 Roadmap (`POST /v1/transfers`, `GET /v1/transfers/{id}`, `GET /v1/transfers?page=1&limit=20`, `POST /v1/consents`, `POST /v1/arusmodal/applications`, `GET /v1/arusmodal/applications/{id}`) dan seluruh rail tercantum konsisten.*

---

## Tahap D: Skema Database PostgreSQL (Ledger DB & Analytics DB) + Seed Data
**Peran:** Database Engineer  
**Target Output:** `prisma/schema.prisma`, `database/analytics-schema.sql`, `prisma/seed.ts`

```text
[TAHAP D: DATABASE POSTGRESQL LEDGER + ANALYTICS & SEED DATA]
Di dalam `/flop-payment-api`, konfigurasi Prisma ORM untuk PostgreSQL Primary (`flop_ledger_db`) dan koneksi terpisah untuk Analytics DB (`flop_analytics_db`).

1. Buat `prisma/schema.prisma` mencakup seluruh tabel berikut dengan relasi, constraint, dan index:
   - `users`: `id`, `user_code` (unique), `username` (unique), `display_name`, `email` (unique), `phone_encrypted`, `nik_encrypted`, `role` (Enum: `INDIVIDU`, `UMKM`, `MERCHANT_B2B`, `MITRA_OJK`, `OPS_FINANCE`, `OPS_CS`), `kyc_status` (`UNVERIFIED`, `VERIFIED`, `REJECTED`), `password_hash`, `status`, `created_at`.
   - `wallets`: `id`, `user_id` (unique FK), `balance` (BigInt >= 0), `currency` ('IDR'), `status` (`ACTIVE`, `FROZEN`), `updated_at`.
   - `transactions`: `id`, `transaction_code` (unique), `rail_type` (`INTERNAL`, `BI_FAST`, `QRIS`, `VIRTUAL_ACCOUNT`, `EWALLET_TOPUP`, `ARUSMODAL_DISBURSEMENT`, `ARUSMODAL_REPAYMENT`), `sender_wallet_id`, `recipient_wallet_id` (nullable untuk rail eksternal), `external_destination` (Json: bank_code/account/ewallet/qris_id), `external_ref_id` (unique nullable — Idempotency Lapis 3), `amount` (BigInt > 0), `fee` (BigInt default 0), `currency`, `status` (`INITIATED`, `PROCESSING`, `PENDING_BANK`, `SUCCESS`, `FAILED`), `description`, `idempotency_key`, `correlation_id`, `created_at`, `updated_at`.
   - `ledger_entries`: `id`, `transaction_id`, `wallet_id`, `entry_type` (`DEBIT`, `CREDIT`, `REVERSAL_CREDIT`), `amount` (BigInt), `created_at`.
   - `idempotency_records`: `id`, `actor_id`, `endpoint`, `idempotency_key`, `payload_hash`, `status` (`IN_PROGRESS`, `COMPLETED`), `response_status`, `response_body` (Json), `lease_until`, `created_at`, `expires_at`. Unique `(actor_id, endpoint, idempotency_key)`.
   - `outbox_events`: `id`, `event_id` (UUID unique), `aggregate_id`, `topic`, `event_type`, `schema_version`, `payload` (Json), `correlation_id`, `created_at`, `published_at` (nullable).
   - `processed_events` (Idempotency Lapis 4): `id`, `consumer_group`, `event_id`, `processed_at`. Unique `(consumer_group, event_id)`.
   - `dlq_messages`: `id`, `event_id`, `original_topic`, `consumer_group`, `payload` (Json), `error_message`, `retry_count`, `status` (`PENDING_REPLAY`, `REPLAYED`, `DISCARDED`), `created_at`, `replayed_at`.
   - `virtual_accounts`: `id`, `va_number` (unique), `user_id`, `purpose` (`TOPUP`, `MERCHANT_PAYMENT`, `ARUSMODAL_CICILAN`), `expected_amount` (BigInt), `status` (`ACTIVE`, `PAID`, `EXPIRED`), `reference_id`, `expires_at`.
   - `qris_codes`: `id`, `qr_string` (unique), `merchant_user_id`, `amount` (BigInt nullable untuk statis), `status` (`ACTIVE`, `PAID`), `created_at`.
   - `consents` (UU PDP): `id`, `user_id`, `purpose` ('ARUSMODAL_SCORING_AND_PARTNER_SHARING'), `partner_name`, `data_scope` (Json: agregat saja), `retention_policy`, `status` (`GRANTED`, `REVOKED`), `granted_at`, `revoked_at`, `correlation_id`.
   - `arusmodal_applications`: `id`, `application_code` (unique), `user_id`, `consent_id` (FK wajib), `requested_amount` (BigInt), `tenor_months` (Int), `financial_summary` (Json), `initial_score` (Int), `score_breakdown` (Json — transparan, bukan black box), `slik_status` (`PENDING`, `CLEAR`, `WATCHLIST`), `partner_decision` (`PENDING`, `APPROVED`, `REJECTED`), `partner_notes`, `disbursement_tx_id`, `status` (`SUBMITTED`, `SCORED`, `PARTNER_REVIEW`, `APPROVED`, `DISBURSED`, `REJECTED`), `created_at`.
   - `arusmodal_installments`: `id`, `application_id`, `installment_no`, `due_date`, `amount` (BigInt), `va_number`, `status` (`UNPAID`, `PAID`, `OVERDUE`), `reminder_h3_sent`, `reminder_h1_sent`, `reminder_h0_sent`, `paid_at`.
   - `merchants`: `id`, `user_id`, `merchant_code` (unique), `business_name`, `api_key_hash`, `api_key_prefix`, `rate_limit_rpm` (Int default 60), `webhook_url`, `webhook_secret`, `status` (`ONBOARDING`, `ACTIVE`, `SUSPENDED`), `created_at`.
   - `reconciliation_reports`: `id`, `report_date`, `total_internal_tx`, `total_external_matched`, `discrepancy_count`, `discrepancy_details` (Json), `duration_ms`, `status` (`MATCHED`, `DISCREPANCY_FOUND`), `created_at`.

2. Buat `database/analytics-schema.sql` untuk `flop_analytics_db` (tabel `umkm_monthly_metrics`: `user_id`, `month_period`, `qris_volume`, `va_volume`, `transfer_volume`, `tx_frequency`, `stability_index`, `seasonality_factor`).

3. Buat `prisma/seed.ts` (password semua akun `password123` di-hash dengan bcrypt):
   - `FLP001` (`andi`, Individu, saldo Rp100.000)
   - `FLP002` (`budi`, UMKM "Warung Kopi Budi", saldo Rp500.000 — seed juga 4 bulan data `umkm_monthly_metrics` di Analytics DB agar langsung eligible syarat >= 3 bulan untuk demo ArusModal!)
   - `FLP003` (`citra`, UMKM "Batik Citra", saldo Rp250.000 — hanya 1 bulan riwayat agar bisa demo gagal eligibilitas)
   - `MRC001` (`merchant_kopi`, Role `MERCHANT_B2B`, saldo Rp1.000.000)
   - `MTR001` (`mitra_bpr`, Role `MITRA_OJK` — "BPR Sejahtera Berizin OJK")
   - `OPS001` (`finance_ops`, Role `OPS_FINANCE`)
   - `OPS002` (`sre_cs`, Role `OPS_CS`)

4. Berikan perintah terminal untuk menjalankan migrasi, inisialisasi analytics DB, dan seeding.
```
*Verifikasi: Jalankan migration dan seed; pastikan kedua database PostgreSQL terisi dan `budi` (`FLP002`) memiliki metrik 4 bulan di Analytics DB.*

---

## Tahap E: Fase 0 — Kong API Gateway, Auth JWT, KYC Adapter & Governance Security
**Peran:** Platform & Security Engineer  
**Target Output:** `infra/kong/kong.yml`, Modul Auth/KYC/Users/Wallets, RFC 7807 Filter, PII Masking Logger.

```text
[TAHAP E: FASE 0 — KONG GATEWAY, AUTH, KYC & GOVERNANCE]
1. Konfigurasi `infra/kong/kong.yml` (DB-less declarative):
   - Routing `/api/v1/*` ke upstream `flop-payment-api` (port 3000).
   - Aktifkan plugin: `cors`, `correlation-id` (`X-Correlation-ID`), `rate-limiting` (default per consumer/IP, dan tier khusus untuk consumer Merchant B2B), serta `request-size-limiting`.
   - Tambahkan route dokumentasi `/api/v1/docs` untuk Swagger/OpenAPI.
2. Di `/flop-payment-api`, bangun fondasi NestJS Fase 0:
   - `main.ts`: Global prefix `api/v1`, Swagger/OpenAPI di `/api/v1/docs`, Global `ValidationPipe`, Global `ResponseEnvelopeInterceptor` (aman konversi BigInt), Global `ProblemDetailsExceptionFilter` (RFC 7807 `application/problem+json`, dilarang membocorkan stack trace & PII).
   - `PiiMaskingLogger`: Custom logger yang otomatis memasking NIK (`3201********0001`), nomor HP (`0812****890`), nomor rekening, dan field sensitif sebelum menulis log terstruktur JSON dengan `X-Correlation-ID`.
   - `AuthModule`: `POST /auth/login`, `POST /auth/register`, `JwtAuthGuard`, `RolesGuard` (`@Roles(...)`), serta `ApiKeyAuthGuard` untuk B2B.
   - `KycModule`: Adapter/ACL memanggil `/flop-external-mocks` untuk verifikasi KYC (`POST /kyc/verify`) agar format vendor KYC tidak bocor ke domain inti.
   - `HealthModule` (`GET /health` memeriksa PostgreSQL Ledger, Analytics DB, Redis, dan Kafka), `UsersModule` (`GET /me`, `GET /users`), `WalletsModule` (`GET /wallets/me`).
```
*Verifikasi: Request ke `http://localhost:8000/api/v1/health` (via Kong) dan `POST /api/v1/auth/login` berhasil, header `X-Correlation-ID` otomatis muncul, dan error 401 mengikuti RFC 7807.*

---

## Tahap F: Fase 1A — Payment Orchestrator, State Machine & Idempotency Lapis 1 & 2
**Peran:** Backend Engineer  
**Target Output:** `IdempotencyModule` (Redis + PG Fallback), `LedgerService`, `TransfersModule` (Internal).

```text
[TAHAP F: FASE 1A — ORCHESTRATOR & IDEMPOTENCY LAPIS 1 (REDIS) + LAPIS 2 (POSTGRESQL)]
Di dalam `/flop-payment-api`, bangun mekanisme Idempotency Lapis 1 & 2 serta fondasi Payment Orchestrator:

1. `IdempotencyService` (Lapis 1 Redis + Lapis 2 PostgreSQL Fallback):
   - Hitung SHA-256 dari payload kanonik.
   - **Lapis 1 (Redis):**
     * Kunci dengan `SET idemp:{actorId}:{endpoint}:{key} IN_PROGRESS NX EX 30` (lease pendek 30 detik agar crash tidak mengunci permanen).
     * Jika key sudah ada di Redis:
       - Status `IN_PROGRESS` -> tolak HTTP `409 Conflict` (`REQUEST_IN_PROGRESS`).
       - Status `COMPLETED` + hash SAMA -> replay response langsung dari Redis (header `X-Idempotency-Replayed: true`).
       - Status `COMPLETED` + hash BEDA -> tolak HTTP `409 Conflict` (`IDEMPOTENCY_CONFLICT`).
     * Saat selesai, simpan response `COMPLETED` di Redis dengan TTL 86400 detik (24 jam).
   - **Fallback Otomatis ke Lapis 2 (PostgreSQL):**
     * Jika koneksi Redis error/timeout, tangkap exception, catat warning di log (dengan `X-Correlation-ID`), lalu jalankan pengecekan & penyimpanan langsung ke tabel `idempotency_records` di PostgreSQL dengan unique constraint `(actor_id, endpoint, idempotency_key)` sehingga sistem tetap aman saat Redis mati!
     * Pada kondisi normal, tetap tulis `idempotency_records` di dalam transaksi PostgreSQL ACID sebagai perlindungan permanen.

2. `LedgerService` & `PaymentOrchestratorService`:
   - Buat state machine helper yang memvalidasi transisi status (`INITIATED` -> `PROCESSING` -> `SUCCESS`/`FAILED`/`PENDING_BANK`).
   - Implementasikan `INTERNAL` transfer dalam 1 transaksi `prisma.$transaction`:
     * Lock wallet pengirim & penerima secara terurut (`ORDER BY id ASC FOR UPDATE`).
     * Validasi saldo >= amount, wallet ACTIVE, bukan self-transfer.
     * Mutasi saldo, buat 1 `transactions`, 2 `ledger_entries` (DEBIT & CREDIT), 1 `outbox_events`, dan update `idempotency_records` (`COMPLETED`).
   - Implementasikan `GET /api/v1/transfers/:id` (dengan proteksi otorisasi lintas user) dan `GET /api/v1/transfers?page=1&limit=20`.
```
*Verifikasi: Uji transfer internal via Kong, uji replay key sama (dari Redis), uji 409 payload beda, dan uji matikan container Redis sementara untuk membuktikan fallback PostgreSQL bekerja mulus.*

---

## Tahap G: Fase 1B — Adapter Bank (ACL), Multi-Rail Payment & Inquiry Worker (Idempotency Lapis 3)
**Peran:** Backend & Integration Engineer  
**Target Output:** `/flop-external-mocks`, `AdaptersModule` (Circuit Breaker), BI-FAST, QRIS, VA, Top-Up E-Wallet, `InquiryWorker`.

```text
[TAHAP G: FASE 1B — ADAPTER BANK (ACL), MULTI-RAIL, PENDING_BANK & INQUIRY WORKER]
1. Di `/flop-external-mocks` (port 4000), bangun Simulator Layanan Eksternal yang mendukung skenario terkontrol:
   - Endpoint mock: `POST /mock-bank/bifast/transfer`, `GET /mock-bank/bifast/inquiry/:externalRefId`, `POST /mock-qris/pay`, `POST /mock-va/pay`, `POST /mock-ewallet/topup`, `POST /mock-kyc/verify`.
   - Dukungan simulasi perilaku lewat nominal/header khusus atau endpoint toggle admin:
     * Mode `NORMAL`: sukses instan.
     * Mode `TIMEOUT` (misal jika deskripsi mengandung `[TIMEOUT]` atau nominal berakhiran `999`): delay lalu timeout, namun menyimpan status transaksi di memori simulator agar bisa dijawab saat `Inquiry Worker` menanyakan status (`SUCCESS` atau `FAILED`).
     * Mode `DOWN`: mengembalikan HTTP 500 berulang untuk menguji **Circuit Breaker**.

2. Di `/flop-payment-api`, bangun **Adapter / Anti-Corruption Layer (`AdaptersModule`)**:
   - Bungkus panggilan HTTP ke `/flop-external-mocks` dengan **Circuit Breaker** (misal `opossum` atau implementasi state CLOSED/OPEN/HALF_OPEN) dan timeout ketat (3 detik).
   - **Idempotency Lapis 3:** Generate `external_ref_id` secara **deterministik** (misal `EXT-${sha256(actorId + idempotencyKey).slice(0, 16)}`) agar retry ke bank tidak memicu transfer ganda di sisi bank.

3. Implementasikan seluruh Payment Rails di Orchestrator:
   - **Transfer Antarbank BI-FAST (`POST /transfers` dengan `rail_type: 'BI_FAST'`):**
     * Debit wallet pengirim + catat `transactions` (`PROCESSING`) + `ledger_entries` (DEBIT) secara ACID terlebih dahulu.
     * Panggil `BankAdapter.sendBiFast(externalRefId, ...)`:
       - Jika bank sukses -> update status `SUCCESS`, tulis `outbox_events`, kembalikan `201 Created`.
       - Jika bank gagal tegas -> rollback/reversal `REVERSAL_CREDIT` saldo pengirim, status `FAILED`, kembalikan `422`.
       - Jika **bank timeout / circuit open** -> update status menjadi **`PENDING_BANK`**, tulis `outbox_events` (`TRANSFER_PENDING_BANK`), kembalikan **HTTP `202 Accepted`** dengan status `PENDING_BANK`.
   - **QRIS (`POST /qris/generate`, `POST /qris/pay`):** Generate QR merchant UMKM & bayar QRIS (debit pembayar, kredit merchant/settlement, ledger + outbox).
   - **Virtual Account (`POST /va/generate`, `POST /va/pay`):** Buat VA & bayar VA (mendukung top-up, pembayaran merchant, dan pembayaran cicilan ArusModal).
   - **Top-Up E-Wallet (`POST /ewallet/topup`):** Debit wallet FLOP + panggilan `EWalletAdapter` + ledger + outbox.

4. Bangun **`InquiryWorker`** (`@nestjs/schedule` cron tiap 10 detik + endpoint manual `POST /ops/inquiry/trigger`):
   - Ambil transaksi berstatus `PENDING_BANK`.
   - Panggil `BankAdapter.inquiry(external_ref_id)` dengan `X-Correlation-ID`.
   - Jika bank menjawab `SUCCESS`: ubah transaksi menjadi `SUCCESS` & tulis `outbox_events`.
   - Jika bank menjawab `FAILED`: ubah transaksi menjadi `FAILED`, kembalikan saldo pengirim via `REVERSAL_CREDIT` di `ledger_entries` secara ACID, & tulis `outbox_events`.
```
*Verifikasi: Lakukan transfer BI-FAST dengan deskripsi `[TIMEOUT]` -> pastikan API merespons `202 Accepted` (`PENDING_BANK`), lalu tunggu/picu `InquiryWorker` dan pastikan status berubah menjadi `SUCCESS` (atau `FAILED` + refund ledger otomatis).*

---

## Tahap H: Fase 2 — Transactional Outbox Relay, Apache Kafka, DLQ & Consumers (Idempotency Lapis 4)
**Peran:** Backend / Event-Driven Engineer  
**Target Output:** `OutboxRelayService`, Kafka Producer/Consumer, `processed_events`, Reconciliation & Analytics Consumers, DLQ Replay.

```text
[TAHAP H: FASE 2 — TRANSACTIONAL OUTBOX, KAFKA, DLQ & CONSUMERS (LAPIS 4)]
Di dalam `/flop-payment-api`, implementasikan arsitektur event-driven Fase 2 menggunakan `kafkajs`:

1. **Outbox Relay Worker (`OutboxRelayService`):**
   - Polling tabel `outbox_events` (`WHERE published_at IS NULL ORDER BY created_at ASC LIMIT 50`) setiap 2 detik dengan row lock `FOR UPDATE SKIP LOCKED`.
   - Terbitkan event ke topik Kafka (`flop.payments.events.v1` / `flop.arusmodal.events.v1`) membawa header `X-Correlation-ID` dan `event_id`.
   - Update `published_at = NOW()` hanya setelah broker Kafka mengonfirmasi publish (menghindari masalah dual-write).

2. **Idempotency Lapis 4 (Kafka Consumer Guard):**
   - Buat base helper untuk semua Kafka consumer: sebelum memproses pesan, cek/insert `(consumer_group, event_id)` ke tabel `processed_events` di dalam transaksi lokal. Jika sudah ada (pesan duplikat at-least-once), abaikan dengan aman (ack tanpa memproses ulang).

3. **Tiga Consumer Hilir Utama:**
   - **Notification Consumer (`cg-notification`):** Mengirim notifikasi asinkron (simulasi log terstruktur + simpan ke tabel/in-memory notifikasi user) tanpa pernah memblokir request transfer.
   - **Automated Reconciliation Consumer (`cg-reconciliation`):** Mencocokkan transaksi `SUCCESS` di ledger dengan settlement adapter eksternal secara real-time/terjadwal, menyimpan hasil ke `reconciliation_reports` dengan target durasi eksekusi < 30 menit (menggantikan proses CSV manual 4–6 jam). Sediakan juga endpoint `GET /ops/reconciliation/reports`, `POST /ops/reconciliation/run`, dan opsional export CSV arsip.
   - **UMKM Analytics Aggregator Consumer (`cg-umkm-analytics`):** Memperbarui agregat volume, frekuensi, stabilitas, dan pola musim transaksi QRIS/VA/Transfer milik user ber-role `UMKM` ke database terpisah `flop_analytics_db` (`umkm_monthly_metrics`).

4. **Dead Letter Queue (DLQ) & SOP Replay:**
   - Jika consumer gagal memproses pesan (misal simulasi pesan korup/deskripsi mengandung `[FORCE_DLQ]`), lakukan retry terbatas (maks 3 kali dengan exponential backoff).
   - Jika tetap gagal, kirim pesan ke topik `flop.payments.dlq.v1` DAN catat ke tabel `dlq_messages` (`status: 'PENDING_REPLAY'`).
   - Sediakan endpoint Ops SRE: `GET /ops/dlq` dan `POST /ops/dlq/:id/replay` untuk menjalankan SOP replay pesan yang sudah diperbaiki kembali ke topik utama.
```
*Verifikasi: Lakukan transaksi pembayaran -> lihat di Kafka UI (`localhost:8080`) event masuk dari Outbox Relay -> cek tabel `processed_events` terisi -> uji `[FORCE_DLQ]` dan sukseskan replay via `POST /ops/dlq/:id/replay`.*

---

## Tahap I: Fase 3A — API B2B Merchant & Portal Onboarding
**Peran:** Backend & Platform Engineer  
**Target Output:** `B2bModule`, Merchant Onboarding, API Key Management, Webhook Dispatcher.

```text
[TAHAP I: FASE 3A — API B2B MERCHANT & WEBHOOK]
Di dalam `/flop-payment-api`, implementasikan modul API B2B untuk Merchant:
1. `POST /api/v1/b2b/merchants/onboard`: Onboarding merchant baru (generate `merchant_code`, set kuota `rate_limit_rpm`, konfigurasi `webhook_url` & `webhook_secret`).
2. `POST /api/v1/b2b/merchants/api-keys`: Generate API Key baru (simpan hanya hash SHA-256 di DB, tampilkan raw key sekali saat dibuat).
3. `GET /api/v1/b2b/merchants/me`: Profil merchant, statistik penggunaan API, kuota rate limit, dan riwayat pengiriman webhook.
4. Autentikasi & Rate Limit B2B:
   - Izinkan merchant mengakses endpoint pembayaran (`POST /va/generate`, `POST /qris/generate`, `POST /transfers`, `GET /transfers/:id`) menggunakan header `X-API-Key` atau Bearer JWT Merchant.
   - Pastikan Kong / NestJS menerapkan rate limit per merchant (`429 Too Many Requests` format RFC 7807 saat melebihi kuota).
5. Webhook Dispatcher: Saat transaksi terkait merchant selesai (`VA_PAID`, `QRIS_PAID`, `TRANSFER_COMPLETED`), kirim webhook bertanda tangan HMAC-SHA256 (`X-Flop-Signature`) ke `webhook_url` merchant dan sediakan `POST /api/v1/b2b/webhooks/test`.
```
*Verifikasi: Login sebagai `merchant_kopi`, generate API Key, panggil `POST /api/v1/va/generate` memakai `X-API-Key`, dan uji `POST /api/v1/b2b/webhooks/test`.*

---

## Tahap J: Fase 3B — ArusModal UMKM, UU PDP Consent Service & Mitra BPR/Pindar Adapter
**Peran:** Backend & Governance Engineer  
**Target Output:** `ConsentsModule`, `ArusModalModule`, `PartnerAdapter`, Reminder Scheduler.

```text
[TAHAP J: FASE 3B — ARUSMODAL UMKM, CONSENT UU PDP & ADAPTER MITRA OJK]
Implementasikan layanan perluasan Fase 3 ArusModal secara ketat mengikuti tata kelola UU No. 27 Tahun 2022 (UU PDP) dan batas peran (Flop bukan bank dan bukan lender):

1. **`ConsentsModule` (UU PDP):**
   - `POST /api/v1/consents`: Mencatat consent eksplisit UMKM yang **terpisah** dari consent aplikasi. Wajib menyimpan tujuan, pihak penerima (Mitra BPR/Pindar berizin OJK), ruang lingkup data (**hanya agregat kinerja usaha**, bukan seluruh mutasi rekening), serta penjelasan batasan retensi keuangan. Terbitkan event `CONSENT_GRANTED` ke Outbox.
   - `GET /api/v1/consents/me`: Melihat riwayat status consent aktif/dicabut.
   - `POST /api/v1/consents/:id/revoke`: Mencatat penarikan consent (`REVOKED`), menghentikan pemrosesan pengajuan baru, menerbitkan event `CONSENT_REVOKED`, dan mengirim permintaan penghapusan data ke Adapter Mitra sejauh diizinkan kewajiban retensi hukum keuangan.

2. **`ArusModalModule` (Scoring Transparan & Pengajuan):**
   - `GET /api/v1/arusmodal/eligibility`: Query ke `flop_analytics_db` (`umkm_monthly_metrics`). Cek syarat draf minimal **3 bulan** transaksi QRIS/VA/Transfer di FLOP. Kembalikan status eligible + ringkasan agregat (volume, frekuensi, stabilitas, pola musim).
   - `POST /api/v1/arusmodal/applications`:
     * **Guard Wajib:** Tolak dengan HTTP `403 Forbidden` (`CONSENT_REQUIRED`) jika UMKM belum memiliki consent aktif (`GRANTED`)!
     * Hitung **Skor Awal Transparan** (0–100) dari agregat volume, frekuensi, stabilitas, pola musim, serta laporan keuangan sederhana yang diinput UMKM. Sertakan `score_breakdown` agar bukan *black box*.
     * Kirim paket data agregat ber-consent ke **Partner Adapter (ACL)** (bukan seluruh mutasi rekening).
   - `GET /api/v1/arusmodal/applications` & `GET /api/v1/arusmodal/applications/:id`: Melihat status pengajuan & daftar cicilan.

3. **Simulasi Mitra BPR/Pindar Berizin OJK (`/flop-external-mocks` + `PartnerModule`):**
   - `GET /api/v1/partner/applications` (khusus role `MITRA_OJK`): Menampilkan daftar pengajuan yang memiliki consent valid.
   - `POST /api/v1/partner/applications/:id/slik-check`: Memanggil Mock SLIK OJK Adapter (hanya diizinkan jika consent aktif).
   - `POST /api/v1/partner/applications/:id/decision`: Mitra memutuskan `APPROVED` (tenor, nominal disetujui, risiko kredit ditanggung mitra) atau `REJECTED`.
   - Jika `APPROVED`:
     * Jalankan pencairan dana dari Mitra ke wallet/rekening UMKM melalui **rail pembayaran FLOP** (`rail_type: 'ARUSMODAL_DISBURSEMENT'`, catat ledger & outbox).
     * Otomatis generate jadwal `arusmodal_installments` beserta **Virtual Account Cicilan** (`virtual_accounts` purpose `ARUSMODAL_CICILAN`).
   - Buat Reminder Worker (cron + endpoint trigger untuk demo) untuk pengingat cicilan **H-3, H-1, dan Hari H** via event Kafka `INSTALLMENT_REMINDER_DUE`.
```
*Verifikasi: Uji pengajuan ArusModal oleh `budi` (`FLP002`) TANPA consent -> ditolak `403`. Setelah `POST /consents` -> pengajuan berhasil dengan skor transparan -> login `mitra_bpr`, jalankan SLIK check & Approve -> saldo `budi` bertambah lewat rail FLOP dan VA cicilan terbentuk.*

---

## Tahap K: Observability End-to-End (OpenTelemetry, Jaeger/Grafana & Audit Trail)
**Peran:** SRE / Platform Engineer  
**Target Output:** Instrumentasi OTel, Endpoint Audit Trace `X-Correlation-ID`.

```text
[TAHAP K: OBSERVABILITY OPENTELEMETRY & AUDIT TRAIL]
1. Di `/flop-payment-api` dan `/flop-external-mocks`, pasang OpenTelemetry SDK (`@opentelemetry/sdk-node`, `@opentelemetry/auto-instrumentations-node`, exporter OTLP HTTP ke container Jaeger `http://localhost:4318/v1/traces`).
2. Pastikan setiap span mengikat atribut `flop.correlation_id`, `flop.actor_code`, `flop.idempotency_key` (jika ada), dan `flop.transaction_code` tanpa menyertakan PII mentah.
3. Buat endpoint `GET /api/v1/ops/traces/:correlationId` (role `OPS_CS` / `OPS_FINANCE`) yang mengagregasi jejak transaksi lintas tabel (`transactions`, `ledger_entries`, `idempotency_records`, `outbox_events`, `dlq_messages`) berdasarkan satu `X-Correlation-ID` sehingga tim CS dapat melacak komplain pengguna secara instan.
```
*Verifikasi: Jalankan 1 transaksi BI-FAST dan buka Jaeger UI (`http://localhost:16686`) serta `GET /api/v1/ops/traces/:correlationId`; pastikan rantai Kong -> NestJS -> PostgreSQL -> Mock Bank -> Kafka terhubung oleh satu Correlation ID.*

---

## Tahap L: Pengujian Backend Komprehensif, Chaos & Idempotency 4 Lapis
**Peran:** QA / Integration Engineer  
**Target Output:** `postman/FLOP-Full-Roadmap-Collection.json`, `scripts/test-4layer-idempotency-chaos.js`.

```text
[TAHAP L: POSTMAN COLLECTION LENGKAP & CHAOS TEST IDEMPOTENCY 4 LAPIS]
1. Buat `postman/FLOP-Full-Roadmap-Collection.json` (v2.1) yang mencakup seluruh folder skenario:
   - Folder 0: Kong Gateway, Health, Auth semua role, KYC Verify, Rate Limit (`429`).
   - Folder 1: Transfer Internal, BI-FAST Normal, BI-FAST Timeout (`202 PENDING_BANK` -> Inquiry Worker resolve), QRIS, Virtual Account, Top-Up E-Wallet.
   - Folder 2: Idempotency Replay (`201`), Payload Mismatch (`409`), Saldo Kurang (`422`), Self-Transfer (`400`), Akses Lintas User (`403`), PII Masking check.
   - Folder 3: Outbox -> Kafka -> Reconciliation Run & DLQ Replay.
   - Folder 4: Merchant B2B Onboarding, API Key Call, Webhook Test.
   - Folder 5: ArusModal Eligibility (`budi` lolos vs `citra` <3 bulan), Tolak tanpa Consent (`403`), Grant Consent, Apply + Transparent Score, Mitra SLIK & Approve, Bayar VA Cicilan, Revoke Consent.
2. Buat script otomatis `scripts/test-4layer-idempotency-chaos.js` yang menguji 5 skenario gagal wajib dari Bab 6.4 Roadmap:
   - Duplicate retry (key sama + payload sama).
   - Race condition (5 request paralel dengan key sama & key berbeda pada saldo terbatas).
   - Payload mismatch (`409 Conflict` RFC 7807).
   - Bank timeout (`202 Accepted` `PENDING_BANK` -> `Inquiry Worker` memfinalisasi tanpa debit ganda).
   - Kafka duplicate message & DLQ Replay SOP.
   - (Opsional manual flag) Uji Redis mati -> fallback PostgreSQL tetap menjaga keunikan.
```
*Verifikasi: Jalankan seluruh koleksi Postman dan `node scripts/test-4layer-idempotency-chaos.js`; pastikan 100% tes lulus.*

---

## Tahap M: Frontend Bagian 1 — Core App, Auth, KYC & 4 Payment Rails (Halaman 1 – 10)
**Peran:** Frontend Engineer  
**Target Output:** 10 halaman pertama di `/flop-client` (React + Vite + TypeScript + Tailwind CSS).

```text
[TAHAP M: FRONTEND BAGIAN 1 — HALAMAN 1 SAMPAI 10 (CORE & PAYMENT RAILS)]
Di dalam `/flop-client`, siapkan React Router, Layout Shell responsif (sidebar/navbar adaptif sesuai role user yang login), dan komponen reusable (`StatusBadge`, `ProblemAlert` untuk RFC 7807, `CurrencyInput`, `CorrelationBadge`).

Bangun **Halaman 1 sampai 10** secara fungsional (semua data dari API, tidak di-hardcode):
1. **Halaman 1 (`/` — Landing & Portal Role Switcher):** Pengenalan FLOP & ArusModal, kartu akses cepat ke Portal Individu/UMKM, Portal Merchant B2B, Portal Mitra OJK, dan Portal Ops Finance/CS.
2. **Halaman 2 (`/login` — Login & Register):** Form login/register + tombol *Quick-Fill* untuk 7 akun seed (Andi, Budi UMKM, Citra UMKM, Merchant B2B, Mitra BPR, Ops Finance, Ops CS/SRE).
3. **Halaman 3 (`/kyc` — Profil & Verifikasi KYC):** Menampilkan status KYC, data sensitif ter-masking, dan form verifikasi KYC yang memanggil KYC Adapter.
4. **Halaman 4 (`/dashboard` — Dashboard Individu & UMKM):** Kartu saldo live, tombol cepat (Transfer, QRIS, VA, Top-Up E-Wallet, ArusModal), ringkasan 5 transaksi terakhir, serta notifikasi terbaru dari Kafka Consumer.
5. **Halaman 5 (`/payments/transfer` — Transfer Internal & Antarbank BI-FAST):** Toggle `Internal FLOP` vs `Antarbank BI-FAST`, pilihan bank tujuan, input nominal & catatan, tombol simulasi `[TIMEOUT]` untuk demo `PENDING_BANK`, kontrol `Idempotency-Key` (dengan opsi kunci key untuk demo retry/409), tombol kirim dengan loading & anti-double-click.
6. **Halaman 6 (`/payments/qris` — QRIS Payment & Generate QR):** Tab "Bayar QRIS" (input/scan QR string) dan tab "Buat QRIS Merchant" (menampilkan visual QR code siap bayar).
7. **Halaman 7 (`/payments/va` — Virtual Account):** Tab "Buat VA Baru" (daftar VA aktif) dan tab "Bayar Virtual Account" (termasuk bayar VA cicilan ArusModal).
8. **Halaman 8 (`/payments/ewallet` — Top-Up E-Wallet):** Pilih provider e-wallet (GoPay/OVO/DANA/ShopeePay), nomor HP tujuan, nominal cepat, dan eksekusi top-up.
9. **Halaman 9 (`/payments/result/:id` — Hasil Transaksi & Inquiry Status):**
   - Menangani 3 kondisi aktual: `201 SUCCESS` (struk lengkap), **`202 PENDING_BANK`** (tampilan status menunggu konfirmasi bank + tombol/auto-polling `GET /transfers/:id` hingga Inquiry Worker memfinalisasi), dan Error RFC 7807 (`409`/`422`).
10. **Halaman 10 (`/history` — Riwayat Transaksi & Detail Struk):** Tabel berpaginasi (`page`, `limit`), filter berdasarkan `rail_type` & status, modal detail struk beserta `transaction_code`, `idempotency_key`, dan `X-Correlation-ID`.
```
*Verifikasi: Jalankan `npm run dev` di `/flop-client`, navigasi seluruh rute halaman 1–10 dan pastikan layout bersih, konsisten, serta siap disambungkan ke API.*

---

## Tahap N: Frontend Bagian 2 — ArusModal UMKM & UU PDP Consent Flow (Halaman 11 – 14)
**Peran:** Frontend Engineer  
**Target Output:** 4 halaman modul ArusModal di `/flop-client`.

```text
[TAHAP N: FRONTEND BAGIAN 2 — HALAMAN 11 SAMPAI 14 (ARUSMODAL & UU PDP)]
Di dalam `/flop-client`, bangun **Halaman 11 sampai 14** untuk alur pembiayaan UMKM ArusModal yang patuh UU PDP:

11. **Halaman 11 (`/arusmodal` — ArusModal Overview & Eligibility):**
    - Menampilkan banner batas peran yang jelas: *"FLOP bukan bank dan bukan lender; pembiayaan disalurkan oleh Mitra BPR/Pindar berizin OJK"*.
    - Kartu cek eligibilitas (>= 3 bulan transaksi aktif QRIS/VA/Transfer).
    - Grafik/ringkasan agregat kinerja usaha dari `flop_analytics_db` (Volume bulanan, Frekuensi, Stabilitas, Pola Musim).
    - Jika tidak eligible (contoh akun `citra`), tampilkan panduan syarat yang kurang.

12. **Halaman 12 (`/arusmodal/consent` — Pusat Consent Eksplisit & UU PDP):**
    - Halaman persetujuan terpisah dari syarat aplikasi umum.
    - Menampilkan secara transparan: (a) Data apa yang dipakai (hanya agregat, BUKAN seluruh mutasi rekening), (b) Dibagikan ke siapa (Mitra BPR/Pindar berizin OJK), (c) Untuk tujuan apa, dan (d) Batasan retensi hukum keuangan.
    - Checkbox persetujuan eksplisit + tombol "Berikan Consent" (`POST /consents`).
    - Daftar consent aktif lengkap dengan tombol **"Tarik Consent (Revoke)"** (`POST /consents/:id/revoke`) beserta penjelasan dampaknya.

13. **Halaman 13 (`/arusmodal/apply` — Form Pengajuan & Skor Awal Transparan):**
    - Otomatis memeriksa apakah consent aktif (jika belum, arahkan ke Halaman 12).
    - Input nominal pengajuan, tenor (3/6/12 bulan), dan laporan keuangan sederhana (omzet, biaya operasional, laba bersih).
    - Menampilkan preview & hasil **Skor Awal Transparan** (`score_breakdown` per faktor: volume, frekuensi, stabilitas, musim, keuangan — bukan angka misterius).

14. **Halaman 14 (`/arusmodal/applications/:id` — Status Pengajuan, Pencairan & VA Cicilan):**
    - Stepper status: `SUBMITTED` -> `SCORED` -> `PARTNER_REVIEW (SLIK OJK)` -> `APPROVED` -> `DISBURSED`.
    - Detail pencairan dana ke wallet FLOP.
    - Tabel jadwal **VA Cicilan** lengkap dengan nomor VA, jatuh tempo, badge status reminder (**H-3, H-1, Hari H**), dan tombol cepat "Bayar Cicilan Sekarang".
```
*Verifikasi: Uji alur login sebagai `budi` (`FLP002`) melewati Halaman 11 -> 12 -> 13 -> 14, dan login sebagai `citra` (`FLP003`) untuk melihat state belum eligible.*

---

## Tahap O: Frontend Bagian 3 — Merchant B2B, Mitra BPR/Pindar & Ops Finance/CS/SRE (Halaman 15 – 19)
**Peran:** Frontend Engineer  
**Target Output:** 5 halaman portal B2B, Mitra OJK, dan Internal Ops di `/flop-client`.

```text
[TAHAP O: FRONTEND BAGIAN 3 — HALAMAN 15 SAMPAI 19 (B2B, MITRA & OPS)]
Di dalam `/flop-client`, bangun **Halaman 15 sampai 19** untuk aktor Merchant B2B, Mitra BPR/Pindar, dan Tim Operasional Internal:

15. **Halaman 15 (`/b2b/portal` — Portal Merchant B2B):**
    - Form onboarding merchant, manajemen API Key (generate & salin sekali), indikator kuota Rate Limit (RPM), konfigurasi Webhook URL + secret, dan tombol "Uji Kirim Webhook" beserta log respons webhook.

16. **Halaman 16 (`/b2b/sandbox` — B2B API Sandbox & OpenAPI Explorer):**
    - Antarmuka interaktif untuk merchant mengetes endpoint `/api/v1/va/generate`, `/api/v1/qris/generate`, dan `/api/v1/transfers` memakai `X-API-Key`, menampilkan raw Request/Response JSON, HTTP status, `X-Correlation-ID`, serta pratinjau error RFC 7807.

17. **Halaman 17 (`/partner/arusmodal` — Portal Mitra BPR/Pindar Berizin OJK):**
    - Khusus role `MITRA_OJK` (`mitra_bpr`).
    - Menampilkan daftar pengajuan ArusModal yang memiliki consent aktif (`GRANTED`), skor awal transparan, dan agregat usaha UMKM (tanpa menampilkan mutasi rekening mentah).
    - Tombol "Jalankan Cek SLIK OJK" (`POST /partner/applications/:id/slik-check`).
    - Panel keputusan kredit Mitra: tombol **Approve & Cairkan via Rail FLOP** (input tenor & catatan) atau **Reject**.

18. **Halaman 18 (`/ops/reconciliation` — Ops Finance: Automated Reconciliation & Ledger Audit):**
    - Khusus role `OPS_FINANCE` (`finance_ops`).
    - Kartu KPI: Durasi rekonsiliasi (<30 menit vs As-Is 4–6 jam), Total Saldo Sistem, Keseimbangan Ledger (`SUM DEBIT = SUM CREDIT`), Jumlah Selisih (Discrepancy).
    - Tombol "Jalankan Rekonsiliasi Sekarang" (`POST /ops/reconciliation/run`), tabel riwayat laporan rekonsiliasi otomatis, serta tombol opsional "Unduh Arsip CSV".

19. **Halaman 19 (`/ops/observability` — Ops CS & SRE: Trace, Inquiry Worker & DLQ Replay):**
    - Khusus role `OPS_CS` (`sre_cs`).
    - Kotak pencarian komplain berdasarkan `X-Correlation-ID` atau `transaction_code` -> menampilkan timeline terpadu (Transaction + Ledger + Idempotency + Outbox + Link ke Jaeger UI).
    - Panel **Inquiry Worker**: daftar transaksi `PENDING_BANK` aktif + tombol "Picu Inquiry Worker Manual".
    - Panel **Kafka Dead Letter Queue (DLQ)**: daftar pesan gagal (`PENDING_REPLAY`) + detail error + tombol **"Replay Pesan (SOP)"** (`POST /ops/dlq/:id/replay`).
```
*Verifikasi: Pastikan ke-19 rute aktif, terproteksi sesuai role, dan memiliki navigasi jelas untuk demo presentasi.*

---

## Tahap P: Integrasi Frontend–Kong–Backend Penuh & Developer Trace Drawer
**Peran:** Frontend & Integration Engineer  
**Target Output:** `src/services/api.ts`, `DeveloperTraceDrawer.tsx`

```text
[TAHAP P: INTEGRASI PENUH VIA KONG GATEWAY & ASYNC STATE HANDLING]
Di dalam `/flop-client`, sempurnakan lapisan komunikasi API (`src/services/api.ts`) agar seluruh 19 halaman terhubung nyata ke Kong Gateway (`http://localhost:8000/api/v1`):
1. Sisipkan otomatis pada setiap request:
   - `Authorization: Bearer <token>` (atau `X-API-Key` pada halaman B2B Sandbox).
   - `X-Correlation-ID: crypto.randomUUID()`.
2. Manajemen `Idempotency-Key` pada semua aksi mutasi (Transfer, QRIS Pay, VA Pay, E-Wallet Top-Up, ArusModal Apply):
   - Simpan key untuk satu aksi percobaan; jika terjadi network timeout/503, tombol "Coba Lagi" wajib mengirim ulang menggunakan **Idempotency-Key yang sama**.
   - Jangan pernah menampilkan status `SUCCESS` sebelum mendapat respons `201` aktual dari backend.
3. Penanganan `202 Accepted` (`PENDING_BANK`):
   - Pada Halaman 9 (`TransferResult`), jika respons adalah `202`, lakukan auto-polling `GET /api/v1/transfers/:id` setiap 3 detik hingga status berubah menjadi `SUCCESS` atau `FAILED`, lalu otomatis refresh saldo wallet.
4. Buat komponen floating **"Developer & Demo Inspector Drawer"** (bisa dibuka/tutup di sudut kanan bawah pada semua 19 halaman) yang merekam 15 HTTP request terakhir lengkap dengan Method, URL Kong, HTTP Status, `X-Correlation-ID`, `Idempotency-Key`, badge `REPLAYED`, dan raw JSON Response (RFC 7807 / Envelope) agar sangat mudah ditunjukkan saat demonstrasi ke dosen.
```
*Verifikasi: Jalankan seluruh sistem (Docker + Mock External + NestJS + React). Uji alur lintas aktor dari browser melalui Kong Gateway (`localhost:8000`) dan verifikasi Developer Inspector Drawer.*

---

## Tahap Q: Uji End-to-End Full System, Audit UU PDP & Verifikasi SQL
**Peran:** QA / Security / Database Engineer  
**Target Output:** `database/verify-consistency.sql`, `documentation/testing-full-roadmap.md`

```text
[TAHAP Q: UJI END-TO-END FULL SYSTEM, AUDIT UU PDP & VERIFIKASI SQL]
1. Buat `database/verify-consistency.sql` berisi query audit PostgreSQL untuk membuktikan:
   - Keseimbangan mutasi ledger (`SUM(DEBIT) = SUM(CREDIT) + SUM(REVERSAL_CREDIT)` sesuai settlement).
   - Setiap transaksi `SUCCESS` internal memiliki tepat 2 `ledger_entries` seimbang.
   - Tidak ada saldo wallet negatif (`balance < 0`).
   - Seluruh `outbox_events` telah dipublikasikan (`published_at IS NOT NULL`) dan tercatat unik di `processed_events`.
   - Tidak ada pengajuan `arusmodal_applications` yang tidak memiliki `consent_id` valid.
2. Buat `documentation/testing-full-roadmap.md` berisi matriks hasil uji E2E untuk:
   - Seluruh 19 halaman frontend.
   - Seluruh 4 lapis idempotency (Redis, PG Fallback, Adapter Bank `PENDING_BANK` + Inquiry Worker, Kafka `processed_events`).
   - Seluruh uji kegagalan wajib Bab 6.4 (duplicate retry, race condition, payload mismatch `409`, bank timeout `202`, DLQ replay).
   - Audit keamanan & UU PDP: verifikasi PII masking di log, RFC 7807 tanpa stack trace, rate limit `429` Kong, penolakan ArusModal tanpa consent (`403`), dan revocation consent.
```
*Verifikasi: Jalankan seluruh skenario E2E di browser + eksekusi `verify-consistency.sql` pada PostgreSQL.*

---

## Tahap R: Dokumentasi Final, Diagram Mermaid, CI/CD & Skrip Demo Presentasi
**Peran:** Koordinator / Integrator  
**Target Output:** `README.md`, `documentation/architecture.md`, `.github/workflows/ci.yml`, `documentation/demo-script.md`

```text
[TAHAP R: DOKUMENTASI FINAL, CI/CD & SKRIP DEMO PRESENTASI]
Lengkapi paket akhir proyek agar siap dinilai dan direplikasi:
1. Buat `documentation/architecture.md` menggunakan diagram **Mermaid.js**:
   - Diagram As-Is (Monolit) vs To-Be (Kong -> NestJS Orchestrator -> Redis + PostgreSQL Ledger/Outbox -> Adapter Bank + Inquiry Worker -> Kafka + DLQ -> Consumers -> ArusModal + Mitra OJK).
   - Sequence Diagram 4 skenario transfer (Normal `201`, Retry Replay `201`, Conflict `409`, Bank Timeout `202 PENDING_BANK` + Inquiry Worker).
   - Sequence Diagram Alur ArusModal Fase 3 (UMKM -> Consent UU PDP -> Scoring -> Mitra BPR/Pindar SLIK -> Pencairan & VA Cicilan).
   - ERD lengkap seluruh tabel PostgreSQL Ledger & Analytics DB.
2. Buat `.github/workflows/ci.yml` (GitHub Actions) untuk lint, typecheck, build NestJS & React, dan menjalankan unit/integration tests otomatis saat push/PR.
3. Buat `README.md` lengkap di root repository:
   - Penyelarasan penuh dengan *Enterprise Integration Roadmap FLOP - Kelompok 04*.
   - Peta 19 halaman frontend & 7 akun demo siap pakai.
   - Langkah 1-perintah menyalakan seluruh stack Docker + Backend + Mocks + Frontend.
   - Cara menjalankan Postman Collection, Chaos Test 4-Layer Idempotency, dan mengakses Jaeger UI (`:16686`) serta Kafka UI (`:8080`).
4. Buat `documentation/demo-script.md` yang selaras dengan pembagian video presentasi Kelompok 04 (12–15 menit), mencakup urutan demo langsung:
   - Pembayaran via Kong (`X-Correlation-ID` + `Idempotency-Key` Replay + `409`) -> Simulasi Bank Timeout (`202 PENDING_BANK`) & Inquiry Worker -> Kafka UI & DLQ Replay -> Portal B2B -> Alur ArusModal (Tolak tanpa Consent -> Grant Consent -> Scoring -> Mitra SLIK & Approve -> VA Cicilan) -> Dashboard Rekonsiliasi Otomatis <30 menit.
```
*Verifikasi: Pastikan repository bersih dari `.env`/secret, seluruh 19 halaman dan seluruh container Docker dapat dijalankan dari nol hanya dengan mengikuti `README.md`.*