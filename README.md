# FLOP: Financial Link Operation Platform & ArusModal (Kelompok 04)

Implementasi penuh **Enterprise Integration Roadmap FLOP - Kelompok 04 (Skenario B Fintech)** dengan arah visual dari `design.md` (Punkwebdesign), animasi latar Hero WebGL **Descending Fluid Smoke Plume**, arsitektur **Hybrid Viewport (Mode A 390px + Inspector, Mode B Desktop Workspace 1280px, Mode C Mobile Fallback)**, serta penyimpanan **1 file Hardcoded Mock DB (`database/flop-mock-db.ts`)** tanpa memerlukan database eksternal.

> **Disclaimer:** Seluruh akun, saldo, transaksi, skor kredit, dan angka ROI roadmap dalam proyek ini adalah simulasi latihan akademis (bukan layanan keuangan nyata dan bukan backend production). FLOP bukan bank dan bukan lender; penyaluran pembiayaan ArusModal disimulasikan oleh Mitra BPR/Pindar berizin OJK.

---

## Struktur Proyek

- `database/flop-mock-db.ts`: **Satu-satunya sumber data hardcode** yang mensimulasikan `flop_ledger_db`, `flop_analytics_db`, Redis idempotency cache, Outbox, Kafka, DLQ, dan merchant/consent store.
- `database/verify-consistency.ts` & `database/verify-consistency.sql`: Audit keseimbangan double-entry ledger, nol saldo negatif, publikasi outbox, dan validitas consent.
- `flop-external-mocks/`: Simulator eksternal (port `4000`) untuk BI-FAST (`NORMAL`/`TIMEOUT`/`DOWN`), Inquiry, QRIS, VA, E-Wallet, Vendor KYC, Mitra SLIK OJK, dan Webhook receiver.
- `flop-payment-api/`: Payment Orchestrator & API `/api/v1` (port `3000`) lengkap dengan Kong Gateway simulasi, JWT/API Key, Rate Limit `429`, RFC 7807, PII Masking Logger, Idempotency 4 Lapis, State Machine, Inquiry Worker, Outbox Relay, 3 Kafka Consumers (`L4 processed_events`), DLQ Replay, B2B Webhook HMAC, dan ArusModal UU PDP.
- `flop-client/`: Frontend React + Vite + TypeScript + Tailwind CSS (port `5173`) mencakup **19 halaman lengkap**, WebGL Fragment Shader Hero Smoke Plume, dan Integration Inspector real-time.
- `documentation/`: `scope-and-business-rules.md`, `api-contract.md`, `event-schemas.md`, `PRD-v2.md`, `architecture.md` (Mermaid), `testing-full-roadmap.md`, `demo-script.md`.
- `infra/`: Konfigurasi Kong DB-less (`infra/kong/kong.yml`), OpenTelemetry Collector, dan `docker-compose.yml` referensi.
- `postman/FLOP-Full-Roadmap-Collection.json`: Koleksi uji Postman v2.1.
- `scripts/test-4layer-idempotency-chaos.js`: Suite otomatis uji kegagalan wajib Bab 6.4 Roadmap.

---

## Peta 19 Halaman Aplikasi

1. `/` - Landing Editorial & Role Switcher (dengan Hero WebGL Descending Fluid Smoke Plume)
2. `/login` - Login, Register & Quick-Fill 7 Akun Seed
3. `/kyc` - Profil PII Masked, Verifikasi KYC (ACL) & Manajemen Consent UU PDP
4. `/dashboard` - Beranda Saldo Live, Menu Pembayaran & Notifikasi Kafka
5. `/payments/transfer` - Transfer Internal & Antarbank BI-FAST (Preset `[TIMEOUT]`, `[REJECT]`, `[FORCE_DLQ]` + Lock Key)
6. `/payments/qris` - Bayar QRIS & Generate QR Merchant
7. `/payments/va` - Generate & Bayar Virtual Account
8. `/payments/ewallet` - Top-Up E-Wallet
9. `/payments/result/:id` - Status 5 Varian + Auto-Polling `202 PENDING_BANK` + Inquiry Worker + Uji Retry & `409`
10. `/history` - Riwayat Transaksi (Pagination + Filter 5 Status & Rail + Correlation ID)
11. `/arusmodal` - Overview & Cek Eligibilitas UMKM (>= 3 Bulan)
12. `/arusmodal/consent` - Pusat Consent Eksplisit & Pencabutan (UU PDP 27/2022)
13. `/arusmodal/apply` - Pengajuan Pembiayaan & Skor Awal Transparan
14. `/arusmodal/applications/:id` - Status Keputusan Mitra OJK, Jadwal VA Cicilan & Reminder H-3/H-1/Hari H
15. `/b2b/portal` - Dashboard Merchant B2B (API Key Tersamarkan, Rate Limit RPM, Webhook HMAC)
16. `/b2b/sandbox` - B2B API Sandbox & OpenAPI `/v1` Explorer
17. `/partner/arusmodal` - Portal Mitra BPR/Pindar Berizin OJK (Cek SLIK & Pencairan Rail FLOP)
18. `/ops/reconciliation` - Dashboard Rekonsiliasi Otomatis (< 30 Menit) & Audit Ledger
19. `/ops/observability` - Console Pelacakan `X-Correlation-ID`, Inquiry Worker & Replay Kafka DLQ

---

## 7 Akun Seed Demo (Password: `password123`)

| Username | Role | Keterangan |
|---|---|---|
| `andi` | `INDIVIDU` | Saldo Rp100.000, KYC Verified |
| `budi` | `UMKM` | Warung Kopi Budi, saldo Rp500.000, **4 bulan metrik** (Eligible ArusModal) |
| `citra` | `UMKM` | Batik Citra, saldo Rp250.000, **1 bulan metrik** (Demo belum eligible < 3 bulan) |
| `merchant_kopi` | `MERCHANT_B2B` | PT Kopi Nusantara Sejahtera, saldo Rp1.000.000 |
| `mitra_bpr` | `MITRA_OJK` | PT BPR Sejahtera Mandiri Berizin OJK |
| `finance_ops` | `OPS_FINANCE` | Tim Rekonsiliasi Otomatis & Ledger Audit |
| `sre_cs` | `OPS_CS` | Tim CS/SRE Observability, Inquiry & DLQ Replay |

---

## Cara Menjalankan Proyek (Tanpa Docker / Tanpa Database)

1. Pasang seluruh dependensi:
   ```bash
   npm run install:all
   ```
2. Jalankan seluruh layanan (`flop-external-mocks` :4000, `flop-payment-api` :3000, dan `flop-client` :5173) dalam 1 perintah:
   ```bash
   npm run dev
   ```
3. Buka browser ke `http://localhost:5173`.
4. Untuk verifikasi otomatis:
   ```bash
   npm run build
   npm test --prefix flop-payment-api
   npm run verify:db
   npm run test:chaos
   ```

