Enterprise Integration Roadmap Flop - Kelompok 04 

# **Enterprise Integration Roadmap Flop** 

## **Identitas** 

|**Item**|**Isi**|
|---|---|
|Mata kuliah|Integrasi Aplikasi Korporasi|
|Tugas|Tugas Akhir Enterprise Integration Roadmap|
|Skenario|B Fintech|
|Kelompok|Kelompok 04|
|Organisasi|Flop|
|Jenis organisasi|Hipotetis|
|Produk perluasan|ArusModal|
|Folder submit|kel-04/minggu-15/ROADMAP.md|
|Judul video|IAK 2026 - Kel-04 - Flop|
|Link video YouTube Unlisted|TODO isi setelah video diunggah|
|Tanggal rekaman video|TODO isi tanggal rekaman|



Flop adalah platform pembayaran hipotetis untuk transfer antarbank, QRIS, Virtual Account, dan top up e- wallet. ArusModal adalah produk perluasan Fase 3 untuk pembiayaan UMKM berbasis data transaksi. Penyaluran pembiayaan dilakukan mitra BPR atau pindar berizin OJK. Flop bukan bank dan bukan lender. 

Semua angka pengguna, transaksi, biaya, manfaat, dan ROI dalam dokumen ini adalah asumsi draf untuk latihan roadmap. Angka tersebut bukan data asli perusahaan mana pun. 

IAK Tugas Akhir - Skenario B Fintech - Halaman 1 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

## **Daftar Kontribusi** 

|**Nama**|**NIM**|**Kontribusi**|**Persentase**|
|---|---|---|---|
|Ardi Gunawan Pratama|124240115|Koordinasi, Bab 1, Bab 8, integrasi dokumen|18%|
|Sultannang Nandito<br>Setiyawan|124240083|Bab 2, Bab 4, analisis As-Is dan gap|17%|
|Wilda Ghoniyu Jiddan|124240085|Bab 3, Bab 5, arsitektur To-Be dan tech stack|17%|
|Rafid Ihsan Naufal|124240095|Bab 6, governance, keamanan, UU PDP|16%|
|Achmad Maulana|124240112|Bab 7, biaya, manfaat, ROI|16%|
|Bagus Fajjar Pambudi|124240108|Bab 3 sampai Bab 5 bagian pembayaran, idempotency,<br>demo|16%|
|Total|||100%|



NIM dan persentase kontribusi wajib dikonfirmasi ulang oleh semua anggota sebelum submit. 

# **1. Executive Summary** 

Flop melayani pembayaran digital untuk individu, UMKM, dan merchant. Layanan utamanya adalah transfer BIFAST, QRIS, Virtual Account, top up e-wallet, riwayat transaksi, dan API B2B untuk merchant. Masalah utama Flop bukan kekurangan fitur pembayaran. Masalah utamanya adalah integrasi yang belum aman untuk dana pengguna dan belum mudah diperluas ke mitra baru. 

Kondisi As-Is Flop masih berupa satu backend monolit dan satu database PostgreSQL. Aplikasi pengguna dan merchant menembak langsung ke backend monolit. Backend monolit memanggil bank, switching, vendor KYC, dan vendor notifikasi secara sinkron. Tidak ada API Gateway, tidak ada Idempotency-Key, tidak ada state machine transaksi yang eksplisit, dan tidak ada message broker. Akibatnya retry dapat berisiko debet ganda, bank timeout dapat membuat status menggantung, vendor lambat dapat memblokir transfer, dan rekonsiliasi masih manual memakai CSV selama 4 sampai 6 jam per hari. 

Roadmap ini mengubah Flop menjadi arsitektur API-first, idempotent, dan event-driven dalam 12 bulan. Fondasinya adalah Kong API Gateway, NestJS Payment Orchestrator, Redis untuk idempotency cepat, PostgreSQL untuk ledger dan outbox, Adapter atau Anti-Corruption Layer untuk bank dan vendor, Transactional Outbox, Apache Kafka, Dead Letter Queue, Inquiry Worker, dan observability berbasis X-Correlation-ID. Migrasi dilakukan bertahap dengan Strangler Fig agar trafik pembayaran tetap berjalan. 

Di atas fondasi pembayaran yang aman, Flop meluncurkan ArusModal pada Fase 3. ArusModal memakai data transaksi QRIS, Virtual Account, dan transfer UMKM dengan consent eksplisit untuk membantu penilaian pembiayaan. Mitra BPR atau pindar berizin OJK melakukan cek SLIK, memutuskan persetujuan, menanggung risiko kredit, dan menyalurkan dana. Flop menyediakan data agregat ber-consent, rail pencairan, Virtual Account cicilan, reminder, dan dashboard status. 

