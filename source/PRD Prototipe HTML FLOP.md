# Product Requirements Document (PRD): Prototipe HTML Interaktif FLOP

| Atribut | Keterangan |
|---|---|
| **Nama Produk** | FLOP (Platform Pembayaran & Ekspansi Pembiayaan UMKM ArusModal) |
| **Jenis Dokumen** | PRD Prototipe Web Interaktif (Single-File HTML) |
| **Acuan Utama** | Enterprise Integration Roadmap Kelompok 04 (Skenario B: Fintech) |
| **Target Output** | 1 file `index.html` (HTML, CSS, Vanilla JS tanpa build step) |
| **Status Prototipe** | Visual & Interaction Prototype (Simulasi Klien, Bukan Backend Production) |

---

## 1. Latar Belakang & Tujuan

FLOP adalah platform pembayaran hipotetis yang melayani transfer antarbank, QRIS, Virtual Account, top up e-wallet, riwayat transaksi, dan API B2B merchant, dengan perluasan **ArusModal** untuk pembiayaan UMKM. 

Dokumen ini menjadi acuan tunggal untuk membangun **prototipe HTML interaktif** yang bertujuan:
1. Memvisualisasikan seluruh alur pengguna pada **19 halaman aplikasi** secara dapat diklik (*clickable*).
2. Mensimulasikan perilaku arsitektur integrasi *To-Be* secara langsung di sisi klien—khususnya **Idempotency 4 Lapis**, penanganan **Bank Timeout (`PENDING_BANK`) + Inquiry Worker**, error standar **RFC 7807 (`409 Conflict`)**, serta **Consent UU PDP** dan batas peran **Mitra Berizin OJK/SLIK**.
3. Menjadi alat bantu demo presentasi (3–5 menit) tanpa mengklaim bahwa infrastruktur backend *production* sudah berjalan.

---

## 2. Batasan Keras & Kepatuhan Arsitektur

1. **Tepat 19 Halaman Aplikasi:** Tidak boleh kurang atau lebih. Komponen backend (Kong Gateway, NestJS Payment Orchestrator, Redis, PostgreSQL Ledger & Outbox, Adapter/ACL, Transactional Outbox, Apache Kafka, Dead Letter Queue, Inquiry Worker, OpenTelemetry) **bukan halaman aplikasi**, melainkan ditampilkan di dalam **Integration & Architecture Inspector Drawer**.
2. **Pemisahan Viewport:**
   - **Halaman 1–18 (Flop App & ArusModal):** Menggunakan *Mobile Viewport* (`390px` centered frame).
   - **Halaman 19 (Dashboard Merchant):** Otomatis beralih ke *Desktop Viewport* (lebar penuh/responsif).
3. **Sinkronisasi Penomoran Fase (Mengacu Gantt Chart Bab 8 Roadmap):**
   - **Phase 1 (Bulan 1–2) — Foundation:** Kong API Gateway, JWT, Rate Limit, RFC 7807, `X-Correlation-ID`.
   - **Phase 2 (Bulan 3–6) — Data Layer:** NestJS Payment Orchestrator, Idempotency 4 Lapis, State Machine Transaksi, Adapter Bank, Inquiry Worker.
   - **Phase 3 (Bulan 7–9) — Core Migration:** Transactional Outbox, Apache Kafka, Dead Letter Queue (DLQ), Consumer Notifikasi & Rekonsiliasi Otomatis (< 30 menit).
   - **Phase 4 (Bulan 10–12) — Optimization & Scale:** API B2B Merchant (`/v1`) & Pilot ArusModal (500 UMKM).
4. **Disclaimer Permanen:** Shell demo wajib menampilkan badge kecil: *"Visual & Interaction Prototype — Simulasi Klien (Bukan Backend Production)"*.

---

## 3. Design System & Aturan Visual

- **Warna Dasar:**
  - Teks utama: Hitam (`#111827` atau `#000000`). **Dilarang menggunakan warna biru untuk teks utama.**
  - Latar utama: Putih (`#FFFFFF`).
  - Permukaan sekunder: Abu terang (`#F9FAFB`) dengan garis batas tegas (`#E5E7EB`).
- **Tombol Aksi:**
  - Primer: Hitam solid (`#111827`) dengan teks putih.
  - Sekunder: Putih dengan border hitam/abu gelap dan teks hitam.
  - Nonaktif: Abu pudar dengan kursor `not-allowed`.
