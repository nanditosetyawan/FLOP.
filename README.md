<p align="center">
  <img src="./asset/flop_gif.gif" alt="FLOP Visual Motion Logo" width="420" />
</p>

<h1 align="center">FLOP: Financial Link Operation Platform &amp; ArusModal</h1>

<p align="center">
  <strong>Implementasi Enterprise Integration Roadmap Kelompok 04 (Skenario B Fintech)</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React_19-0E232F?style=for-the-badge&logo=react&logoColor=F23A50" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript_5-0E232F?style=for-the-badge&logo=typescript&logoColor=FBEAE1" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Vite_6-0E232F?style=for-the-badge&logo=vite&logoColor=F23A50" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Tailwind_CSS_4-0E232F?style=for-the-badge&logo=tailwindcss&logoColor=FBEAE1" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Node.js-0E232F?style=for-the-badge&logo=nodedotjs&logoColor=F23A50" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express_4-0E232F?style=for-the-badge&logo=express&logoColor=FBEAE1" alt="Express 4" />
  <img src="https://img.shields.io/badge/Zod-0E232F?style=for-the-badge&logo=zod&logoColor=F23A50" alt="Zod" />
  <img src="https://img.shields.io/badge/Vitest-0E232F?style=for-the-badge&logo=vitest&logoColor=FBEAE1" alt="Vitest" />
</p>

---

## Tentang & Tujuan Proyek

**FLOP (Financial Link Operation Platform)** beserta modul **ArusModal UMKM** merupakan prototipe implementasi penuh **Enterprise Integration Roadmap (Skenario B Fintech - Kelompok 04)**.

Proyek ini bertujuan mendemonstrasikan bagaimana sistem pembayaran ritel dan B2B berevolusi dari arsitektur monolitik menjadi platform **event-driven** yang tahan *double debit*, siap menghadapi *bank switching timeout*, transparan secara observabilitas (`X-Correlation-ID`), serta mendukung pembiayaan produktif UMKM bersama Mitra BPR/Pindar berizin OJK secara patuh **UU PDP 27/2022**.

Seluruh persistensi dijalankan menggunakan **1 file Hardcoded Mock DB** ([database/flop-mock-db.ts](./database/flop-mock-db.ts)) tanpa membutuhkan Docker, PostgreSQL, Redis, atau broker Kafka eksternal saat dijalankan secara lokal.

> **Disclaimer Akademis:** Seluruh akun, saldo, nomor rekening/NIK tersamarkan, transaksi, skor kredit, dan skenario bisnis pada repositori ini merupakan simulasi latihan akademis (bukan layanan keuangan nyata dan bukan backend production). FLOP bukan bank dan bukan pemberi pinjaman langsung; proses verifikasi SLIK hingga pencairan disimulasikan oleh Mitra berizin OJK.

---

## Fitur Utama

- **Orkestrasi Pembayaran & Idempotency 4 Lapis**
  Mendukung rail Transfer Internal, BI-FAST, QRIS, Virtual Account, dan Top-Up E-Wallet dengan guard berlapis:
  - **Lapis 1:** Cache idempotensi Redis simulasi (`X-Idempotency-Replayed: true`, `409 Conflict` RFC 7807 jika payload berbeda).
  - **Lapis 2:** Fallback record Mock DB & kunci transaksi (*mutex lock*) yang mencegah *double debit* saat request paralel.
  - **Lapis 3:** Deduplikasi di simulator bank eksternal (`external_ref_id`) dan resolusi `202 PENDING_BANK` lewat **Inquiry Worker** (`/ops/inquiry/trigger`).
  - **Lapis 4:** Deduplikasi event consumer (`processed_events`) agar pemrosesan notifikasi dan metrik tetap *at-most-once*.

- **Transactional Outbox, Kafka Simulasi & Observability**
  Menyediakan simulasi `[TIMEOUT]`, `[REJECT]`, `[FORCE_DLQ]` lengkap dengan SOP **Replay Dead Letter Queue (DLQ)**, **PII Masking Logger**, serta pelacakan end-to-end lintas tabel berbasis `X-Correlation-ID`.

- **ArusModal UMKM & Kepatuhan UU PDP 27/2022**
  Validasi eligibilitas transaksi aktif minimal `>= 3` bulan (`budi` 4 bulan lolos vs `citra` 1 bulan ditolak), guard persetujuan data eksplisit (**Consent** dan hak pencabutan/revoke), kalkulasi skor transparan, pengecekan SLIK & persetujuan Mitra BPR OJK, serta jadwal VA cicilan dan reminder `H-3`, `H-1`, dan `Hari H`.

