-- Audit Konsistensi Database FLOP (Tahap Q - Reference SQL)
-- Script eksekusi lokal terhadap Mock DB tersedia di database/verify-consistency.ts

-- 1. Keseimbangan double-entry ledger: SUM(DEBIT) harus sama dengan SUM(CREDIT) + SUM(REVERSAL_CREDIT)
SELECT
  COALESCE(SUM(CASE WHEN entry_type = 'DEBIT' THEN amount ELSE 0 END), 0) AS total_debit,
  COALESCE(SUM(CASE WHEN entry_type IN ('CREDIT', 'REVERSAL_CREDIT') THEN amount ELSE 0 END), 0) AS total_credit_and_reversal
FROM ledger_entries;

-- 2. Setiap transaksi INTERNAL berstatus SUCCESS harus memiliki tepat 2 ledger_entries yang seimbang
SELECT t.transaction_code, COUNT(l.id) AS entry_count
FROM transactions t
LEFT JOIN ledger_entries l ON l.transaction_id = t.id
WHERE t.rail_type = 'INTERNAL' AND t.status = 'SUCCESS'
GROUP BY t.transaction_code
HAVING COUNT(l.id) <> 2;

-- 3. Nol saldo wallet negatif
SELECT id, user_id, balance FROM wallets WHERE balance < 0;

-- 4. Seluruh outbox_events telah dipublikasikan
SELECT id, event_id, event_type FROM outbox_events WHERE published_at IS NULL;

-- 5. Setiap pengajuan ArusModal wajib terikat pada consent_id yang valid
SELECT a.application_code, a.consent_id
FROM arusmodal_applications a
LEFT JOIN consents c ON c.id = a.consent_id
WHERE c.id IS NULL;