- **Badge Status Semantik (5 Status Resmi):**
  - `COMPLETED` / `DISETUJUI_MITRA`: Hijau.
  - `PENDING_BANK` / `MENUNGGU_MITRA` / Peringatan: Kuning/Amber.
  - `FAILED` / `REJECTED` / `DITOLAK_MITRA`: Merah.
  - `REVERSED`: Ungu gelap / Abu gelap.
- **Komponen Wajib:** App bar (judul + tombol kembali), Bottom Navigation (Beranda, Riwayat, Notifikasi, Profil), Kartu Saldo, Input (teks, nominal, dropdown bank/tujuan, PIN), Kartu Transaksi, Modal Konfirmasi/Hasil, Banner Consent & Peringatan, Tabel Ringkas Merchant.

---

## 4. Peta & Spesifikasi Fungsional 19 Halaman

### A. Flop App (Halaman 1–13 | Mobile 390px)

| No | Nama Halaman | Elemen & Fungsionalitas Utama | Alur Navigasi & Anotasi |
|---|---|---|---|
| 1 | **Login** | Input username/email, password, tombol Masuk, tautan Daftar. | Masuk -> Beranda (3). |
| 2 | **Verifikasi KYC** | Status identitas, unggah dokumen simulasi, tombol Kirim Verifikasi. | Anotasi: keluar via Adapter/ACL ke vendor KYC. |
| 3 | **Beranda** | Nama pengguna, saldo *live*, menu (Transfer, QRIS, VA, Top Up E-Wallet, ArusModal), riwayat singkat, akses Notifikasi & Profil, tombol demo ke Dashboard Merchant. | Hub utama ke seluruh layanan. |
| 4 | **Transfer** | Pilihan bank tujuan, nomor rekening, nominal, catatan, tombol Lanjut. | Lanjut -> Konfirmasi Transfer (5). |
| 5 | **Konfirmasi Transfer** | Ringkasan penerima, nominal, biaya, total debit, input PIN simulasi, **pemilih skenario demo** (Normal / Timeout / Retry / Mismatch). | Konfirmasi -> Status Transfer (6). |
| 6 | **Status Transfer** | Menampilkan 5 varian status: `COMPLETED`, `PENDING_BANK`, `FAILED`, `REJECTED`, `REVERSED`. Pada `PENDING_BANK`, tampil pesan jujur menunggu bank + tombol **"Jalankan Inquiry Worker"**. Tombol uji **Retry Aman** & **Payload Mismatch (409)**. | Lihat Detail -> Detail Transaksi (8). Coba Lagi -> Transfer (4). |
| 7 | **Riwayat Transaksi** | Daftar transaksi masuk/keluar, filter status (Semua + 5 status), pagination sederhana. | Klik item -> Detail Transaksi (8). |
| 8 | **Detail Transaksi** | `transaction_id`, jenis layanan, nominal, lawan transaksi, status, waktu, `X-Correlation-ID`, tombol "Lacak di Inspector". | API: `GET /v1/transfers/{id}`. |
| 9 | **QRIS** | Area pindai simulasi, unggah gambar QR, nominal, ringkasan, tombol Bayar. | Bayar -> Status Transfer (6) / Detail (8). Anotasi: Kong Gateway + Adapter/ACL. |
| 10 | **Virtual Account** | Pilihan bank, nomor VA, nominal, ringkasan, tombol Bayar. | Bayar -> Status Transfer (6) / Detail (8). Anotasi: Kong Gateway + Adapter/ACL. |
| 11 | **Top Up E-Wallet** | Pilihan e-wallet, nomor tujuan, nominal, ringkasan, tombol Lanjut. | Bayar -> Status Transfer (6) / Detail (8). Anotasi: Kong Gateway + Adapter/ACL. |
| 12 | **Notifikasi** | Daftar notif status transaksi, pengingat cicilan ArusModal, info keamanan. | Notif transaksi -> Detail (8). Notif cicilan -> Cicilan ArusModal (18). |
| 13 | **Profil** | Data pengguna, status KYC (tautan ke Hal. 2), **Manajemen & Pencabutan Consent ArusModal (UU PDP)**, keamanan akun, tombol Keluar. | Keluar -> Login (1). |

### B. ArusModal — Phase 4 UMKM (Halaman 14–18 | Mobile 390px)