- **Portal Merchant B2B & Rekonsiliasi Keuangan**
  Menampilkan API Key tersamarkan (`flp_live_••••••••89af`), pembatasan laju request (`429`), pengiriman Webhook bertanda tangan `X-Flop-Signature` HMAC-SHA256, sandbox OpenAPI `/api/v1`, serta audit double-entry (`sum(DEBIT) === sum(CREDIT + REVERSAL_CREDIT)`, nol saldo negatif).

- **Antarmuka 19 Layar Hybrid Viewport (`flop-client`)**
  Landing editorial berlatar fluid animasi WebP ([BGVideo.CNRjGZn_.webp](./flop-client/public/assets/BGVideo.CNRjGZn_.webp)) di atas palet `#0E232F` + sticky frosted-glass navbar, **Mode A/C** simulator ponsel `390px` berdampingan dengan **Integration Inspector** real-time, serta **Mode B** workspace desktop `1280px` dengan dukungan tema Terang & Gelap.

---

## Tutorial Install dari 0 Sampai Run

### 0. Prasyarat & Persiapan Lingkungan

Sebelum melakukan `git clone`, pastikan lingkungan kerja di komputer Anda sudah siap:

| Kebutuhan | Versi / Syarat Minimum | Keterangan & Cara Pasang Jika Belum Ada |
|---|---|---|
| **Node.js** | `>= 20.0.0` (LTS disarankan) | Runtime JavaScript server & tooling frontend. Unduh di [nodejs.org](https://nodejs.org/) |
| **npm** | `>= 9.0.0` | Package manager monorepo (otomatis terpasang saat install Node.js) |
| **Git** | `>= 2.30` | Mengunduh repositori dari GitHub. Unduh di [git-scm.com](https://git-scm.com/) |
| **Browser Modern** | Chrome / Edge / Firefox terbaru | Mendukung CSS `backdrop-filter`, animated WebP, serta viewport 390px & 1280px |
| **Ketersediaan Port** | `5173`, `3000`, `4000` | Pastikan ketiga port lokal ini tidak sedang dipakai aplikasi lain |
| **Database / Docker / `.env`** | **Tidak diperlukan** | Persistensi berjalan di 1 file `database/flop-mock-db.ts` tanpa Docker/PostgreSQL/Redis |

Cek cepat semua versi alat di terminal (klik ikon **clipboard** sekali untuk menyalin):

```bash
node -v && npm -v && git --version
```

> Jika salah satu perintah di atas mengembalikan *"command not found"* atau versi Node.js masih di bawah `v20`, install/perbarui Node.js LTS & Git terlebih dahulu lalu buka ulang terminal Anda.

### 1. Clone, Install & Jalankan (1x Copy)

Klik ikon **clipboard** pada pojok kanan atas blok kode di bawah ini untuk menyalin seluruh perintah instalasi hingga server menyala sekaligus:

```bash
git clone https://github.com/nanditosetyawan/FLOP..git flop
cd flop
npm run install:all
npm run dev
```

Setelah dijalankan, ketiga layanan akan aktif otomatis:

| Layanan | Port | URL Akses | Keterangan |
|---|---|---|---|
| **Frontend Client** | `5173` | `http://localhost:5173` | Buka URL ini di browser |
| **Payment API & Mock Kong** | `3000` | `http://localhost:3000/api/v1` | Orchestrator & single mock DB |
| **External Simulator** | `4000` | `http://localhost:4000` | Mock BI-FAST, QRIS, VA, KYC, SLIK, Webhook |

### 2. Masuk Akun Demo di Browser

1. Buka `http://localhost:5173` di browser.
2. Klik **Masuk Akun Demo** atau **Buka Aplikasi Ritel (Budi UMKM)**.
3. Pada halaman `/login`, gunakan tombol **Quick-Fill** atau masukkan kredensial di bawah (seluruh akun memakai password **`password123`** dan PIN transaksi **`123456`**):

| Username | Role | Profil & Kegunaan Uji |
|---|---|---|
| `andi` | `INDIVIDU` | Saldo Rp100.000, KYC Verified (uji transfer, retry aman, `409 Conflict`, dan `[TIMEOUT]`) |
| `budi` | `UMKM` | Warung Kopi Budi, saldo Rp500.000, **4 bulan riwayat** (lolos eligibilitas ArusModal) |
| `citra` | `UMKM` | Batik Citra, saldo Rp250.000, **1 bulan riwayat** (demo penolakan `< 3` bulan) |
| `merchant_kopi` | `MERCHANT_B2B` | PT Kopi Nusantara Sejahtera, saldo Rp1.000.000 (Portal B2B, API Key & Webhook HMAC) |
| `mitra_bpr` | `MITRA_OJK` | PT BPR Sejahtera Mandiri Berizin OJK (SLIK Check, approval & pencairan modal) |
| `finance_ops` | `OPS_FINANCE` | Tim Rekonsiliasi Otomatis & Audit Ledger Double-Entry |
| `sre_cs` | `OPS_CS` | Tim CS/SRE Observability, Inquiry Worker & Replay DLQ |

### 3. Build & Pengujian Otomatis (1x Copy)

Jika ingin menjalankan kompilasi produksi, unit/API test, audit konsistensi database mock, dan chaos suite idempotency 4 lapis (pastikan `npm run dev` sedang berjalan di terminal lain saat menjalankan `test:chaos`):

```bash
npm run build
npm run test:unit
npm run verify:db
npm run test:chaos
```

---

## Struktur Proyek

```text
.
├── asset/                  # Aset branding proyek (flop.jpg, flop_gif.gif)
├── database/               # Single hardcoded mock DB (flop-mock-db.ts), SQL referensi & script audit
├── documentation/          # PRD v2, API contract, event schemas, arsitektur Mermaid, demo script & hasil test
├── flop-external-mocks/    # Simulator pihak ketiga eksternal (port 4000)
├── flop-payment-api/       # Backend Express + TypeScript orchestrator & mock gateway (port 3000)
├── flop-client/            # Aplikasi web React + Vite + Tailwind CSS 19 halaman (port 5173)
├── infra/                  # Konfigurasi referensi Kong DB-less & OpenTelemetry Collector
├── postman/                # Koleksi pengujian endpoint Postman v2.1
└── scripts/                # Runner multi-service (run-all.mjs) & chaos test idempotency 4 lapis
```

---

## Peta 19 Layar Aplikasi

| No | Rute | Halaman & Fungsi |
|---|---|---|
| `01` | `/` | Landing Editorial & Hero Fluid Plume WebP (sticky glass navbar & navigasi cepat) |
| `02` | `/login` | Login, Register & Quick-Fill 7 Akun Seed Demo |
| `03` | `/kyc` | Profil PII Tersamarkan, Verifikasi KYC (ACL) & Riwayat Consent UU PDP |
| `04` | `/dashboard` | Beranda Saldo Live, Akses Rail Pembayaran & Notifikasi Kafka Consumer |
| `05` | `/payments/transfer` | Transfer Internal & BI-FAST (Preset `[TIMEOUT]`, `[REJECT]`, `[FORCE_DLQ]` + Lock Key) |
| `06` | `/payments/qris` | Generate QR Merchant & Bayar QRIS |
| `07` | `/payments/va` | Generate & Pembayaran Virtual Account |
| `08` | `/payments/ewallet` | Top-Up E-Wallet |
| `09` | `/payments/result/:id` | Status 5 Varian + Auto-Polling `202 PENDING_BANK` + Inquiry Worker + Uji `409` |
| `10` | `/history` | Riwayat Transaksi (Pagination, Filter Status/Rail, Struk & `X-Correlation-ID`) |
| `11` | `/arusmodal` | Overview & Cek Eligibilitas UMKM (`>= 3` Bulan) |
| `12` | `/arusmodal/consent` | Pusat Consent Eksplisit & Pencabutan Data (UU PDP 27/2022) |
| `13` | `/arusmodal/apply` | Pengajuan Pembiayaan & Skor Kredit Awal Transparan |
| `14` | `/arusmodal/applications/:id` | Status Keputusan Mitra OJK, Jadwal VA Cicilan & Reminder `H-3`/`H-1`/`Hari H` |
| `15` | `/b2b/portal` | Portal Merchant B2B (API Key Tersamarkan, Rate Limit RPM, Test Webhook HMAC) |
| `16` | `/b2b/sandbox` | B2B API Sandbox & Explorer Endpoint `/api/v1` |
| `17` | `/partner/arusmodal` | Portal Mitra BPR/Pindar Berizin OJK (Cek SLIK & Pencairan Rail FLOP) |
| `18` | `/ops/reconciliation` | Dashboard Rekonsiliasi Otomatis & Audit Double-Entry Ledger |
| `19` | `/ops/observability` | Console `X-Correlation-ID`, Trigger Inquiry Worker & Replay Kafka DLQ |
