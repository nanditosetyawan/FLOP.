Bertindaklah sebagai Staff Design Systems Architect & Technical Product Manager spesialis fintech prototyping.

Tugasmu adalah MEREVISI file `PRD.md` prototipe HTML FLOP dari v1 ke v2 secara mendalam dan presisi (deeper, not bigger). Fokus revisi ini adalah mengunci arsitektur **Hybrid Viewport (Mobile View + Desktop View + Split-Screen Integration Inspector)** tanpa menimbulkan regresi sedikit pun pada kontrak fungsional, API, dan regulasi yang sudah ada di v1.

---

### 1. ATURAN ANTI-REGRESI (NON-NEGOTIABLE)
Pertahankan 100% spesifikasi inti dari `PRD.md` v1:
- Tepat **19 halaman aplikasi** (Halaman 1–13 Flop App, Halaman 14–18 ArusModal, Halaman 19 Dashboard Merchant). Komponen backend DILARANG dihitung sebagai halaman ke-20.
- Tepat **5 status transaksi** (`COMPLETED`, `PENDING_BANK`, `FAILED`, `REJECTED`, `REVERSED`), mesin simulasi Idempotency 4 lapis (Replay Response vs `409 Conflict` format RFC 7807), dan Inquiry Worker.
- Kepatuhan **UU PDP 27/2022** (consent ArusModal terpisah, eksplisit, tercatat, dan bisa dicabut/revoke di Profil) serta **OJK/SLIK** (mitra BPR/pindar berizin yang cek SLIK & memutus kredit, bukan Flop).
- Sinkronisasi fase mengacu pada **Phase 1–4** Gantt Chart Roadmap.
- Design system ketat: teks utama hitam (`#111827`/`#000000`), latar putih (`#FFFFFF`), tanpa teks utama berwarna biru, dan nol secret API penuh di Halaman 19.

---

### 2. SPESIFIKASI BARU YANG WAJIB DISUNTIKKAN KE `PRD.md` v2

Tambahkan bagian terstruktur **"Arsitektur Layout & Hybrid Viewport Contract"** yang merinci kontrak teknis berikut secara deterministik:

1. **Tiga Mode Viewport Resmi (Auto-Switching Matrix):**
   - **Mode A — Mobile-in-Desktop Split View (Default untuk Halaman 1–18 saat dibuka di layar desktop ≥1024px):**
     - Kolom Kiri: Frame perangkat mobile dengan lebar fix `390px` dan tinggi adaptif `min(844px, calc(100vh - 96px))` agar nyaman direkam di layar laptop `1366×768` maupun `1920×1080` tanpa perlu zoom-out browser.
     - Kolom Kanan: **Integration & Architecture Inspector** tampil *side-by-side* (selalu terlihat secara default, bisa di-collapse) untuk memperlihatkan live log Kong Gateway, Idempotency-Key, Redis/PostgreSQL, Outbox/Kafka, dan RFC 7807 secara real-time saat tombol di frame HP diklik.
   - **Mode B — Desktop B2B Workspace (Auto-switch saat masuk Halaman 19: Dashboard Merchant):**
     - Frame HP `390px` dan Bottom Navigation otomatis HILANG; area utama melebar menjadi Desktop Dashboard (`max-width: 1280px`, responsif mulai `1024px`) dengan top navigation bar khusus merchant agar tabel transaksi, status API `/v1`, masked API key, dan status webhook tampil lega dan terpisah dari alur ritel.
     - Integration Inspector otomatis berubah menjadi **Collapsible Side/Bottom Drawer** (default tertutup atau mini-bar dengan tombol toggle cepat) agar tidak memotong kolom tabel merchant.
   - **Mode C — Native Mobile Fallback (Saat file HTML dibuka langsung di browser HP `<768px`):**
     - Bezel/frame desktop dan tata letak *split-screen* otomatis dilepas; Halaman 1–18 tampil `100vw × 100dvh` penuh seperti aplikasi native.
     - Integration Inspector berubah menjadi *bottom sheet drawer* lewat tombol floating kecil.
     - Halaman 19 mengaktifkan *horizontal scroll wrapper* yang aman pada tabel merchant.

2. **Aturan CSS Containment & Anti-Layout-Bug (Wajib Tertulis Eksplisit):**
   - **Isolasi Elemen Fixed:** `App Bar` (sticky top), `Bottom Navigation` (4 tab: Beranda, Riwayat, Notifikasi, Profil), `Toast`, dan `Modal Konfirmasi / Input PIN` WAJIB terkunci di dalam batas kontainer `390px` (menggunakan `position: relative` + *containing block* internal dan *scroll area* terpisah pada body frame), BUKAN menempel ke viewport browser desktop.
   - **Aturan Visibilitas Bottom Navigation:** Tampil HANYA di halaman root ritel (Beranda, Riwayat, Notifikasi, Profil) dan disembunyikan di halaman alur transaksional/fokus (Login, KYC, Transfer, Konfirmasi, Status, Detail, QRIS, VA, Top Up, seluruh alur ArusModal 14–18, serta Halaman 19 Merchant).
   - **Pemisahan Demo Chrome vs UI Aplikasi:** Floating Demo Bar (Page Switcher 1–19, Stepper Demo 3–5 menit, tombol Toggle Inspector, badge disclaimer *"Visual & Interaction Prototype — Bukan Backend Production"*) diletakkan di luar frame aplikasi sehingga batas antara alat presentasi dan UI FLOP terlihat jelas saat direkam.

3. **Pemetaan Komponen & Layout per Kelompok Halaman:**
   - Sertakan tabel ringkas pemetaan Halaman 1–19 yang menambahkan kolom: `Viewport Mode`, `App Bar / Nav Type`, dan `Default Inspector State`.

4. **Tambahkan Section "Changelog v1 → v2" & "Viewport Acceptance Test Cases":**
   - Tulis minimal 6 *test case* objektif (Pass/Fail) berbasis ukuran layar DevTools (`1366×768`, `1920×1080`, `390×844`) untuk memverifikasi nol *horizontal overflow*, isolasi modal/bottom nav, transisi Halaman 18 → 19, dan tidak adanya regresi 19 halaman.

---

### 3. SELF-VERIFICATION SEBELUM FINALISASI
Di bagian akhir dokumen (atau ringkasan respons), tampilkan checklist audit Pass/Fail yang membuktikan:
1. Seluruh 19 halaman dan kontrak v1 masih utuh tanpa ada yang terhapus.
2. Ketiga Mode Viewport (A, B, C) sudah punya angka piksel/breakpoint eksplisit.
3. Aturan containment untuk Bottom Nav & Modal di dalam frame `390px` tertulis jelas.
4. Ada *Viewport Acceptance Test Cases* yang bisa langsung dijadikan acuan QA saat *coding* HTML nanti.
5.