| No | Nama Halaman | Elemen & Fungsionalitas Utama | Alur Navigasi & Anotasi |
|---|---|---|---|
| 14 | **ArusModal** | Penjelasan pembiayaan UMKM berbasis agregat transaksi, syarat awal, disclaimer peran Mitra Berizin OJK, tombol Mulai Pengajuan. | Jika belum consent / sudah dicabut -> Consent (15). Jika sudah consent -> Pengajuan (16). |
| 15 | **Consent ArusModal** | Penjelasan eksplisit data agregat (QRIS, VA, Transfer) yang dipakai, tujuan, retensi, hak mencabut consent, tombol Setuju / Batal. | Setuju (`POST /v1/consents`) -> Pengajuan (16). Terpisah dari consent aplikasi utama. |
| 16 | **Pengajuan ArusModal** | Input nominal, tenor, tujuan dana, serta **ringkasan skor awal yang dapat dijelaskan (*explainable*)** dari agregat transaksi. | Kirim (`POST /v1/arusmodal/applications`) -> Status ArusModal (17). |
| 17 | **Status ArusModal** | 3 varian status: `MENUNGGU_MITRA`, `DISETUJUI_MITRA`, `DITOLAK_MITRA` (dapat di-toggle untuk demo). Tidak menjanjikan approval sebelum keputusan mitra. | Jika disetujui -> Cicilan ArusModal (18). API: `GET /v1/arusmodal/applications/{id}`. |
| 18 | **Cicilan ArusModal** | Jadwal cicilan, nomor Virtual Account cicilan, status pembayaran, pengingat H-3, H-1, dan hari H. | Akses bayar cicilan via VA. |

### C. Merchant B2B — Phase 4 (Halaman 19 | Desktop Viewport)

| No | Nama Halaman | Elemen & Fungsionalitas Utama | Alur Navigasi & Anotasi |
|---|---|---|---|
| 19 | **Dashboard Merchant** | Ringkasan transaksi merchant, status API (`/v1`), status JWT & Rate Limit (Kong Gateway), **API Key tersamarkan** (contoh: `flp_live_••••••••89af`), status webhook, tabel transaksi merchant terbaru. | Dapat dibuka dari Beranda (3) atau Demo Bar untuk demo API B2B. Secret penuh **dilarang** tampil di DOM. |

---

## 5. Mesin Simulasi Integrasi & Kontrak API

### 5.1 Integration & Architecture Inspector Drawer
Panel geser (bukan halaman ke-20) yang selalu bisa dibuka dari semua halaman dan menampilkan secara *live*:
- **Tag Fase Roadmap** (Phase 1–4) yang relevan dengan halaman aktif.
- **HTTP Request & Response Trace:** Endpoint, Header (`Authorization: Bearer <masked>`, `Idempotency-Key`, `X-Correlation-ID`), dan body JSON.
- **Status Idempotency 4 Lapis:**
  1. Lapis 1: Redis (fast lookup).
  2. Lapis 2: PostgreSQL `idempotency_records` (canonical payload hash).
  3. Lapis 3: Adapter Bank (`external_ref_id`) & Inquiry Worker.
  4. Lapis 4: Kafka Consumer Dedup (`processed_events`).
- **Event & Rekonsiliasi Log:** Alur `Transactional Outbox -> Apache Kafka -> Consumer Notifikasi / Rekonsiliasi Otomatis / DLQ`.

### 5.2 Skenario Simulasi Wajib (Client-Side State Store)
1. **Transfer Normal (`COMPLETED`):** Saldo terdebit 1x, masuk Riwayat & Detail, event `transfer.completed` tercatat di Outbox/Kafka.
2. **Bank Timeout (`PENDING_BANK`) + Inquiry Worker:** Transaksi berstatus `PENDING_BANK` tanpa janji sukses. Klik **"Jalankan Inquiry Worker"** untuk menyelesaikan status menjadi `COMPLETED`, `FAILED`, `REJECTED`, atau `REVERSED` (saldo otomatis kembali jika gagal/reversed).
3. **Retry Aman (Same `Idempotency-Key` + Same Payload):** Menghasilkan **Replay Response (`200 OK` / cached)** dari Redis/PostgreSQL dan **saldo tidak berkurang dua kali**.
4. **Payload Mismatch (Same `Idempotency-Key` + Payload Berbeda):** Ditolak dengan respons standar **RFC 7807 (`application/problem+json`)** berstatus `409 Conflict` yang memuat `type`, `title`, `status`, `detail`, `instance`, dan `correlation_id`.

