# Product Requirements Document (PRD v2): Prototipe Interaktif FLOP

| Atribut | Keterangan |
|---|---|
| **Nama Produk** | FLOP (Platform Pembayaran & Ekspansi Pembiayaan UMKM ArusModal) |
| **Versi Dokumen** | v2 (Mengunci Hybrid Viewport Contract tanpa regresi kontrak v1) |
| **Acuan Utama** | Enterprise Integration Roadmap Kelompok 04 (Skenario B: Fintech) |
| **Status Prototipe** | Visual & Interaction Prototype - Simulasi Klien & Hardcoded Mock DB (Bukan Backend Production) |

---

## 1. Aturan Anti-Regresi (Kontrak Inti v1)

Seluruh kontrak inti tetap dipertahankan 100%:
- **Tepat 19 halaman aplikasi** (backend, gateway, broker, dan inspector tidak dihitung sebagai halaman ke-20).
- **5 status transaksi resmi:** `COMPLETED` (`SUCCESS` internal), `PENDING_BANK`, `FAILED`, `REJECTED`, `REVERSED`.
- **Idempotency 4 Lapis** (Redis-sim `SET NX`, Mock DB `idempotency_records` fallback + `409 Conflict` RFC 7807, Adapter Bank `external_ref_id` + Inquiry Worker, Kafka Consumer `processed_events`).
- **Kepatuhan UU PDP 27/2022 & OJK/SLIK:** Consent ArusModal terpisah, eksplisit, tercatat timestamp, dapat dicabut (`REVOKED`) di Profil/Consent, serta cek SLIK dan keputusan kredit dilakukan Mitra BPR/Pindar berizin OJK (bukan FLOP).
- **Sinkronisasi Fase Roadmap:** Phase 1 (Bulan 1-2 Foundation), Phase 2 (Bulan 3-6 Data Layer & Idempotency), Phase 3 (Bulan 7-9 Outbox & Kafka), Phase 4 (Bulan 10-12 B2B & ArusModal Pilot).
- **Keamanan & Design System:** Nol teks utama berwarna biru, nol secret API penuh tampil default di DOM Halaman B2B, palet mengikuti `design.md` + permukaan terang kontras tinggi dengan toggle Dark/Light lolos WCAG AA (`>= 4.5:1`).

---

## 2. Arsitektur Layout & Hybrid Viewport Contract

### 2.1 Tiga Mode Viewport Resmi (Auto-Switching Matrix)

1. **Mode A: Mobile-in-Desktop Split View (Default untuk halaman ritel & ArusModal saat lebar layar >= 1024px)**
   - **Kolom Kiri:** Frame perangkat mobile dengan lebar fix `390px` dan tinggi adaptif `min(844px, calc(100dvh - 120px))` agar proporsional di layar `1366x768` maupun `1920x1080` tanpa zoom-out browser.
   - **Kolom Kanan:** **Integration & Architecture Inspector** tampil berdampingan (*side-by-side*) secara default (dapat di-collapse), menampilkan request HTTP ke `/api/v1`, `X-Correlation-ID`, status Idempotency 4 Lapis, log Outbox/Kafka/DLQ, serta JSON RFC 7807 secara langsung.
2. **Mode B: Desktop B2B & Ops Workspace (Auto-switch untuk Portal Merchant B2B, B2B Sandbox, Portal Mitra OJK, Ops Finance, Ops CS/SRE)**
   - Frame HP `390px` dan Bottom Navigation otomatis hilang; area utama melebar hingga `max-width: 1280px` (responsif mulai `1024px`) dengan top navigation khusus workspace.
   - Integration Inspector otomatis berubah menjadi **Collapsible Side/Bottom Drawer** (default tertutup dengan tombol toggle cepat di Floating Demo Bar) agar tabel transaksi, masked API key, dan trace log tampil lega.
3. **Mode C: Native Mobile Fallback (Saat dibuka pada viewport < 768px)**
   - Bezel desktop dan split-screen dilepas; halaman ritel tampil penuh `100%` lebar mengikuti kontainer tanpa horizontal overflow.
   - Integration Inspector menjadi bottom sheet drawer yang dibuka lewat tombol toggle ringkas.
   - Tabel workspace mengaktifkan horizontal scroll wrapper yang terkandung (`overflow-x: auto`).

### 2.2 Aturan CSS Containment & Anti-Layout-Bug

- **Isolasi Elemen Fixed:** `App Bar` (sticky top), `Bottom Navigation` (Beranda, Riwayat, Notifikasi/KYC, Profil), `Toast`, dan `Modal Konfirmasi / Input PIN` terkunci di dalam batas kontainer `390px` (memakai `position: relative` + `transform: translateZ(0)` / `contain: layout` sebagai *containing block* internal dan area scroll terpisah di body frame), bukan menempel ke viewport browser desktop.
- **Aturan Visibilitas Bottom Navigation:** Tampil hanya di halaman root ritel (`/dashboard`, `/history`, `/kyc`), disembunyikan di halaman alur fokus/transaksional (`/`, `/login`, `/payments/*`, `/arusmodal/*`, serta Mode B workspace `/b2b/*`, `/partner/*`, `/ops/*`).
- **Pemisahan Demo Chrome vs UI Aplikasi:** Floating Demo Bar (Page Switcher 1-19, Guided Demo Stepper 6 langkah, Toggle Inspector, Toggle Light/Dark Theme, badge disclaimer *"Visual & Interaction Prototype - Simulasi Klien & Mock DB, Bukan Backend Production"*) diletakkan di luar frame aplikasi.