Target 12 bulan adalah nol debet ganda, status transaksi menggantung di bawah 0,5 persen, rekonsiliasi di bawah 30 menit, onboarding mitra baru 2 sampai 3 minggu, dan pilot ArusModal untuk 500 UMKM. Investasi roadmap adalah Rp5.600 juta dengan opex tambahan Rp900 juta per tahun. Manfaat penuh adalah Rp4.800 juta per tahun. ROI tiga tahun adalah 37 persen dengan balik modal sekitar bulan ke-27. 

IAK Tugas Akhir - Skenario B Fintech - Halaman 2 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

|**Indikator**|**As-Is**|**Target To-Be**|
|---|---|---|
|Debet ganda|Berisiko karena retry tidak idempotent|0|
|Status transaksi menggantung|1,8 persen|Di bawah 0,5 persen|
|Rekonsiliasi harian|4 sampai 6 jam dan selisih diketahui H+1|Di bawah 30 menit|
|Onboarding mitra baru|6 sampai 8 minggu|2 sampai 3 minggu|
|Audit transaksi|Log tercampur dan sulit dilacak|Audit trail dengan X-Correlation-ID|
|ArusModal|Belum ada|Pilot 500 UMKM dengan consent tercatat|



# **2. As-Is Architecture Assessment** 

## **2.1 Profil organisasi dan layanan** 

Flop adalah organisasi hipotetis pada skenario B Fintech. Pengguna utamanya adalah individu, UMKM, merchant B2B, mitra BPR atau pindar, serta tim internal CS dan Finance. Layanan pembayaran yang sudah berjalan adalah transfer antarbank, QRIS, Virtual Account, top up e-wallet, riwayat transaksi, dan dukungan operasional untuk komplain serta rekonsiliasi. 

UMKM adalah pengguna penting karena mereka memakai Flop untuk menerima pembayaran dan sekaligus membutuhkan modal kerja. Data transaksi UMKM menunjukkan volume, frekuensi, stabilitas, dan pola musim usaha. Pada kondisi As-Is data tersebut belum dipakai untuk penilaian pembiayaan. UMKM tetap harus mengajukan pinjaman terpisah dengan agunan dan riwayat kredit formal. 

## **2.2 Inventaris komponen As-Is** 

|**Komponen**|**Kondisi As-Is**|**Catatan**|
|---|---|---|
|Flop App dan<br>Merchant API|Menembak langsung ke backend monolit|Belum ada API Gateway|
|Backend monolit|Menangani auth sederhana, saldo, transfer, notifikasi,<br>laporan, dan integrasi vendor|Semua logika tercampur dalam satu<br>aplikasi|
|PostgreSQL tunggal|Menyimpan pengguna, saldo, mutasi, dan laporan|Belum ada tabel outbox dan<br>idempotency records|
|Layanan eksternal|Bank, switching, vendor KYC, vendor notifikasi dipanggil<br>HTTP sinkron|Belum ada Adapter atau Anti-<br>Corruption Layer|
|Operasional Finance<br>dan CS|Rekonsiliasi memakai export CSV dan pengecekan<br>manual|Selisih baru diketahui H+1|



IAK Tugas Akhir - Skenario B Fintech - Halaman 3 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

## **2.3 Pemetaan kapabilitas As-Is** 

|**Kapabilitas**|**Lokasi As-Is**|**Masalah**|
|---|---|---|
|Auth dan akses API|Backend monolit|Tidak ada rate limit dan versioning terpusat|
|KYC|Vendor eksternal dipanggil monolit|Format vendor masuk ke kode inti|
|Fraud dan AML dasar|Aturan sederhana di monolit|Belum ada event dan audit trail terpisah|
|Ledger dan saldo|PostgreSQL tunggal|Update saldo sinkron tanpa state machine|
|Notifikasi|Dipanggil di dalam request transfer|Gagal notifikasi dapat mengganggu<br>transfer|
|CRM dan CS|Data komplain tersebar di log dan catatan<br>operasional|Status transaksi sulit dilacak|
|Accounting dan<br>laporan|Export CSV dan proses manual|Rekonsiliasi lambat|
|Data transaksi UMKM|Tersimpan sebagai mutasi pembayaran|Belum menjadi agregat kinerja usaha|
|Pembiayaan UMKM|Belum ada|Tidak ada consent, scoring, dan integrasi<br>mitra|



## **2.4 Diagram As-Is** 

