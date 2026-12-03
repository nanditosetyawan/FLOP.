import { getMockDb } from './flop-mock-db.js';

export function runConsistencyAudit() {
  const db = getMockDb();

  const totalDebit = db.ledger_entries
    .filter((l) => l.entry_type === 'DEBIT')
    .reduce((acc, l) => acc + l.amount, 0);
  const totalCreditAndReversal = db.ledger_entries
    .filter((l) => l.entry_type === 'CREDIT' || l.entry_type === 'REVERSAL_CREDIT')
    .reduce((acc, l) => acc + l.amount, 0);

  const unbalancedInternalTxs = db.transactions.filter((t) => {
    if (t.rail_type !== 'INTERNAL' || t.status !== 'SUCCESS') return false;
    const entries = db.ledger_entries.filter((l) => l.transaction_id === t.id);
    return entries.length !== 2;
  });

  const negativeWallets = db.wallets.filter((w) => w.balance < 0);
  const unpublishedOutbox = db.outbox_events.filter((o) => o.published_at === null);
  const invalidApplications = db.arusmodal_applications.filter(
    (a) => !db.consents.some((c) => c.id === a.consent_id),
  );

  const report = {
    ledger_balanced: totalDebit === totalCreditAndReversal,
    total_debit: totalDebit,
    total_credit_and_reversal: totalCreditAndReversal,
    unbalanced_internal_tx_count: unbalancedInternalTxs.length,
    negative_wallet_count: negativeWallets.length,
    unpublished_outbox_count: unpublishedOutbox.length,
    invalid_consent_application_count: invalidApplications.length,
  };

  const allPassed =
    report.ledger_balanced &&
    report.unbalanced_internal_tx_count === 0 &&
    report.negative_wallet_count === 0 &&
    report.invalid_consent_application_count === 0;

  return { passed: allPassed, report };
}

const isMain = process.argv[1]?.includes('verify-consistency');
if (isMain) {
  const result = runConsistencyAudit();
  console.log(JSON.stringify(result, null, 2));
  if (!result.passed) process.exit(1);
}

