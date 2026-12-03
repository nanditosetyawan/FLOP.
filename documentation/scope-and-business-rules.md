# Scope Penuh, Aktor, State Machine & Aturan Bisnis FLOP (Fase 0 - Fase 3)

Dokumen ini mengunci ruang lingkup implementasi **Enterprise Integration Roadmap FLOP - Kelompok 04 (Skenario B: Fintech)** dari Tahap A hingga Tahap R. Seluruh simulasi data, saldo, transaksi, dan metrik merupakan data draf latihan roadmap (bukan dana nyata dan bukan data perusahaan asli).

---

## 1. Enam Aktor Sistem & Batas Wewenang

| Aktor | Kode Seed | Role Token | Ruang Lingkup & Akses |
|---|---|---|---|
| **Individu** | `FLP001` (`andi`) | `INDIVIDU` | Transfer internal & BI-FAST, bayar QRIS, bayar Virtual Account, top up e-wallet, KYC, riwayat & detail transaksi (`X-Correlation-ID`). |
| **UMKM** | `FLP002` (`budi`), `FLP003` (`citra`) | `UMKM` | Seluruh fitur pembayaran ritel, generate QRIS merchant, plus alur pembiayaan **ArusModal** (cek eligibilitas >= 3 bulan, consent eksplisit UU PDP, pengajuan + skor awal transparan, pencairan, jadwal & bayar VA cicilan). |
| **Merchant B2B** | `MRC001` (`merchant_kopi`) | `MERCHANT_B2B` | Onboarding merchant, manajemen API Key (raw secret tampil 1x saat generate, hanya prefix tersamarkan yang tampil di UI), kuota rate limit RPM, webhook HMAC-SHA256, serta B2B API Sandbox `/api/v1`. |
| **Mitra BPR / Pindar Berizin OJK** | `MTR001` (`mitra_bpr`) | `MITRA_OJK` | Review pengajuan ArusModal yang ber-consent aktif (`GRANTED`), melihat agregat kinerja usaha (tanpa mutasi rekening mentah), menjalankan cek **SLIK OJK** via adapter, serta memutuskan `APPROVED` / `REJECTED` dan menyalurkan dana lewat rail FLOP. |
| **Tim Internal Finance** | `OPS001` (`finance_ops`) | `OPS_FINANCE` | Dashboard rekonsiliasi otomatis (< 30 menit vs As-Is 4-6 jam), audit keseimbangan double-entry ledger (`SUM(DEBIT) = SUM(CREDIT) + SUM(REVERSAL_CREDIT)`), eksekusi rekonsiliasi manual, dan unduh arsip CSV. |
| **Tim Internal CS / SRE** | `OPS002` (`sre_cs`) | `OPS_CS` | Pelacakan komplain end-to-end berdasarkan `X-Correlation-ID` atau `transaction_code`, monitoring & trigger manual **Inquiry Worker** untuk status `PENDING_BANK`, serta monitoring & SOP replay **Kafka Dead Letter Queue (DLQ)**. |

---

## 2. Pemetaan Fitur per Fase Roadmap

### Fase 0 (Bulan 1 - 2): Foundation & Security Gateway
- Deklaratif **Kong API Gateway** (`/api/v1/*`) dengan JWT/API-Key auth, per-user & per-merchant rate limiting (`429 Too Many Requests`), CORS, request size limiting, serta injeksi otomatis `X-Correlation-ID`.
- Standar error **RFC 7807** (`application/problem+json`) tanpa stack trace maupun kebocoran PII.
- Standar envelope sukses `{ success: true, data, meta: { correlation_id, ... } }`.
- **PII Masking Logger** untuk NIK, nomor HP, nomor rekening, dan token otorisasi.
- **KYC Adapter (Anti-Corruption Layer)** memanggil vendor KYC simulator (`POST /api/v1/kyc/verify`) agar skema eksternal tidak bocor ke domain inti.