|Flop App dan Merc|hant|**→**|Backend Monoli|t<br>**→**<br>Postgr|eSQL Tunggal|
|---|---|---|---|---|---|
|Backend Monolit|**→**|Bank|dan Switching|Vendor KYC|Vendor Notifikasi|
|Export CSV<br>**→**|Fin|ance d|an CS Manual|||



IAK Tugas Akhir - Skenario B Fintech - Halaman 4 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

## **2.5 Masalah utama As-Is** 

|**Masalah**|**Dampak**|
|---|---|
|Tanpa Idempotency-Key|Retry jaringan atau tap dua kali berisiko debet ganda|
|Tanpa state machine|Bank timeout membuat status transaksi menggantung|
|Panggilan sinkron ke vendor|Vendor lambat ikut memblokir transfer|
|Tanpa API Gateway|Auth, rate limit, versioning, dan format error tidak seragam|
|Tanpa Adapter atau ACL|Format bank dan vendor mengunci kode inti|
|Tanpa message broker|Notifikasi dan laporan ikut membebani request transfer|
|Rekonsiliasi CSV manual|Finance bekerja 4 sampai 6 jam per hari|
|Monolit sulit disambung mitra|Onboarding mitra baru butuh 6 sampai 8 minggu|
|Data UMKM belum dipakai|UMKM sulit membuktikan kinerja usaha untuk pembiayaan|



# **3. To-Be Architecture Vision** 

## **3.1 Prinsip arsitektur** 

Arsitektur To-Be memakai lima prinsip. Pertama, semua akses masuk melalui API Gateway berversi. Kedua, setiap mutasi dana harus idempotent. Ketiga, ledger tetap memakai database ACID. Keempat, efek samping asinkron dipisahkan dari request transfer melalui Transactional Outbox dan Kafka. Kelima, integrasi bank, vendor, SLIK melalui mitra, dan mitra pembiayaan dibungkus Adapter atau Anti-Corruption Layer. 

Prototype integrasi dan idempotency pada roadmap ini adalah bukti rancangan Fase 1 dan Fase 2. Prototype tidak menggantikan roadmap enterprise. Bukti kode atau hasil uji hanya boleh diklaim final jika link repo atau hasil ujinya dilampirkan sebelum submit. 

## **3.2 Diagram To-Be** 



<!-- Start of picture text -->
App dan Merchant API → Kong Gateway → NestJS Orchestrator → Adapter Bank<br>Redis Idempotency PostgreSQL Ledger dan Outbox Inquiry Worker<br>Outbox Relay → Kafka → Notifikasi dan Rekonsiliasi DLQ<br>Fase 3 ArusModal → Mitra Berizin → SLIK OJK<br><!-- End of picture text -->

IAK Tugas Akhir - Skenario B Fintech - Halaman 5 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

## **3.3 API utama** 

|**Endpoint**|**Fungsi**|
|---|---|
|POST /v1/transfers|Membuat transfer baru dengan Idempotency-Key|
|GET /v1/transfers/{id}|Mengecek status satu transfer|
|GET /v1/transfers?page=1&limit=20|Melihat daftar transfer dengan pagination page dan limit|
|POST /v1/consents|Mencatat consent UMKM untuk scoring ArusModal|
|POST /v1/arusmodal/applications|Mengajukan pembiayaan ArusModal pada Fase 3|
|GET /v1/arusmodal/applications/{id}|Mengecek status pengajuan ArusModal|



Header wajib untuk request mutasi adalah Authorization Bearer JWT, Idempotency-Key, dan X-Correlation-ID. Error memakai RFC 7807 dengan format application/problem+json. Respons daftar memakai envelope data dan meta. 

## **3.4 Idempotency 4 lapis** 

|**Lapis**|**Mekanisme**|**Kegagalan yang dijaga**|
|---|---|---|
|Lapis 1 Redis|SET NX untuk kunci IN_PROGRESS, hash SHA-256 payload, replay<br>response COMPLETED|Race request paralel dan<br>retry jaringan|
|Lapis 2<br>PostgreSQL|idempotency_records menyimpan actor, endpoint, hash, status,<br>response, dan unique constraint mutasi|Redis gagal dan race<br>internal|
|Lapis 3 Adapter<br>Bank|external_ref_id deterministik, status PENDING_BANK, Inquiry<br>Worker|Bank timeout dan hasil<br>bank belum final|
|Lapis 4 Kafka<br>Consumer|processed_events dengan unique event_id dan transaksi lokal untuk<br>efek database|Kafka at-least-once dan<br>pesan ganda|



