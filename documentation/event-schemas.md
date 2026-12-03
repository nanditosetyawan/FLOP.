# Skema Event Broker (Kafka & Transactional Outbox)

Seluruh event ditulis terlebih dahulu ke tabel `outbox_events` dalam satu transaksi ACID bersama mutasi ledger, lalu dipublikasikan oleh `OutboxRelayService` ke topik berversi.

---

## 1. Amplop Event Standar (`schema_version: "1.0"`)

```json
{
  "schema_version": "1.0",
  "event_id": "9f8c2a14-7b12-4c3b-8a01-123456789abc",
  "event_type": "TRANSFER_COMPLETED",
  "topic": "flop.payments.events.v1",
  "aggregate_id": "TRX-20261203-0001",
  "correlation_id": "550e8400-e29b-41d4-a716-446655440000",
  "occurred_at": "2026-12-03T08:30:00.000Z",
  "payload": {}
}
```

Aturan **Idempotency Lapis 4**: setiap consumer (`cg-notification`, `cg-reconciliation`, `cg-umkm-analytics`) wajib memeriksa dan mencatat pasangan unik `(consumer_group, event_id)` ke `processed_events` sebelum menerapkan efek apa pun.

---

## 2. Topik & Jenis Event Resmi

### A. `flop.payments.events.v1`
- `TRANSFER_COMPLETED`: Mutasi transfer internal atau BI-FAST sukses final (`amount`, `rail_type`, `sender_code`, `recipient_label`).
- `TRANSFER_PENDING_BANK`: Timeout atau circuit open pada adapter bank; menanti konfirmasi Inquiry Worker (`external_ref_id`).
- `TRANSFER_FAILED`: Transfer gagal atau ditolak bank; memicu notifikasi reversal ke pengirim.
- `QRIS_PAID`: Pembayaran QRIS selesai (`qris_id`, `merchant_user_id`, `amount`).
- `VA_PAID`: Pembayaran Virtual Account selesai (`va_number`, `purpose`, `amount`).
- `EWALLET_TOPPED_UP`: Top-up e-wallet selesai (`provider`, `masked_phone`, `amount`).

### B. `flop.arusmodal.events.v1`
- `CONSENT_GRANTED`: Pemberian consent eksplisit UU PDP (`consent_id`, `user_code`, `partner_name`, `data_scope`).
- `CONSENT_REVOKED`: Pencabutan consent oleh UMKM (`consent_id`, `user_code`, `revoked_at`, `deletion_requested`).
- `APPLICATION_SUBMITTED`: Pengajuan baru beserta `initial_score` transparan (`application_code`, `requested_amount`).
- `LOAN_APPROVED`: Keputusan persetujuan oleh Mitra BPR/Pindar berizin OJK setelah cek SLIK (`slik_status`, `approved_amount`, `tenor_months`).
- `LOAN_DISBURSED`: Pencairan dana dari mitra melalui rail `ARUSMODAL_DISBURSEMENT` beserta pembuatan jadwal `VA Cicilan`.
- `INSTALLMENT_REMINDER_DUE`: Pengingat jatuh tempo cicilan **H-3**, **H-1**, atau **Hari H** (`installment_no`, `va_number`, `window`: `'H-3' | 'H-1' | 'H-0'`).

### C. `flop.payments.dlq.v1` (Dead Letter Queue)
Menampung pesan yang gagal diproses consumer setelah maksimal `3` kali retry:
```json
{
  "schema_version": "1.0",
  "event_id": "evt-dlq-001",
  "original_topic": "flop.payments.events.v1",
  "consumer_group": "cg-notification",
  "retry_count": 3,
  "last_error": "Simulated downstream notification failure ([FORCE_DLQ])",
  "correlation_id": "550e8400-e29b-41d4-a716-446655440000",
  "failed_at": "2026-12-03T08:31:00.000Z",
  "payload": {}
}
```
SOP Replay: Tim SRE meninjau akar masalah lewat `GET /api/v1/ops/dlq`, memperbaiki payload/flag penyebab error, lalu memicu `POST /api/v1/ops/dlq/:id/replay`.