### Fase 1 (Bulan 3 - 6): Payment Orchestrator, Idempotency 4 Lapis & Multi-Rail
- **Payment Orchestrator** dengan explicit state machine transaksi dan double-entry ACID ledger (`DEBIT`, `CREDIT`, `REVERSAL_CREDIT`) menggunakan integer IDR (tanpa floating point).
- **4 Payment Rails:** Transfer Internal, Transfer Antarbank BI-FAST, QRIS (Generate & Pay), Virtual Account (Generate & Pay termasuk VA Cicilan), dan Top-Up E-Wallet.
- **Bank Adapter / ACL + Circuit Breaker** (state `CLOSED`, `OPEN`, `HALF_OPEN`) dengan timeout ketat dan deterministic `external_ref_id`.
- **Inquiry Worker** (jadwal berkala + trigger manual `POST /api/v1/ops/inquiry/trigger`) untuk menyelesaikan transaksi menggantung `PENDING_BANK`.

### Fase 2 (Bulan 7 - 9): Transactional Outbox, Kafka, DLQ & Automated Consumers
- **Transactional Outbox** (`outbox_events`) ditulis dalam satu transaksi ACID bersama mutasi ledger untuk menghindari dual-write bug.
- **Outbox Relay Worker** menerbitkan event ke topik event broker (`flop.payments.events.v1`, `flop.arusmodal.events.v1`) membawa `event_id` dan `X-Correlation-ID`.
- **3 Downstream Consumers** dengan **Idempotency Lapis 4** (`processed_events`):
  1. `cg-notification`: Notifikasi asinkron pengguna (status transfer, pengingat cicilan H-3/H-1/Hari H).
  2. `cg-reconciliation`: Rekonsiliasi otomatis ledger vs settlement eksternal (< 30 menit).
  3. `cg-umkm-analytics`: Agregasi volume, frekuensi, stabilitas, dan faktor musim transaksi UMKM ke Analytics Store (`umkm_monthly_metrics`).
- **Dead Letter Queue (`flop.payments.dlq.v1`) & SOP Replay**: Retries terbatas (maks 3x) sebelum masuk ke `dlq_messages` (`PENDING_REPLAY`) dan dapat di-replay oleh SRE (`POST /api/v1/ops/dlq/:id/replay`).

### Fase 3 (Bulan 10 - 12): API B2B Merchant & Pilot ArusModal UMKM
- **API B2B Merchant (`/api/v1/b2b/*`)**: Onboarding merchant, penerbitan API Key (disimpan sebagai SHA-256 hash, prefix tersamarkan), rate limit per merchant, dan pengiriman webhook bertanda tangan `HMAC-SHA256` (`X-Flop-Signature`).
- **ArusModal UMKM (`/api/v1/consents`, `/api/v1/arusmodal/*`, `/api/v1/partner/*`)**:
  - Syarat draf eligibilitas: minimal **3 bulan** riwayat transaksi aktif (`budi` memiliki 4 bulan data sehingga lolos; `citra` memiliki 1 bulan data sehingga belum lolos).
  - **Consent UU PDP No. 27/2022** terpisah dari consent aplikasi utama, eksplisit, mencatat pihak penerima, lingkup data (agregat saja), kebijakan retensi, serta hak pencabutan (`REVOKED`) yang otomatis memblokir pengajuan baru (`403 CONSENT_REQUIRED`) dan mengirim permintaan penghapusan ke mitra sejauh diizinkan kewajiban retensi keuangan.
  - **Skor Awal Transparan (0 - 100)** dengan `score_breakdown` per faktor (volume transaksi, frekuensi bulanan, indeks stabilitas, faktor musim, rasio kesehatan keuangan sederhana).
  - **Mitra Berizin OJK**: Cek SLIK OJK, keputusan persetujuan, pencairan lewat rail `ARUSMODAL_DISBURSEMENT`, pembuatan jadwal cicilan & **VA Cicilan** otomatis, serta reminder **H-3, H-1, dan Hari H**.

---

## 3. Explicit Transaction State Machine