Idempotency-Key terikat pada actor, endpoint, dan hash payload kanonik. Status IN_PROGRESS memakai lease pendek agar request yang crash tidak mengunci key terlalu lama. Response COMPLETED disimpan minimal 24 jam. Key yang sama dengan payload berbeda menghasilkan 409 Conflict. Transfer yang diterima tetapi belum final dari bank menghasilkan 202 Accepted dengan status PENDING_BANK. 

IAK Tugas Akhir - Skenario B Fintech - Halaman 6 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

## **3.5 Sequence skenario transfer** 

|**Skenario**|**Hasil**|
|---|---|
|Request baru K1|Debit dan outbox satu transaksi, response 201|
|Retry K1 payload sama|Replay 201 tanpa debit ulang|
|K1 payload berbeda|409 Conflict RFC 7807|
|Bank timeout|202 Accepted PENDING_BANK lalu Inquiry Worker|



## **3.6 Alur ArusModal Fase 3** 

1. UMKM memakai Flop untuk QRIS, Virtual Account, atau transfer minimal tiga bulan sebagai asumsi draf. 

2. UMKM mengajukan pembiayaan dan memberi consent eksplisit yang terpisah dari consent aplikasi. 

3. Flop menghitung skor awal dari agregat volume, frekuensi, stabilitas, dan musim transaksi serta laporan keuangan sederhana. 

4. Mitra BPR atau pindar berizin OJK melakukan cek SLIK dan memutuskan persetujuan, tenor, serta risiko. 

5. Pencairan dari mitra diteruskan melalui rail pembayaran Flop ke rekening UMKM. 

6. Cicilan ditagih melalui Virtual Account dan reminder H-3, H-1, dan hari H. 

7. Penunggakan mengikuti kesepakatan mitra. Flop tidak menagih di luar kesepakatan dan tidak memakai data di luar consent. 

IAK Tugas Akhir - Skenario B Fintech - Halaman 7 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

# **4. Gap Analysis & Migration** 

## **4.1 Klasifikasi KEEP CHANGE GAP RETIRE** 

|**Gap**|**As-Is**|**To-Be**|**Klasifikasi**|**Prioritas**|
|---|---|---|---|---|
|G1 Pintu masuk<br>API|Aplikasi langsung ke<br>monolit|Kong Gateway, JWT, rate limit, RFC 7807|GAP|Tinggi|
|G2 Duplikasi<br>mutasi|Tanpa Idempotency-Key|Idempotency 4 lapis|GAP|Tinggi|
|G3 Orkestrasi<br>transfer|Update sinkron tanpa state|Orchestrator, state machine, Inquiry Worker|CHANGE|Tinggi|
|G4 Integrasi vendor|HTTP langsung dari<br>monolit|Adapter atau ACL dan circuit breaker|CHANGE|Tinggi|
|G5 Komunikasi hilir|Notifikasi dan laporan di<br>request|Transactional Outbox, Kafka, DLQ|GAP|Sedang|
|G6 Rekonsiliasi|CSV manual 4 sampai 6<br>jam|Consumer rekonsiliasi otomatis|CHANGE|Sedang|
|G7 Audit dan<br>observability|Log tercampur|Audit trail dan X-Correlation-ID|GAP|Sedang|
|G8 ArusModal|Belum ada consent,<br>scoring, dan mitra|Consent, scoring awal, Adapter mitra, VA<br>cicilan|GAP|Sedang|
|PostgreSQL ledger|Database ACID sudah ada|Tetap dipertahankan dan ditambah outbox<br>serta idempotency records|KEEP|Tinggi|
|Export CSV<br>rekonsiliasi|Proses utama Finance|Diganti laporan otomatis, CSV hanya arsip<br>bila perlu|RETIRE|Sedang|



## **4.2 Work package dan prioritas** 

|**Work package**|**Isi**|**Nilai**|**Usaha**|**Urutan**|
|---|---|---|---|---|
|WP1 Gateway dan kontrak API|Kong, JWT, RFC 7807, correlation ID|Tinggi|Sedang|Fase 0|
|WP2 Idempotency dan<br>orchestrator|Redis, idempotency records, state machine, Adapter<br>Bank|Tinggi|Tinggi|Fase 1|
|WP3 Event dan rekonsiliasi|Outbox, Kafka, DLQ, consumer notifikasi dan<br>rekonsiliasi|Tinggi|Sedang|Fase 2|
|WP4 API B2B|Versioning, onboarding merchant, rate limit per<br>merchant|Sedang|Sedang|Fase 3|
|WP5 ArusModal pilot|Consent, scoring awal, integrasi mitra, VA cicilan|Tinggi|Tinggi|Fase 3|



