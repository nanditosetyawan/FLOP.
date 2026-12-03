# Kontrak REST API `/api/v1` & Standar RFC 7807

Seluruh trafik klien dan Merchant B2B melewati gerbang API berversi dengan base path `/api/v1`.

---

## 1. Standar Header, Envelope & Error RFC 7807

### Header Wajib & Otomatis
| Header | Arah | Keterangan |
|---|---|---|
| `Authorization` | Request | `Bearer <jwt>` untuk seluruh endpoint terproteksi pengguna/mitra/ops. |
| `X-API-Key` | Request | Alternatif autentikasi B2B untuk merchant (`POST /va/generate`, `POST /qris/generate`, `POST /transfers`, `GET /transfers/:id`). |
| `Idempotency-Key` | Request (Mutasi) | Wajib pada endpoint mutasi dana & pengajuan (`POST /transfers`, `POST /qris/pay`, `POST /va/pay`, `POST /ewallet/topup`, `POST /arusmodal/applications`, `POST /arusmodal/installments/:id/pay`). |
| `X-Correlation-ID` | Request & Response | UUID v4 end-to-end tracing. Dibangkitkan otomatis di Gateway jika tidak dikirim klien. |
| `X-Idempotency-Replayed` | Response | Bernilai `true` apabila respons berasal dari replay cache/idempotency Lapis 1 atau Lapis 2. |
| `X-RateLimit-Limit`, `X-RateLimit-Remaining` | Response | Metadata kuota rate limit Kong Gateway per user/merchant. |

### Envelope Sukses Standar
```json
{
  "success": true,
  "data": {},
  "meta": {
    "correlation_id": "550e8400-e29b-41d4-a716-446655440000",
    "phase": "Phase 1",
    "replayed": false,
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 42
    }
  }
}
```

### Error Standar RFC 7807 (`application/problem+json`)
```json
{
  "type": "https://api.flop.local/problems/idempotency-conflict",
  "title": "Idempotency Key Payload Mismatch",
  "status": 409,
  "detail": "Idempotency-Key sudah digunakan sebelumnya dengan payload yang berbeda.",
  "instance": "/api/v1/transfers",
  "correlation_id": "550e8400-e29b-41d4-a716-446655440000",
  "code": "IDEMPOTENCY_CONFLICT"
}
```
Aturan keamanan error: tidak pernah menyertakan stack trace, secret, NIK, nomor rekening penuh, atau kredensial database.

---

## 2. Daftar Endpoint Lengkap `/api/v1`

### A. Health, Auth, Users, KYC & Wallets (Fase 0)
| Method & Path | Auth | Ringkasan Request / Query | Status & Perilaku |
|---|---|---|---|
| `GET /health` | Publik | - | `200` status Mock DB, Ledger Store, Analytics Store, Redis-sim, Kafka-sim, External Mock. |
| `POST /auth/login` | Publik | `{ username, password }` | `200` `{ access_token, user }`; `401` RFC 7807 jika salah. |
| `POST /auth/register` | Publik | `{ username, display_name, email, password, role? }` | `201` akun baru + wallet IDR awal. |
| `GET /me` | JWT | - | `200` profil user ter-masking + status KYC + saldo wallet. |
| `GET /users` | JWT | - | `200` daftar pengguna tujuan transfer (PII sensitif dimasking). |
| `POST /kyc/verify` | JWT | `{ full_name, nik_last4, document_type, document_ref }` | `200` melalui KYC Adapter/ACL ke `/mock-kyc/verify`. |
| `GET /wallets/me` | JWT | - | `200` saldo wallet (`balance` integer IDR), `notifications` terbaru. |

### B. Payment Rails & Orchestrator (Fase 1)
| Method & Path | Auth & Header | Request Body | Status & Perilaku |
|---|---|---|---|
| `POST /transfers` | JWT/API-Key + `Idempotency-Key` | `{ rail_type: 'INTERNAL' \| 'BI_FAST', recipient_code?, bank_code?, account_number?, recipient_name?, amount, description? }` | `201` (`SUCCESS`/`COMPLETED`), `202` (`PENDING_BANK` saat timeout/circuit open), `400` self-transfer/invalid, `409` (`REQUEST_IN_PROGRESS` / `IDEMPOTENCY_CONFLICT`), `422` saldo kurang / bank reject, `429` rate limit. |
| `GET /transfers/:id` | JWT/API-Key | `id` (`transaction_code` atau `id`) | `200` detail transaksi + status display (`COMPLETED`/`PENDING_BANK`/`FAILED`/`REJECTED`/`REVERSED`) + `correlation_id`; `403` akses lintas user. |
| `GET /transfers` | JWT | `?page=1&limit=20&rail_type=...&status=...` | `200` daftar berpaginasi (`data` + `meta.pagination`). |
| `POST /qris/generate` | JWT/API-Key | `{ amount?, merchant_note? }` | `201` `{ qr_string, qris_id, amount }`. |
| `POST /qris/pay` | JWT + `Idempotency-Key` | `{ qr_string, amount?, note? }` | `201` / `202` debit pembayar, kredit merchant/settlement, outbox `QRIS_PAID`. |
| `POST /va/generate` | JWT/API-Key | `{ purpose: 'TOPUP' \| 'MERCHANT_PAYMENT', expected_amount, label? }` | `201` `{ va_number, expected_amount, expires_at }`. |
| `POST /va/pay` | JWT + `Idempotency-Key` | `{ va_number, amount? }` | `201` bayar VA (termasuk top-up & cicilan ArusModal), outbox `VA_PAID`. |
| `POST /ewallet/topup` | JWT + `Idempotency-Key` | `{ provider: 'GOPAY' \| 'OVO' \| 'DANA' \| 'SHOPEEPAY', phone_number, amount }` | `201` / `202` debit wallet + `EWalletAdapter` + outbox `EWALLET_TOPPED_UP`. |