```
  INITIATED ---> PROCESSING ---> SUCCESS
                      |
                      +--------> FAILED   (dengan REVERSAL_CREDIT otomatis bila sudah sempat debit)
                      |
                      +--------> PENDING_BANK  (HTTP 202 Accepted saat bank timeout / circuit open)
                                      |
                                      +---[Inquiry Worker: SUCCESS]---> SUCCESS
                                      |
                                      +---[Inquiry Worker: FAILED / REJECTED]---> FAILED / REJECTED (+ REVERSAL_CREDIT)
```

- **Status Resmi UI & API:**
  - `COMPLETED` (alias/representasi final sukses dari `SUCCESS` pada tampilan status & filter PRD; backend menyimpan status canonical `SUCCESS` dan memetakan display label `COMPLETED` secara konsisten).
  - `PENDING_BANK` (belum final, tidak menjanjikan sukses, menunggu Inquiry Worker).
  - `FAILED` (gagal teknis/bank, dana dikembalikan via `REVERSAL_CREDIT`).
  - `REJECTED` (ditolak validasi/mitra/bank, dana dikembalikan jika sempat terdebit).
  - `REVERSED` (mutasi sudah ter-reversal kembali ke pengirim).

---

## 4. Matriks Idempotency 4 Lapis

| Lapis | Lokasi Implementasi | Mekanisme | Kegagalan yang Dicegah |
|---|---|---|---|
| **Lapis 1** | Redis-sim Store (`SET NX` + TTL) | Lock sementara `IN_PROGRESS` (lease 30 detik), SHA-256 payload kanonik, replay response `COMPLETED` selama 24 jam (`X-Idempotency-Replayed: true`). | Double-click UI, race condition paralel, retry jaringan cepat. |
| **Lapis 2** | Mock DB `idempotency_records` | Unique key `(actor_id, endpoint, idempotency_key)` + `payload_hash` di dalam transaksi ACID. Otomatis menjadi fallback saat Lapis 1 disimulasikan offline/error. Payload berbeda dengan key sama ditolak **`409 Conflict` RFC 7807**. | Kegagalan cache Redis, race internal, payload mismatch attack. |
| **Lapis 3** | Adapter Bank (ACL) & Inquiry Worker | `external_ref_id` deterministik (`EXT-<sha256(actorId:key)[:16]>`) dikirim ke bank. Timeout menghasilkan `202 Accepted` (`PENDING_BANK`) lalu difinalisasi `InquiryWorker` tanpa membuat transfer baru. | Bank timeout, duplicate transfer di pihak eksternal. |
| **Lapis 4** | Event Consumer (`processed_events`) | Unique `(consumer_group, event_id)` dicek sebelum eksekusi efek hilir (notifikasi, rekonsiliasi, agregat UMKM). Pesan duplikat di-ack tanpa efek ulang. | Pengiriman ulang *at-least-once* dari Kafka atau replay DLQ. |

---

## 5. Kepatuhan Regulasi & Mode Penyimpanan Tanpa DB

1. **Batas Peran OJK/SLIK:** FLOP **bukan bank dan bukan pemberi pinjaman (lender)**. Pengecekan SLIK OJK, keputusan kredit, penanggungan risiko kredit, dan penyaluran dana pinjaman dilakukan oleh **Mitra BPR / Pindar berizin OJK**. Dokumen dan kode tidak mengarang nomor POJK/PBI fiktif.
2. **UU PDP No. 27/2022:** Consent ArusModal terpisah, hanya membagikan agregat kinerja usaha, mencatat timestamp pemberian dan penarikan, dan dapat dicabut di halaman Profil / Pusat Consent.
3. **Arsitektur Penyimpanan Mock DB Tunggal:** Sesuai batasan proyek (tanpa instalasi/koneksi database eksternal), seluruh komponen backend memanggil **1 file data terpusat (`database/flop-mock-db.ts`)** yang mensimulasikan tabel Ledger, Analytics, Idempotency Cache, Outbox, dan Kafka/DLQ secara deterministik di memori.