IAK Tugas Akhir - Skenario B Fintech - Halaman 8 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

## **4.3 Migrasi Strangler Fig** 

|**Fase**|**Bulan**|**Migrasi**|
|---|---|---|
|Fase 0|1 sampai 2|Kong dipasang di depan monolit, RFC 7807 dan X-Correlation-ID diterapkan|
|Fase 1|3 sampai 6|Payment Orchestrator diekstrak, idempotency 4 lapis dan Adapter Bank berjalan|
|Fase 2|7 sampai 9|Transactional Outbox, Kafka, DLQ, notifikasi dan rekonsiliasi otomatis berjalan|
|Fase 3|10 sampai 12|API B2B dan pilot ArusModal untuk 500 UMKM dengan satu mitra|
|Evaluasi|Akhir bulan 12|Review ROI, audit keamanan, dan rencana tahun kedua|



Migrasi tidak memakai big-bang karena trafik pembayaran sedang berjalan dan dana pengguna dipertaruhkan. Setiap pemindahan jalur diuji paralel. Hasil monolit dan orchestrator dibandingkan sebelum trafik dialihkan penuh. 

## **4.4 Risiko migrasi** 

|**Risiko**|**Mitigasi**|
|---|---|
|Debet ganda saat transisi|Idempotency-Key, unique constraint, uji paralel|
|Dual-write antara database dan Kafka|Transactional Outbox|
|Redis penuh atau eviction|Fallback idempotency records di PostgreSQL|
|Pesan Kafka gagal berulang|Retry terbatas, DLQ, alert, SOP replay|
|Bank timeout|Status PENDING_BANK dan Inquiry Worker|
|Vendor berubah format|Adapter atau ACL membungkus format vendor|



IAK Tugas Akhir - Skenario B Fintech - Halaman 9 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

# **5. Technology Stack Evaluation** 

|**Lapisan**|**Pilihan**|**Alasan**|**Alternatif yang ditolak**|
|---|---|---|---|
|API Gateway|Kong|Auth, rate limit, versioning, dan<br>plugin siap pakai|Gateway buatan sendiri karena<br>biaya rawat tinggi|
|Orchestrator|NestJS TypeScript|Melanjutkan LK 5 sampai LK 7<br>dan tim sudah paham|Framework baru karena kurva<br>belajar di tengah migrasi|
|Idempotency<br>cache|Redis|SET NX cepat untuk lock dan<br>replay|Cache aplikasi lokal karena tidak<br>konsisten antar instance|
|Ledger dan<br>outbox|PostgreSQL|ACID, unique constraint,<br>transaksi outbox|NoSQL untuk ledger karena risiko<br>konsistensi saldo|
|Event broker|Apache Kafka dan DLQ|Event log dapat di-replay untuk<br>audit dan rekonsiliasi|RabbitMQ karena replay audit lebih<br>lemah untuk kebutuhan ini|
|Observability|OpenTelemetry dan Grafana|Melacak X-Correlation-ID ujung<br>ke ujung|Log manual karena sulit menelusuri<br>komplain|
|CI CD|GitHub Actions dan Docker<br>atau Kubernetes|Deploy bertahap dan rollback<br>cepat|Deploy manual karena rawan beda<br>versi|
|Data<br>warehouse|PostgreSQL analitik atau<br>warehouse terpisah|Laporan dan agregat UMKM<br>tidak membebani ledger|Query laporan langsung ke ledger|
|ArusModal<br>Fase 3|Consent Service, scoring<br>awal, Adapter mitra|Consent dan keputusan mitra<br>terpisah jelas|Scoring black box tanpa alasan|



Kontrak API memakai REST berversi /v1, RFC 7807, pagination page dan limit, serta envelope data dan meta. Perubahan breaking wajib memakai versi baru. API masuk melalui Gateway. Panggilan keluar ke bank, vendor, dan mitra melalui Adapter atau ACL. 

# **6. Governance, Security & UU PDP** 

## **6.1 Regulator dan batas peran** 