### C. ArusModal UMKM & Consent UU PDP (Fase 3)
| Method & Path | Auth & Header | Request Body | Status & Perilaku |
|---|---|---|---|
| `GET /arusmodal/eligibility` | JWT (`UMKM`) | - | `200` `{ eligible, active_months, required_months: 3, metrics, summary }`. |
| `POST /consents` | JWT (`UMKM`) | `{ partner_name, agreed: true }` | `201` menyimpan consent terpisah UU PDP + `CONSENT_GRANTED` ke Outbox. |
| `GET /consents/me` | JWT | - | `200` daftar riwayat consent (`GRANTED` / `REVOKED`). |
| `POST /consents/:id/revoke` | JWT | `{ reason? }` | `200` ubah ke `REVOKED`, kirim permohonan hapus ke Adapter Mitra, terbitkan `CONSENT_REVOKED`. |
| `POST /arusmodal/applications` | JWT (`UMKM`) + `Idempotency-Key` | `{ requested_amount, tenor_months, purpose, monthly_revenue, monthly_expense }` | `403` `CONSENT_REQUIRED` bila belum consent; `201` simpan + hitung `initial_score` + `score_breakdown`. |
| `GET /arusmodal/applications` | JWT (`UMKM`) | - | `200` daftar pengajuan milik pengguna + jadwal cicilan. |
| `GET /arusmodal/applications/:id` | JWT | - | `200` detail status keputusan mitra (`MENUNGGU_MITRA` / `DISETUJUI_MITRA` / `DITOLAK_MITRA`) + jadwal VA cicilan. |
| `POST /arusmodal/installments/:id/pay` | JWT + `Idempotency-Key` | `{}` | `201` melunasi cicilan lewat rail VA FLOP. |

### D. Mitra BPR / Pindar OJK (Fase 3)
| Method & Path | Auth | Request Body | Status & Perilaku |
|---|---|---|---|
| `GET /partner/applications` | JWT (`MITRA_OJK`) | - | `200` hanya pengajuan dengan consent aktif + ringkasan agregat (tanpa mutasi mentah). |
| `POST /partner/applications/:id/slik-check` | JWT (`MITRA_OJK`) | `{}` | `200` hasil mock SLIK OJK (`CLEAR` / `WATCHLIST`); `403` jika consent dicabut. |
| `POST /partner/applications/:id/decision` | JWT (`MITRA_OJK`) | `{ decision: 'APPROVED' \| 'REJECTED', approved_amount?, tenor_months?, notes? }` | `200` jika `APPROVED`: cairkan lewat rail `ARUSMODAL_DISBURSEMENT` + generate jadwal & VA cicilan. |

### E. Merchant B2B (Fase 3)
| Method & Path | Auth | Request Body | Status & Perilaku |
|---|---|---|---|
| `POST /b2b/merchants/onboard` | JWT (`MERCHANT_B2B`) | `{ business_name, webhook_url, rate_limit_rpm? }` | `201` profil merchant teraktivasi. |
| `GET /b2b/merchants/me` | JWT (`MERCHANT_B2B`) | - | `200` profil merchant, prefix API key tersamarkan (`flp_live_••••••••xxxx`), kuota RPM, log webhook. |
| `POST /b2b/merchants/api-keys` | JWT (`MERCHANT_B2B`) | `{ label? }` | `201` menerbitkan raw key sekali tampil + menyimpan SHA-256 hash & prefix tersamarkan. |
| `POST /b2b/webhooks/test` | JWT (`MERCHANT_B2B`) | `{ event_type? }` | `200` mengirim webhook test dengan header `X-Flop-Signature` HMAC-SHA256. |

### F. Operasional Finance, CS/SRE & Chaos Controls (Fase 1 - 3)
| Method & Path | Auth | Request Body / Param | Status & Perilaku |
|---|---|---|---|
| `GET /ops/reconciliation/reports` | JWT (`OPS_FINANCE` / `OPS_CS`) | - | `200` daftar laporan rekonsiliasi + ringkasan keseimbangan ledger. |
| `POST /ops/reconciliation/run` | JWT (`OPS_FINANCE`) | `{}` | `201` menjalankan rekonsiliasi otomatis (< 30 menit target) vs settlement simulator. |
| `GET /ops/traces/:correlationId` | JWT (`OPS_CS` / `OPS_FINANCE` / `ANY` via Inspector) | `correlationId` atau `transaction_code` | `200` agregasi jejak lintas tabel (`transactions`, `ledger_entries`, `idempotency_records`, `outbox_events`, `processed_events`, `dlq_messages`, `http_logs`). |
| `GET /ops/dlq` | JWT (`OPS_CS`) | - | `200` daftar pesan gagal di Kafka DLQ. |
| `POST /ops/dlq/:id/replay` | JWT (`OPS_CS`) | `{}` | `200` menjalankan SOP replay pesan DLQ ke consumer dengan guard `processed_events`. |
| `POST /ops/inquiry/trigger` | JWT | `{ transaction_code? }` | `200` menjalankan `InquiryWorker` untuk menyelesaikan `PENDING_BANK`. |
| `POST /ops/simulation/toggle` | JWT | `{ redis_down?: boolean, bank_mode?: 'NORMAL' \| 'TIMEOUT' \| 'DOWN' }` | `200` mengaktifkan mode simulasi chaos (mis. Redis mati untuk uji fallback PostgreSQL-sim). |

