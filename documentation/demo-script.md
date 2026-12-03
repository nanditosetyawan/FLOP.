# Skrip Demo Presentasi (12 - 15 Menit) - Kelompok 04 FLOP

Diselaraskan dengan pembagian video pada **Bab 8.3 ROADMAP_Kelompok04_Flop.md**:

1. **00.00 - 02.00 | Pembukaan & Executive Summary (Ardi Gunawan Pratama):**
   - Buka Landing Page (`/`) untuk menunjukkan arah desain Punkwebdesign + animasi WebGL Descending Fluid Smoke Plume, lalu jelaskan profil FLOP, disclaimer simulasi (bukan dana nyata / 1 file hardcoded mock DB), serta ringkasan target To-Be.
2. **02.00 - 04.00 | As-Is Assessment & Gap Analysis (Sultannang Nandito Setiyawan):**
   - Jelaskan masalah monolit As-Is (tanpa Idempotency-Key, retry berisiko debet ganda, CSV 4-6 jam) dan klasifikasi KEEP/CHANGE/GAP/RETIRE pada `documentation/scope-and-business-rules.md`.
3. **04.00 - 06.30 | To-Be Architecture Vision & Hybrid Viewport (Wilda Ghoniyu Jiddan):**
   - Buka `/dashboard` sebagai `andi` untuk memperlihatkan Hybrid Viewport Mode A (frame 390px terkontainasi + Integration Inspector di kanan). Sorot arsitektur Kong -> Orchestrator -> Lapis 1-4 -> Outbox/Kafka.
4. **06.30 - 09.00 | Demo Live Payment & Idempotency 4 Lapis (Bagus Fajjar Pambudi):**
   - **Transfer Normal (`201 COMPLETED`)** di `/payments/transfer`.
   - Centang **"Tahan di layar ini"** -> klik **Uji Retry Aman** -> tunjukkan `X-Idempotency-Replayed: true` di Inspector tanpa pengurangan saldo ulang.
   - Aktifkan tombol **"Matikan Redis (Uji Fallback L2)"** di Inspector -> uji retry lagi -> tunjukkan `L2_MOCK_DB_FALLBACK`.
   - Ubah nominal dengan key sama -> kirim -> tunjukkan error **`409 Conflict` format RFC 7807**.
   - Pilih preset **`[TIMEOUT]`** -> tunjukkan `202 Accepted` (`PENDING_BANK`) -> klik **"Jalankan Inquiry Worker"** -> status selesai tanpa debet ganda.
   - Kirim deskripsi `[FORCE_DLQ]` -> buka `/ops/observability` (Mode B Desktop) -> lacak `X-Correlation-ID` dan klik **Replay Pesan (SOP)**.
5. **09.00 - 11.00 | Governance, UU PDP & Demo ArusModal (Rafid Ihsan Naufal):**
   - Login sebagai `citra` -> buka `/arusmodal` -> tunjukkan penolakan eligibilitas (baru 1 bulan dari syarat 3 bulan).
   - Login sebagai `budi` (4 bulan metrik) -> coba tembak pengajuan tanpa consent (`403 CONSENT_REQUIRED`) -> buka `/arusmodal/consent`, beri consent terpisah -> ajukan & lihat **Skor Awal Transparan**.
   - Masuk `/partner/arusmodal` sebagai `mitra_bpr` -> jalankan **Cek SLIK OJK** -> klik **Approve & Cairkan via FLOP** -> kembali ke `/arusmodal/applications/latest` untuk bayar VA cicilan dan uji **Revoke Consent** di Profil.
6. **11.00 - 13.00 | API B2B, Cost-Benefit & Rekonsiliasi Otomatis (Achmad Maulana):**
   - Masuk `/b2b/portal` (`merchant_kopi`) untuk menunjukkan API Key tersamarkan, B2B Sandbox, dan Webhook HMAC, lalu buka `/ops/reconciliation` (`finance_ops`) untuk menjalankan rekonsiliasi otomatis <30 menit & cek `SUM(DEBIT) = SUM(CREDIT + REVERSAL)`.
7. **13.00 - 14.00 | Penutup & Timeline 12 Bulan (Ardi Gunawan Pratama):**
   - Ringkas migrasi bertahap Strangler Fig Fase 0 hingga Fase 3 dan evaluasi bulan ke-12.