|**Aturan**|**Peran**|
|---|---|
|Peraturan Bank Indonesia untuk pembayaran, BI-<br>FAST, dan QRIS|Standar operasional, keamanan transaksi, dan pelaporan<br>pembayaran|
|UU No. 27 Tahun 2022 tentang Pelindungan Data<br>Pribadi|Consent, hak subjek data, retensi, keamanan, dan pemberitahuan<br>kebocoran|
|Ketentuan OJK untuk BPR dan LPBBTI|Berlaku untuk mitra penyalur pembiayaan, bukan Flop sebagai<br>platform pembayaran|
|SLIK OJK|Dicek mitra berizin berdasarkan consent untuk pengajuan terkait|
|ISO/IEC 27001 sebagai acuan|Kontrol akses, audit trail, dan manajemen keamanan informasi|



IAK Tugas Akhir - Skenario B Fintech - Halaman 10 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

Nomor dan versi POJK atau PBI yang berlaku wajib dicek ulang sebelum submit. Dokumen ini tidak mengarang nomor regulasi. 

## **6.2 Consent dan data UMKM** 

Consent ArusModal terpisah dari consent aplikasi. UMKM harus tahu data apa yang dipakai, dibagikan ke siapa, dan untuk apa. Data yang dibagikan adalah agregat kinerja usaha yang relevan, bukan seluruh mutasi rekening. Tanpa consent tercatat, tidak ada scoring dan tidak ada pengiriman data ke mitra. 

Penarikan consent dicatat. Pemrosesan untuk pengajuan baru berhenti. Flop menghentikan pembagian data baru dan meminta penghapusan ke mitra sejauh diizinkan hukum dan kewajiban retensi keuangan. Batasan retensi harus dijelaskan saat UMKM memberi consent. 

## **6.3 Keamanan data dan API** 

Data sensitif meliputi nama, NIK, nomor rekening, nomor HP, dan data transaksi. Data sensitif dimasking di log dan tidak boleh muncul di body error. Komunikasi memakai TLS. Data sensitif saat tersimpan dienkripsi. Secret tidak disimpan di kode. Akses memakai least privilege dan review berkala. 

API memakai OAuth2 atau JWT di Gateway. Rate limit diterapkan per pengguna dan merchant. IdempotencyKey wajib untuk request mutasi. Error memakai RFC 7807 tanpa membocorkan detail internal. Audit trail mengikat pengguna, mutasi ledger, panggilan bank, dan event Kafka melalui X-Correlation-ID. 

## **6.4 Governance integrasi** 

|**Area**|**Aturan**|
|---|---|
|Kontrak API|OpenAPI, versioning /v1, perubahan breaking lewat versi baru|
|Idempotency|Key terikat actor, endpoint, hash payload, response COMPLETED minimal 24 jam|
|Error|RFC 7807 dan kode error stabil|
|Event|Skema event berversi, event_id unik, DLQ dengan SOP replay|
|Data|Klasifikasi data, data minimisation, retensi, hak subjek data|
|Uji gagal|Duplicate retry, race condition, payload mismatch, bank timeout, DLQ replay|
|Audit|Correlation ID, audit trail, review akses, log tanpa data sensitif|



IAK Tugas Akhir - Skenario B Fintech - Halaman 11 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

# **7. Cost-Benefit & ROI** 

## **7.1 Investasi** 

|**Fase**|**Investasi**|
|---|---|
|Fase 0 Gateway dan kontrak API|Rp650 juta|
|Fase 1 Orchestrator dan idempotency|Rp1.850 juta|
|Fase 2 Outbox Kafka dan rekonsiliasi|Rp1.350 juta|
|Fase 3 API B2B|Rp900 juta|
|Fase 3 ArusModal|Rp850 juta|
|Total investasi|Rp5.600 juta|



Opex tambahan adalah Rp900 juta per tahun. 

## **7.2 Manfaat tahunan penuh** 

|**Manfaat**|**Nilai per tahun**|
|---|---|
|Hemat operasional rekonsiliasi dan CS|Rp1.450 juta|
|API B2B merchant|Rp1.850 juta|
|Revenue share ArusModal|Rp900 juta|
|Kerugian debet ganda dan gagal transfer terhindar|Rp600 juta|
|Total manfaat|Rp4.800 juta|



Asumsi revenue share ArusModal adalah pilot 500 UMKM dengan volume pembiayaan mitra Rp25.000 juta dan fee 3,6 persen. Hasilnya Rp900 juta per tahun. Asumsi volume dan fee wajib divalidasi kelompok sebelum submit. 

## **7.3 ROI dan balik modal** 

Manfaat tiga tahun adalah Rp1.400 juta pada Tahun 1, Rp4.800 juta pada Tahun 2, dan Rp5.200 juta pada Tahun 3. Total manfaat tiga tahun adalah Rp11.400 juta. Biaya tiga tahun adalah investasi Rp5.600 juta ditambah opex tiga tahun Rp2.700 juta, total Rp8.300 juta. Manfaat bersih tiga tahun adalah Rp3.100 juta. ROI adalah 3.100 dibagi 8.300, hasilnya 37 persen. 