### 5.3 Kontrak Endpoint Inti (`/v1`)
- `POST /v1/transfers` — Inisiasi transfer (wajib header mutasi).
- `GET /v1/transfers/{id}` — Cek detail dan status transfer.
- `GET /v1/transfers` — Daftar riwayat transfer.
- `POST /v1/consents` — Pencatatan/pencabutan consent eksplisit ArusModal.
- `POST /v1/arusmodal/applications` — Pengajuan pembiayaan UMKM.
- `GET /v1/arusmodal/applications/{id}` — Status keputusan mitra ArusModal.

---

## 6. Kepatuhan Regulasi & Keamanan

- **OJK / SLIK:** Seluruh layar ArusModal dan Inspector wajib menegaskan bahwa **Mitra BPR atau Pindar berizin OJK** yang melakukan cek SLIK, mengambil keputusan persetujuan, menanggung risiko kredit, dan menyalurkan dana. FLOP tidak mengakses SLIK secara langsung dan tidak menyalurkan kredit atas nama sendiri.
- **UU PDP No. 27/2022:** Consent ArusModal bersifat eksplisit, terpisah dari consent aplikasi, tercatat dengan timestamp, dan **dapat dicabut (Revoke)** melalui halaman Profil (Hal. 13). Jika dicabut, sistem wajib meminta consent ulang sebelum pengajuan baru.
- **Keamanan Secret:** Halaman Dashboard Merchant (Hal. 19) hanya boleh menampilkan potongan akhir API key yang disamarkan.

---

## 7. Alat Bantu Presentasi (Floating Demo Bar)

Ditempatkan di luar *frame* aplikasi agar tidak merusak tampilan produk:
1. **Quick Page Switcher (1–19):** Dikelompokkan menjadi Flop App (1–13), ArusModal (14–18), dan Merchant (19).
2. **Panduan Demo Interaktif (3–5 Menit):** Stepper 6 langkah:
   - Langkah 1: Login & Beranda.
   - Langkah 2: Transfer `COMPLETED` + Uji Retry Replay + Uji `409 Conflict` (RFC 7807).
   - Langkah 3: Transfer `PENDING_BANK` + Jalankan Inquiry Worker.
   - Langkah 4: Riwayat & Detail Transaksi (`X-Correlation-ID`).
   - Langkah 5: ArusModal (Consent UU PDP -> Pengajuan & Skor Awal -> Status Mitra OJK -> Cicilan VA).
   - Langkah 6: Dashboard Merchant API B2B & Anotasi Kong Gateway.
3. **Tombol Toggle Integration Inspector.**

---

## 8. Kriteria Penerimaan (Objective QA Checklist)

Prototipe HTML dinyatakan siap demo apabila seluruh poin berikut berstatus **PASS**:
- [ ] Jumlah halaman aplikasi tepat **19** (13 Flop App, 5 ArusModal, 1 Merchant; backend hanya di Inspector Drawer).
- [ ] Seluruh 5 status transaksi (`COMPLETED`, `PENDING_BANK`, `FAILED`, `REJECTED`, `REVERSED`) dapat dipicu dan ditampilkan.
- [ ] Simulasi retry dengan `Idempotency-Key` dan payload sama **tidak** mengurangi saldo dua kali.
- [ ] Simulasi `Idempotency-Key` sama dengan payload berbeda menampilkan JSON valid berformat **RFC 7807** dengan status `409 Conflict`.
- [ ] Pencabutan Consent ArusModal di halaman Profil mengubah state menjadi `REVOKED` dan memblokir pengajuan baru hingga consent diberikan ulang.
- [ ] Peran Mitra BPR/Pindar berizin OJK untuk cek SLIK dan keputusan kredit tertulis jelas di layar ArusModal dan Inspector.
- [ ] Tidak ada teks utama berwarna biru dan tidak ada secret API penuh yang terekspos di DOM Halaman 19.
- [ ] Penomoran fase di seluruh anotasi sinkron dengan **Phase 1–4** pada Gantt Chart Roadmap.
- [ ] Seluruh tombol utama terhubung dalam alur navigasi tanpa ada halaman yatim (*orphan screen*).