# FLOP & ArusModal Testing Report (Full Roadmap)

Laporan pengujian otomatis untuk implementasi **FLOP & ArusModal Full Enterprise Integration Roadmap**, menggunakan **1 file mock database hardcoded** (`database/flop-mock-db.ts`) tanpa database eksternal.

## 1. Unit & API Integration Tests (`flop-payment-api/src/app.test.ts`)

Eksekusi: `npm --prefix flop-payment-api test` (`vitest run`)
Hasil: **1 file, 4 tests passed (4/4)**

1. `masks PII in logger utilities`
   - Verifikasi masking NIK (`3201********0001`), nomor HP (`0812****890`), nomor rekening (`5420****83`), serta redaksi field sensitif (`password: [REDACTED]`) via `sanitizeForLog`.
2. `enforces RFC 7807 on unauthorized, missing idempotency key, replay, and 409 mismatch (including Redis-down L2 fallback)`
   - Unauthorized `/wallets/me` -> HTTP `401` (`application/problem+json` + `correlation_id`).
   - Normal internal transfer (`andi` -> `budi`, Rp25.000) -> HTTP `201`, saldo `andi` turun ke Rp75.000.
   - Replay `idempotency-key: k-internal-1` -> HTTP `201`, header `X-Idempotency-Replayed: true`, `meta.idempotency_layer: L1_REDIS`, saldo tetap Rp75.000.
   - Simulasi Redis Down (`redis_down: true`) + retry `k-internal-1` -> Fallback ke `meta.idempotency_layer: L2_MOCK_DB_FALLBACK`, tanpa double debit.
   - Same key + payload berbeda (`amount: 40000`) -> HTTP `409 Conflict` (`code: IDEMPOTENCY_CONFLICT`).
3. `prevents double debit under 5 concurrent race requests and resolves BI-FAST PENDING_BANK via Inquiry Worker`
   - 5 request paralel (`Promise.all`) masing-masing Rp60.000 pada saldo Rp100.000 -> hasil status terurut `[201, 422, 422, 422, 422]` (Mutex/DB Lock Lapis 2 mencegah double debit dan saldo negatif).
   - Transfer BI-FAST deskripsi `[TIMEOUT]` Rp15.000 -> HTTP `202` (`PENDING_BANK`), lalu diselesaikan oleh Lapis 3 Inquiry Worker (`/ops/inquiry/trigger`) menjadi `COMPLETED`.
4. `enforces ArusModal eligibility, UU PDP consent guard & revocation, Mitra SLIK & disbursement, and DLQ replay`
   - `citra` (1 bulan transaksi) -> `eligible: false`; `budi` (4 bulan transaksi) -> `eligible: true`.
   - Apply sebelum consent -> HTTP `403`.
   - Grant consent -> Apply (`201`) -> Mitra SLIK check (`200`) -> Approve (`200`, 3 cicilan terbentuk) -> Revoke consent (`200`) -> Apply ulang ditolak `403`.
   - DLQ Replay SOP (`/ops/dlq/:id/replay`) berhasil (`200`) dan `sum(DEBIT) === sum(CREDIT + REVERSAL_CREDIT)`.

## 2. Live 4-Layer Idempotency & Chaos Suite (`scripts/test-4layer-idempotency-chaos.js`)

Eksekusi terhadap server hidup (`http://127.0.0.1:3000/api/v1` + `http://localhost:4000`):
Hasil: **`ALL CHAOS & 4-LAYER IDEMPOTENCY CHECKS PASSED!`**

Skenario terverifikasi end-to-end:
1. Duplicate retry -> `201` + `meta.replayed: true` + `L1_REDIS`.
2. Payload mismatch -> `409` (`IDEMPOTENCY_CONFLICT`).
3. Redis-down fallback -> `201` (`L2_MOCK_DB_FALLBACK`).
4. 5x concurrent race transfer Rp50.000 pada saldo Rp80.000 -> `[201, 422, 422, 422, 422]`.
5. BI-FAST `[TIMEOUT]` -> `202 PENDING_BANK` -> `/ops/inquiry/trigger` -> `COMPLETED`.
6. Kafka `[FORCE_DLQ]` -> tercatat di DLQ `PENDING_REPLAY` -> `/ops/dlq/:id/replay` -> `REPLAYED`.
7. ArusModal Fase 3 (`citra` ineligible, `budi` consent + apply + Mitra SLIK + approval 3 tenor) -> audit ledger `/ops/reconciliation/reports`: `ledger_balanced: true`, `negative_wallets: 0`.

## 3. Single Mock DB Consistency Audit (`database/verify-consistency.ts`)

Eksekusi: `npx --prefix flop-payment-api tsx database/verify-consistency.ts`
Hasil:
- `passed`: `true`
- `ledger_balanced`: `true`
- `total_debit`: `205000`
- `total_credit_and_reversal`: `205000`
- `unbalanced_internal_tx_count`: `0`
- `negative_wallet_count`: `0`
- `unpublished_outbox_count`: `0`
- `invalid_consent_application_count`: `0`

## 4. Frontend Build & Browser Interactive Verification (`http://localhost:5173`)

- **Production Build (`npm run build`)**: LULUS (`tsc` pada `flop-external-mocks`, `flop-payment-api`, dan `tsc -b && vite build` pada `flop-client` menghasilkan bundle `dist/assets/index-Cwb9vx36.js`, `0` error TypeScript/Vite).
- **Sinkronisasi Reset Lapis 3 (`POST /api/v1/ops/reset-demo`)**: Diperbarui memanggil `POST /mock-admin/reset` pada `:4000` sehingga record deduplikasi eksternal (`bankRecords`) juga ter-reset saat demo diulang. Re-run `vitest run` (`4/4` lulus) dan `test-4layer-idempotency-chaos.js` terhadap server `:3000`/`:4000` lulus berulang tanpa konflik state.
- **Browser Visual & Performance Review (Manual User Session + Pending DevTools E2E)**:
  - Pengamatan visual awal pengguna di `http://localhost:5173` menemukan animasi shader terlalu mirip riakan air dan berat di GPU laptop -> `HeroSmokeCanvas.tsx` dan `LandingPage.tsx` diganti menggunakan aset WebP resmi (`https://www.punkwebdesign.com/_astro/BGVideo.CNRjGZn_.webp`) di atas canvas solid `#0E232F` dengan `mix-blend-mode: lighten`, serta kontrol pause frame ke `<canvas>`.
  - Otomatisasi click-through 19 halaman via subagent `chrome_devtools` MCP sebelumnya terhenti karena `context deadline exceeded` (memerlukan pengaktifan `chrome://inspect/#remote-debugging` dan persetujuan *"Allow remote debugging?"* di Chrome pengguna).