Balik modal dihitung dari manfaat bersih kumulatif. Tahun 1 memberi manfaat bersih Rp500 juta. Tahun 2 memberi manfaat bersih Rp3.900 juta. Kumulatif Tahun 1 dan Tahun 2 adalah Rp4.400 juta. Sisa investasi Rp1.200 juta tertutup pada Tahun 3. Balik modal adalah sekitar bulan ke-27. 

IAK Tugas Akhir - Skenario B Fintech - Halaman 12 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

## **7.4 Sensitivitas** 

|**Skenario**|**Metode**|**ROI**|**Balik**<br>**modal**|
|---|---|---|---|
|Dasar|Manfaat Tahun 1 Rp1.400 juta, Tahun 2 Rp4.800 juta, Tahun 3<br>Rp5.200 juta|37<br>persen|Bulan ke-<br>27|
|B2B hanya 50 persen|Manfaat B2B turun Rp925 juta pada Tahun 2 dan Tahun 3|15<br>persen|Bulan ke-<br>32|
|Investasi naik 20 persen|Investasi menjadi Rp6.720 juta|21<br>persen|Bulan ke-<br>31|
|ArusModal hanya 50<br>persen|Revenue share turun Rp450 juta pada Tahun 2 dan Tahun 3|27<br>persen|Bulan ke-<br>29|



Fase 1 harus teruji dulu sebelum Fase 3 dibiayai penuh. Keputusan lanjut Fase 3 memakai hasil uji idempotency, status menggantung, dan rekonsiliasi. 

# **8. Timeline & Phasing** 

## **8.1 Timeline roadmap 12 bulan** 

|**Fase**|**Bulan**|**Milestone**|**Bukti selesai**|
|---|---|---|---|
|Fase 0|1 sampai 2|Gateway di depan monolit|RFC 7807 dan correlation ID berjalan|
|Fase 1|3 sampai 6|Orchestrator dan idempotency|Uji retry, race, mismatch, dan timeout lulus|
|Fase 2|7 sampai 9|Outbox, Kafka, DLQ, rekonsiliasi|Rekonsiliasi di bawah 30 menit|
|Fase 3|10 sampai 12|API B2B dan ArusModal pilot|500 UMKM pilot dan satu mitra aktif|
|Evaluasi|Akhir bulan 12|Review ROI dan audit keamanan|Laporan evaluasi tahun pertama|



IAK Tugas Akhir - Skenario B Fintech - Halaman 13 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

## **8.2 Timeline tugas** 

|**Waktu**|**Kegiatan**|
|---|---|
|Pekan 13|Pengumuman tugas, pilih skenario B Fintech, mulai As-Is|
|Pekan 14|Konsultasi dan cek progres Bab 1 sampai Bab 4|
|H-1 Pekan 15 pukul 23.59 WIB|Tenggat ROADMAP, link video, dan peer review|
|Pekan 15|Tanya jawab langsung dengan anggota dipilih acak|



## **8.3 Pembagian video 12 sampai 15 menit** 

|**Waktu**|**Pembicara**|**Isi**|
|---|---|---|
|0.00 sampai 2.00|Ardi Gunawan Pratama|Kelompok, skenario, organisasi, tanggal rekaman, Executive<br>Summary|
|2.00 sampai 4.00|Sultannang Nandito<br>Setiyawan|As-Is Architecture Assessment|
|4.00 sampai 6.30|Wilda Ghoniyu Jiddan|To-Be Architecture Vision dan Gap Analysis|
|6.30 sampai 9.00|Bagus Fajjar Pambudi|Technology Stack dan demo rancangan idempotency|
|9.00 sampai 11.00|Rafid Ihsan Naufal|Governance, Security, dan UU PDP|
|11.00 sampai<br>13.00|Achmad Maulana|Cost-Benefit dan ROI|
|13.00 sampai<br>14.00|Ardi Gunawan Pratama|Timeline dan penutup|



Setiap anggota menyebut nama dan NIM di awal bagiannya. Video memakai suara sendiri, kamera menyala, status Unlisted, dan urutan isi mengikuti dokumen. 

IAK Tugas Akhir - Skenario B Fintech - Halaman 14 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

## **8.4 Rencana 15 commit bertahap** 