---

## 3. Pemetaan Komponen & Layout 19 Halaman

| No | Halaman | Route | Viewport Mode | App Bar / Nav Type | Default Inspector |
|---|---|---|---|---|---|
| 1 | Landing & Role Switcher (Hero Smoke) | `/` | Editorial Full-Width | Top Editorial Nav | Drawer Tertutup |
| 2 | Login & Register (Quick Seed) | `/login` | Mode A (`390px`) / C | App Bar (Tanpa Bottom Nav) | Side-by-Side Open |
| 3 | Profil, KYC & Consent Manager | `/kyc` | Mode A (`390px`) / C | App Bar + Bottom Nav | Side-by-Side Open |
| 4 | Beranda (Individu / UMKM) | `/dashboard` | Mode A (`390px`) / C | App Bar + Bottom Nav | Side-by-Side Open |
| 5 | Transfer (Internal & BI-FAST) | `/payments/transfer` | Mode A (`390px`) / C | Back App Bar | Side-by-Side Open |
| 6 | QRIS (Generate & Bayar) | `/payments/qris` | Mode A (`390px`) / C | Back App Bar | Side-by-Side Open |
| 7 | Virtual Account (Generate & Bayar) | `/payments/va` | Mode A (`390px`) / C | Back App Bar | Side-by-Side Open |
| 8 | Top-Up E-Wallet | `/payments/ewallet` | Mode A (`390px`) / C | Back App Bar | Side-by-Side Open |
| 9 | Status & Hasil Transaksi | `/payments/result/:id` | Mode A (`390px`) / C | Back App Bar | Side-by-Side Open |
| 10 | Riwayat Transaksi & Struk | `/history` | Mode A (`390px`) / C | App Bar + Bottom Nav | Side-by-Side Open |
| 11 | ArusModal Overview & Eligibility | `/arusmodal` | Mode A (`390px`) / C | Back App Bar | Side-by-Side Open |
| 12 | Pusat Consent UU PDP | `/arusmodal/consent` | Mode A (`390px`) / C | Back App Bar | Side-by-Side Open |
| 13 | Pengajuan & Skor Awal Transparan | `/arusmodal/apply` | Mode A (`390px`) / C | Back App Bar | Side-by-Side Open |
| 14 | Status Mitra OJK & VA Cicilan | `/arusmodal/applications/:id` | Mode A (`390px`) / C | Back App Bar | Side-by-Side Open |
| 15 | Dashboard Merchant B2B | `/b2b/portal` | Mode B (`1280px`) | Desktop Workspace Top Bar | Drawer Tertutup |
| 16 | B2B API Sandbox (`/v1`) | `/b2b/sandbox` | Mode B (`1280px`) | Desktop Workspace Top Bar | Drawer Tertutup |
| 17 | Portal Mitra Berizin OJK | `/partner/arusmodal` | Mode B (`1280px`) | Desktop Workspace Top Bar | Drawer Tertutup |
| 18 | Ops Finance: Rekonsiliasi & Audit | `/ops/reconciliation` | Mode B (`1280px`) | Desktop Workspace Top Bar | Drawer Tertutup |
| 19 | Ops CS/SRE: Trace, Inquiry & DLQ | `/ops/observability` | Mode B (`1280px`) | Desktop Workspace Top Bar | Drawer Tertutup |

---

## 4. Changelog v1 -> v2 & Viewport Acceptance Test Cases

- **v1 -> v2:** Menambahkan Auto-Switching Hybrid Viewport Matrix (Mode A/B/C), isolasi CSS containment untuk elemen fixed di dalam frame `390px`, pemisahan Floating Demo Bar dari UI produk, serta penyelarasan rute 19 halaman penuh dari Landing Hero (dengan WebGL Fluid Smoke) hingga Portal B2B, Mitra OJK, dan Ops.

### Viewport Acceptance Test Cases
1. **TC-VP-01 (Desktop `1366x768`, Mode A):** Frame `390px` dan Inspector tampil side-by-side tanpa horizontal overflow (`scrollWidth <= innerWidth`), tinggi frame tidak terpotong di bawah viewport.
2. **TC-VP-02 (Desktop `1920x1080`, Mode A):** Bottom Navigation hanya tampil di halaman root ritel (`/dashboard`, `/history`, `/kyc`), tersembunyi di `/payments/transfer` dan `/arusmodal/*`.
3. **TC-VP-03 (Containment Modal/Toast di `390px`):** Membuka modal konfirmasi/struk di Mode A mengunci overlay di dalam batas `390px`, tidak menutupi panel Inspector kanan.
4. **TC-VP-04 (Transisi Mode A -> Mode B):** Navigasi dari `/dashboard` ke `/b2b/portal` atau `/ops/reconciliation` otomatis melepas bezel `390px`, melebarkan kanvas hingga `1280px`, dan melipat Inspector ke Drawer.
5. **TC-VP-05 (Mobile `390x844`, Mode C):** Frame desktop dan split-screen hilang, lebar konten `100%`, nol scroll horizontal, semua tombol >= `44px` tap target, tabel Mode B memiliki scroll horizontal terkandung.
6. **TC-VP-06 (Dual Theme & A11y):** Toggle Light/Dark mode pada Mode A, B, dan C menjaga seluruh teks >= `4.5:1`, tombol dan fokus ring jelas dengan `Tab`/`Enter`/`Escape`.