|**Commit**|**Pesan commit**|
|---|---|
|1|Identitas: tambah tabel kelompok dan organisasi|
|2|Bab 1: susun executive summary|
|3|Bab 2: inventaris komponen As-Is|
|4|Bab 2: tambah diagram dan masalah As-Is|
|5|Bab 3: susun visi To-Be dan diagram arsitektur|
|6|Bab 3: tambah idempotency 4 lapis|
|7|Bab 3: tambah sequence transfer dan ArusModal|
|8|Bab 4: tambah gap KEEP CHANGE GAP RETIRE|
|9|Bab 4: tambah migrasi Strangler Fig|
|10|Bab 5: evaluasi tech stack|
|11|Bab 6: governance keamanan dan UU PDP|
|12|Bab 7: hitung investasi manfaat dan ROI|
|13|Bab 7: tambah sensitivitas ROI|
|14|Bab 8: tambah timeline dan pembagian video|
|15|Bab 9-10: tambah future trends refleksi dan peer review|



Commit dilakukan bertahap sebelum tenggat. Commit setelah tenggat tidak dinilai. 

# **9. Future Trends** 

Roadmap tahun kedua dapat memakai fondasi Gateway, Adapter, Kafka, dan audit trail untuk layanan baru. Tren yang relevan adalah pembayaran real time yang lebih luas, API B2B untuk merchant, analitik risiko berbasis event, dan pembiayaan UMKM yang lebih terukur. Setiap perluasan tetap harus melewati consent, audit keamanan, dan review regulasi. 

ArusModal dapat diperluas setelah pilot terbukti aman. Perluasan tidak boleh mengubah Flop menjadi lender tanpa izin. Model mitra berizin tetap dipertahankan. 

IAK Tugas Akhir - Skenario B Fintech - Halaman 15 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

# **10. Refleksi Tim** 

Refleksi ini wajib dilengkapi suara tiap anggota sebelum submit. 

|**Anggota**|**Refleksi**|
|---|---|
|Ardi Gunawan Pratama|TODO refleksi koordinasi dan timeline|
|Sultannang Nandito Setiyawan|TODO refleksi As-Is dan gap|
|Wilda Ghoniyu Jiddan|TODO refleksi To-Be dan tech stack|
|Rafid Ihsan Naufal|TODO refleksi governance dan UU PDP|
|Achmad Maulana|TODO refleksi biaya dan ROI|
|Bagus Fajjar Pambudi|TODO refleksi idempotency dan demo|



# **Peer Review** 

Peer review wajib diisi untuk dua kelompok mitra. Masukan harus spesifik dan bisa ditindaklanjuti. 

## **Peer Review Kelompok Mitra 1** 

|**Item**|**Isi**|
|---|---|
|Kelompok mitra|TODO nama kelompok|
|Skenario mitra|TODO skenario|
|Kekuatan dokumen|TODO masukan spesifik|
|Kekurangan dokumen|TODO masukan spesifik|
|Saran tindak lanjut|TODO saran yang bisa dikerjakan|
|Pertanyaan untuk tanya jawab|TODO pertanyaan|



## **Peer Review Kelompok Mitra 2** 

|**Item**|**Isi**|
|---|---|
|Kelompok mitra|TODO nama kelompok|
|Skenario mitra|TODO skenario|
|Kekuatan dokumen|TODO masukan spesifik|
|Kekurangan dokumen|TODO masukan spesifik|
|Saran tindak lanjut|TODO saran yang bisa dikerjakan|
|Pertanyaan untuk tanya jawab|TODO pertanyaan|



IAK Tugas Akhir - Skenario B Fintech - Halaman 16 dari 17 

Enterprise Integration Roadmap Flop - Kelompok 04 

# **Checklist Submit** 

- [ ] File disalin ke kel-04/minggu-15/ROADMAP.md 

- [ ] Bab 1 sampai Bab 8 terisi 

- [ ] Link video YouTube Unlisted diisi di tabel Identitas 

- [ ] Tanggal rekaman video diisi di tabel Identitas 

- [ ] NIM semua anggota dikonfirmasi ulang 

- [ ] Kontribusi total 100 persen disepakati kelompok 

- [ ] Peer review dua kelompok mitra terisi 

- [ ] Refleksi tiap anggota terisi 

- [ ] Nomor dan versi regulasi dicek ulang 

- [ ] Asumsi biaya manfaat dan revenue share divalidasi kelompok 

- [ ] Bukti prototype dilampirkan atau klaim prototype tetap disebut rancangan 

- [ ] Minimal 15 commit bertahap selesai sebelum tenggat 

IAK Tugas Akhir - Skenario B Fintech - Halaman 17 dari 17 

