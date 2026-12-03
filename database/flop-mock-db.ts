import crypto from 'node:crypto';

export type UserRole =
  | 'INDIVIDU'
  | 'UMKM'
  | 'MERCHANT_B2B'
  | 'MITRA_OJK'
  | 'OPS_FINANCE'
  | 'OPS_CS';

export type KycStatus = 'UNVERIFIED' | 'VERIFIED' | 'REJECTED';
export type WalletStatus = 'ACTIVE' | 'FROZEN';
export type RailType =
  | 'INTERNAL'
  | 'BI_FAST'
  | 'QRIS'
  | 'VIRTUAL_ACCOUNT'
  | 'EWALLET_TOPUP'
  | 'ARUSMODAL_DISBURSEMENT'
  | 'ARUSMODAL_REPAYMENT';

export type TxStatus =
  | 'INITIATED'
  | 'PROCESSING'
  | 'PENDING_BANK'
  | 'SUCCESS'
  | 'FAILED'
  | 'REJECTED'
  | 'REVERSED';

export type DisplayTxStatus =
  | 'COMPLETED'
  | 'PENDING_BANK'
  | 'FAILED'
  | 'REJECTED'
  | 'REVERSED';

export type LedgerEntryType = 'DEBIT' | 'CREDIT' | 'REVERSAL_CREDIT';

export interface DbUser {
  id: string;
  user_code: string;
  username: string;
  display_name: string;
  business_name?: string;
  email: string;
  phone_raw: string;
  nik_raw: string;
  role: UserRole;
  kyc_status: KycStatus;
  password_hash: string;
  pin_hash: string;
  status: 'ACTIVE' | 'SUSPENDED';
  created_at: string;
}

export interface DbWallet {
  id: string;
  user_id: string;
  opening_balance: number;
  balance: number;
  currency: 'IDR';
  status: WalletStatus;
  is_system: boolean;
  updated_at: string;
}

export interface DbTransaction {
  id: string;
  transaction_code: string;
  rail_type: RailType;
  sender_wallet_id: string;
  recipient_wallet_id: string | null;
  external_destination: Record<string, unknown> | null;
  external_ref_id: string | null;
  amount: number;
  fee: number;
  currency: 'IDR';
  status: TxStatus;
  description: string;
  idempotency_key: string;
  correlation_id: string;
  created_at: string;
  updated_at: string;
}

export interface DbLedgerEntry {
  id: string;
  transaction_id: string;
  wallet_id: string;
  entry_type: LedgerEntryType;
  amount: number;
  created_at: string;
}

export interface DbIdempotencyRecord {
  id: string;
  actor_id: string;
  endpoint: string;
  idempotency_key: string;
  payload_hash: string;
  status: 'IN_PROGRESS' | 'COMPLETED';
  response_status: number | null;
  response_body: unknown;
  lease_until: string;
  created_at: string;
  expires_at: string;
}

export interface RedisIdempotencyEntry {
  key: string;
  status: 'IN_PROGRESS' | 'COMPLETED';
  payload_hash: string;
  response_status: number | null;
  response_body: unknown;
  lease_until_ms: number;
  expires_at_ms: number;
}

export interface DbOutboxEvent {
  id: string;
  event_id: string;
  aggregate_id: string;
  topic: string;
  event_type: string;
  schema_version: '1.0';
  payload: Record<string, unknown>;
  correlation_id: string;
  created_at: string;
  published_at: string | null;
}

export interface DbProcessedEvent {
  id: string;
  consumer_group: string;
  event_id: string;
  processed_at: string;
}

export interface DbDlqMessage {
  id: string;
  event_id: string;
  original_topic: string;
  consumer_group: string;
  payload: Record<string, unknown>;
  error_message: string;
  retry_count: number;
  status: 'PENDING_REPLAY' | 'REPLAYED' | 'DISCARDED';
  correlation_id: string;
  created_at: string;
  replayed_at: string | null;
}

export interface DbVirtualAccount {
  id: string;
  va_number: string;
  bank_code: string;
  user_id: string;
  purpose: 'TOPUP' | 'MERCHANT_PAYMENT' | 'ARUSMODAL_CICILAN';
  label: string;
  expected_amount: number;
  status: 'ACTIVE' | 'PAID' | 'EXPIRED';
  reference_id: string | null;
  expires_at: string;
  created_at: string;
}

export interface DbQrisCode {
  id: string;
  qr_string: string;
  merchant_user_id: string;
  merchant_name: string;
  amount: number | null;
  status: 'ACTIVE' | 'PAID';
  created_at: string;
}

export interface DbConsent {
  id: string;
  user_id: string;
  purpose: 'ARUSMODAL_SCORING_AND_PARTNER_SHARING';
  partner_name: string;
  data_scope: string[];
  excluded_scope: string[];
  retention_policy: string;
  status: 'GRANTED' | 'REVOKED';
  granted_at: string;
  revoked_at: string | null;
  revocation_reason?: string;
  partner_deletion_requested?: boolean;
  correlation_id: string;
}

export interface ScoreBreakdownItem {
  factor: string;
  weight_percent: number;
  score: number;
  max_score: number;
  explanation: string;
}

export interface DbArusModalApplication {
  id: string;
  application_code: string;
  user_id: string;
  consent_id: string;
  requested_amount: number;
  approved_amount: number | null;
  tenor_months: number;
  purpose: string;
  financial_summary: {
    monthly_revenue: number;
    monthly_expense: number;
    net_profit: number;
  };
  aggregate_snapshot: {
    active_months: number;
    avg_monthly_volume: number;
    avg_monthly_frequency: number;
    stability_index: number;
    seasonality_factor: number;
  };
  initial_score: number;
  score_breakdown: ScoreBreakdownItem[];
  slik_status: 'PENDING' | 'CLEAR' | 'WATCHLIST';
  slik_checked_at: string | null;
  partner_decision: 'PENDING' | 'APPROVED' | 'REJECTED';
  partner_notes: string | null;
  disbursement_tx_id: string | null;
  status:
    | 'SUBMITTED'
    | 'SCORED'
    | 'PARTNER_REVIEW'
    | 'APPROVED'
    | 'DISBURSED'
    | 'REJECTED';
  correlation_id: string;
  created_at: string;
  updated_at: string;
}

export interface DbArusModalInstallment {
  id: string;
  application_id: string;
  user_id: string;
  installment_no: number;
  due_date: string;
  amount: number;
  va_number: string;
  status: 'UNPAID' | 'PAID' | 'OVERDUE';
  reminder_h3_sent: boolean;
  reminder_h1_sent: boolean;
  reminder_h0_sent: boolean;
  paid_tx_id: string | null;
  paid_at: string | null;
}

export interface DbMerchant {
  id: string;
  user_id: string;
  merchant_code: string;
  business_name: string;
  api_key_hash: string;
  api_key_prefix: string;
  api_key_last4: string;
  rate_limit_rpm: number;
  webhook_url: string;
  webhook_secret_masked: string;
  webhook_secret_internal: string;
  status: 'ONBOARDING' | 'ACTIVE' | 'SUSPENDED';
  requests_this_minute: number;
  created_at: string;
}

export interface DbWebhookDelivery {
  id: string;
  merchant_id: string;
  event_type: string;
  webhook_url: string;
  signature_hmac: string;
  http_status: number;
  payload: Record<string, unknown>;
  correlation_id: string;
  delivered_at: string;
}

export interface DbReconciliationReport {
  id: string;
  report_code: string;
  report_date: string;
  total_internal_tx: number;
  total_external_matched: number;
  discrepancy_count: number;
  discrepancy_details: string[];
  duration_ms: number;
  ledger_debit_sum: number;
  ledger_credit_plus_reversal_sum: number;
  status: 'MATCHED' | 'DISCREPANCY_FOUND';
  created_at: string;
}

export interface DbNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  category: 'PAYMENT' | 'ARUSMODAL_REMINDER' | 'SECURITY' | 'CONSENT';
  related_code?: string;
  read: boolean;
  correlation_id: string;
  created_at: string;
}

export interface DbUmkmMonthlyMetric {
  id: string;
  user_id: string;
  user_code: string;
  month_period: string;
  qris_volume: number;
  va_volume: number;
  transfer_volume: number;
  tx_frequency: number;
  stability_index: number;
  seasonality_factor: number;
}

export interface DbHttpAuditLog {
  id: string;
  method: string;
  path: string;
  status: number;
  actor_code: string;
  correlation_id: string;
  idempotency_key: string | null;
  replayed: boolean;
  phase: string;
  duration_ms: number;
  response_preview: unknown;
  created_at: string;
}

export interface FlopMockDatabase {
  users: DbUser[];
  wallets: DbWallet[];
  transactions: DbTransaction[];
  ledger_entries: DbLedgerEntry[];
  idempotency_records: DbIdempotencyRecord[];
  redis_idempotency_cache: Map<string, RedisIdempotencyEntry>;
  outbox_events: DbOutboxEvent[];
  processed_events: DbProcessedEvent[];
  dlq_messages: DbDlqMessage[];
  virtual_accounts: DbVirtualAccount[];
  qris_codes: DbQrisCode[];
  consents: DbConsent[];
  arusmodal_applications: DbArusModalApplication[];
  arusmodal_installments: DbArusModalInstallment[];
  merchants: DbMerchant[];
  webhook_deliveries: DbWebhookDelivery[];
  reconciliation_reports: DbReconciliationReport[];
  notifications: DbNotification[];
  umkm_monthly_metrics: DbUmkmMonthlyMetric[];
  http_audit_logs: DbHttpAuditLog[];
  simulation_flags: {
    redis_down: boolean;
    bank_mode: 'NORMAL' | 'TIMEOUT' | 'DOWN';
    circuit_breaker: {
      state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
      consecutive_failures: number;
      opened_at_ms: number | null;
    };
  };
  counters: Record<string, number>;
}

export function hashSecret(raw: string): string {
  return crypto.createHash('sha256').update(`flop-salt:${raw}`).digest('hex');
}

export function verifySecret(raw: string, expectedHash: string): boolean {
  return hashSecret(raw) === expectedHash;
}

export function mapTxStatusToDisplay(status: TxStatus): DisplayTxStatus {
  if (status === 'SUCCESS') return 'COMPLETED';
  if (status === 'PENDING_BANK') return 'PENDING_BANK';
  if (status === 'REJECTED') return 'REJECTED';
  if (status === 'REVERSED') return 'REVERSED';
  return 'FAILED';
}

function buildInitialSeed(): FlopMockDatabase {
  const passwordHash = hashSecret('password123');
  const pinHash = hashSecret('123456');
  const now = '2026-12-03T07:00:00.000Z';

  const users: DbUser[] = [
    {
      id: 'usr-flp001',
      user_code: 'FLP001',
      username: 'andi',
      display_name: 'Andi Wijaya',
      email: 'andi@flop-demo.local',
      phone_raw: '081234567890',
      nik_raw: '3201123456780001',
      role: 'INDIVIDU',
      kyc_status: 'VERIFIED',
      password_hash: passwordHash,
      pin_hash: pinHash,
      status: 'ACTIVE',
      created_at: now,
    },
    {
      id: 'usr-flp002',
      user_code: 'FLP002',
      username: 'budi',
      display_name: 'Budi Santoso',
      business_name: 'Warung Kopi Budi',
      email: 'budi@flop-demo.local',
      phone_raw: '081298765432',
      nik_raw: '3404123456780002',
      role: 'UMKM',
      kyc_status: 'VERIFIED',
      password_hash: passwordHash,
      pin_hash: pinHash,
      status: 'ACTIVE',
      created_at: now,
    },
    {
      id: 'usr-flp003',
      user_code: 'FLP003',
      username: 'citra',
      display_name: 'Citra Lestari',
      business_name: 'Batik Citra',
      email: 'citra@flop-demo.local',
      phone_raw: '081345678901',
      nik_raw: '3471123456780003',
      role: 'UMKM',
      kyc_status: 'UNVERIFIED',
      password_hash: passwordHash,
      pin_hash: pinHash,
      status: 'ACTIVE',
      created_at: now,
    },
    {
      id: 'usr-mrc001',
      user_code: 'MRC001',
      username: 'merchant_kopi',
      display_name: 'Kopi Nusantara B2B',
      business_name: 'PT Kopi Nusantara Sejahtera',
      email: 'merchant@flop-demo.local',
      phone_raw: '081112223344',
      nik_raw: '3171123456780004',
      role: 'MERCHANT_B2B',
      kyc_status: 'VERIFIED',
      password_hash: passwordHash,
      pin_hash: pinHash,
      status: 'ACTIVE',
      created_at: now,
    },
    {
      id: 'usr-mtr001',
      user_code: 'MTR001',
      username: 'mitra_bpr',
      display_name: 'BPR Sejahtera Berizin OJK',
      business_name: 'PT BPR Sejahtera Mandiri',
      email: 'mitra@flop-demo.local',
      phone_raw: '081555666777',
      nik_raw: '3173123456780005',
      role: 'MITRA_OJK',
      kyc_status: 'VERIFIED',
      password_hash: passwordHash,
      pin_hash: pinHash,
      status: 'ACTIVE',
      created_at: now,
    },
    {
      id: 'usr-ops001',
      user_code: 'OPS001',
      username: 'finance_ops',
      display_name: 'Tim Ops Finance',
      email: 'finance@flop-demo.local',
      phone_raw: '081777888999',
      nik_raw: '3174123456780006',
      role: 'OPS_FINANCE',
      kyc_status: 'VERIFIED',
      password_hash: passwordHash,
      pin_hash: pinHash,
      status: 'ACTIVE',
      created_at: now,
    },
    {
      id: 'usr-ops002',
      user_code: 'OPS002',
      username: 'sre_cs',
      display_name: 'Tim CS & SRE',
      email: 'sre@flop-demo.local',
      phone_raw: '081999000111',
      nik_raw: '3175123456780007',
      role: 'OPS_CS',
      kyc_status: 'VERIFIED',
      password_hash: passwordHash,
      pin_hash: pinHash,
      status: 'ACTIVE',
      created_at: now,
    },
  ];

  // Opening balances are balanced by WLT-SYS-SETTLEMENT so SUM(DEBIT) === SUM(CREDIT) + SUM(REVERSAL_CREDIT)
  const wallets: DbWallet[] = [
    {
      id: 'wlt-flp001',
      user_id: 'usr-flp001',
      opening_balance: 100_000,
      balance: 100_000,
      currency: 'IDR',
      status: 'ACTIVE',
      is_system: false,
      updated_at: now,
    },
    {
      id: 'wlt-flp002',
      user_id: 'usr-flp002',
      opening_balance: 500_000,
      balance: 500_000,
      currency: 'IDR',
      status: 'ACTIVE',
      is_system: false,
      updated_at: now,
    },
    {
      id: 'wlt-flp003',
      user_id: 'usr-flp003',
      opening_balance: 250_000,
      balance: 250_000,
      currency: 'IDR',
      status: 'ACTIVE',
      is_system: false,
      updated_at: now,
    },
    {
      id: 'wlt-mrc001',
      user_id: 'usr-mrc001',
      opening_balance: 1_000_000,
      balance: 1_000_000,
      currency: 'IDR',
      status: 'ACTIVE',
      is_system: false,
      updated_at: now,
    },
    {
      id: 'wlt-mtr001',
      user_id: 'usr-mtr001',
      opening_balance: 50_000_000,
      balance: 50_000_000,
      currency: 'IDR',
      status: 'ACTIVE',
      is_system: false,
      updated_at: now,
    },
    {
      id: 'wlt-ops001',
      user_id: 'usr-ops001',
      opening_balance: 0,
      balance: 0,
      currency: 'IDR',
      status: 'ACTIVE',
      is_system: false,
      updated_at: now,
    },
    {
      id: 'wlt-ops002',
      user_id: 'usr-ops002',
      opening_balance: 0,
      balance: 0,
      currency: 'IDR',
      status: 'ACTIVE',
      is_system: false,
      updated_at: now,
    },
    {
      id: 'wlt-sys-settlement',
      user_id: 'sys-settlement',
      opening_balance: 1_000_000_000,
      balance: 1_000_000_000,
      currency: 'IDR',
      status: 'ACTIVE',
      is_system: true,
      updated_at: now,
    },
  ];

  // Seed historical transactions across statuses so History, Inspector, Inquiry Worker & Ledger are non-empty and mathematically balanced
  const seedCorr1 = '11111111-1111-4111-8111-111111111101';
  const seedCorr2 = '11111111-1111-4111-8111-111111111102';
  const seedCorr3 = '11111111-1111-4111-8111-111111111103';

  const transactions: DbTransaction[] = [
    {
      id: 'tx-seed-001',
      transaction_code: 'TRX-20261201-0001',
      rail_type: 'INTERNAL',
      sender_wallet_id: 'wlt-flp001',
      recipient_wallet_id: 'wlt-flp002',
      external_destination: null,
      external_ref_id: null,
      amount: 50_000,
      fee: 0,
      currency: 'IDR',
      status: 'SUCCESS',
      description: 'Pembelian paket kopi Warung Kopi Budi',
      idempotency_key: 'seed-idemp-001',
      correlation_id: seedCorr1,
      created_at: '2026-12-01T09:15:00.000Z',
      updated_at: '2026-12-01T09:15:01.000Z',
    },
    {
      id: 'tx-seed-002',
      transaction_code: 'TRX-20261202-0002',
      rail_type: 'QRIS',
      sender_wallet_id: 'wlt-flp002',
      recipient_wallet_id: 'wlt-mrc001',
      external_destination: { qris_id: 'QRIS-MRC001-01', merchant_name: 'Kopi Nusantara B2B' },
      external_ref_id: 'EXT-SEED-QRIS-002',
      amount: 75_000,
      fee: 0,
      currency: 'IDR',
      status: 'SUCCESS',
      description: 'Restok biji kopi via QRIS',
      idempotency_key: 'seed-idemp-002',
      correlation_id: seedCorr2,
      created_at: '2026-12-02T11:20:00.000Z',
      updated_at: '2026-12-02T11:20:02.000Z',
    },
    {
      id: 'tx-seed-003',
      transaction_code: 'TRX-20261203-0003',
      rail_type: 'BI_FAST',
      sender_wallet_id: 'wlt-flp002',
      recipient_wallet_id: 'wlt-sys-settlement',
      external_destination: { bank_code: 'BCA', account_number: '5420019283', recipient_name: 'Supplier Gula Aren' },
      external_ref_id: 'EXT-SEED-REJ-003',
      amount: 40_000,
      fee: 0,
      currency: 'IDR',
      status: 'REVERSED',
      description: 'Transfer BI-FAST ditolak rekening tujuan (auto-reversal)',
      idempotency_key: 'seed-idemp-003',
      correlation_id: seedCorr3,
      created_at: '2026-12-03T06:10:00.000Z',
      updated_at: '2026-12-03T06:10:04.000Z',
    },
  ];

  // Adjust balances to match exact ledger entries:
  // Start balances above were net; let's compute exact wallet balances from opening_balance + ledger_entries!
  const ledger_entries: DbLedgerEntry[] = [
    // tx-seed-001: 50,000 from flp001 -> flp002
    { id: 'ldg-001a', transaction_id: 'tx-seed-001', wallet_id: 'wlt-flp001', entry_type: 'DEBIT', amount: 50_000, created_at: '2026-12-01T09:15:00.000Z' },
    { id: 'ldg-001b', transaction_id: 'tx-seed-001', wallet_id: 'wlt-flp002', entry_type: 'CREDIT', amount: 50_000, created_at: '2026-12-01T09:15:00.000Z' },
    // tx-seed-002: 75,000 from flp002 -> mrc001
    { id: 'ldg-002a', transaction_id: 'tx-seed-002', wallet_id: 'wlt-flp002', entry_type: 'DEBIT', amount: 75_000, created_at: '2026-12-02T11:20:00.000Z' },
    { id: 'ldg-002b', transaction_id: 'tx-seed-002', wallet_id: 'wlt-mrc001', entry_type: 'CREDIT', amount: 75_000, created_at: '2026-12-02T11:20:00.000Z' },
    // tx-seed-003: 40,000 debited from flp002 -> clearing, then reversed back!
    { id: 'ldg-003a', transaction_id: 'tx-seed-003', wallet_id: 'wlt-flp002', entry_type: 'DEBIT', amount: 40_000, created_at: '2026-12-03T06:10:00.000Z' },
    { id: 'ldg-003b', transaction_id: 'tx-seed-003', wallet_id: 'wlt-sys-settlement', entry_type: 'CREDIT', amount: 40_000, created_at: '2026-12-03T06:10:00.000Z' },
    { id: 'ldg-003c', transaction_id: 'tx-seed-003', wallet_id: 'wlt-sys-settlement', entry_type: 'DEBIT', amount: 40_000, created_at: '2026-12-03T06:10:04.000Z' },
    { id: 'ldg-003d', transaction_id: 'tx-seed-003', wallet_id: 'wlt-flp002', entry_type: 'REVERSAL_CREDIT', amount: 40_000, created_at: '2026-12-03T06:10:04.000Z' },
  ];

  // Set opening balances so final live balances equal exact Tahap D seed targets:
  // andi = 100,000 (after -50,000 -> opening = 150,000)
  // budi = 500,000 (after +50,000 -75,000 -40,000 +40,000 -> net -25,000 -> opening = 525,000)
  // merchant_kopi = 1,000,000 (after +75,000 -> opening = 925,000)
  wallets[0].opening_balance = 150_000;
  wallets[0].balance = 100_000;
  wallets[1].opening_balance = 525_000;
  wallets[1].balance = 500_000;
  wallets[3].opening_balance = 925_000;
  wallets[3].balance = 1_000_000;

  const outbox_events: DbOutboxEvent[] = [
    {
      id: 'obx-seed-001',
      event_id: 'evt-seed-001',
      aggregate_id: 'TRX-20261201-0001',
      topic: 'flop.payments.events.v1',
      event_type: 'TRANSFER_COMPLETED',
      schema_version: '1.0',
      payload: { transaction_code: 'TRX-20261201-0001', amount: 50_000, rail_type: 'INTERNAL' },
      correlation_id: seedCorr1,
      created_at: '2026-12-01T09:15:00.000Z',
      published_at: '2026-12-01T09:15:02.000Z',
    },
    {
      id: 'obx-seed-002',
      event_id: 'evt-seed-002',
      aggregate_id: 'TRX-20261202-0002',
      topic: 'flop.payments.events.v1',
      event_type: 'QRIS_PAID',
      schema_version: '1.0',
      payload: { transaction_code: 'TRX-20261202-0002', amount: 75_000, rail_type: 'QRIS' },
      correlation_id: seedCorr2,
      created_at: '2026-12-02T11:20:00.000Z',
      published_at: '2026-12-02T11:20:02.000Z',
    },
    {
      id: 'obx-seed-003',
      event_id: 'evt-seed-003',
      aggregate_id: 'TRX-20261203-0003',
      topic: 'flop.payments.events.v1',
      event_type: 'TRANSFER_FAILED',
      schema_version: '1.0',
      payload: { transaction_code: 'TRX-20261203-0003', amount: 40_000, rail_type: 'BI_FAST', reversed: true },
      correlation_id: seedCorr3,
      created_at: '2026-12-03T06:10:04.000Z',
      published_at: '2026-12-03T06:10:05.000Z',
    },
  ];

  const processed_events: DbProcessedEvent[] = [
    { id: 'prc-001', consumer_group: 'cg-notification', event_id: 'evt-seed-001', processed_at: '2026-12-01T09:15:02.000Z' },
    { id: 'prc-002', consumer_group: 'cg-reconciliation', event_id: 'evt-seed-001', processed_at: '2026-12-01T09:15:02.000Z' },
    { id: 'prc-003', consumer_group: 'cg-notification', event_id: 'evt-seed-002', processed_at: '2026-12-02T11:20:03.000Z' },
    { id: 'prc-004', consumer_group: 'cg-reconciliation', event_id: 'evt-seed-002', processed_at: '2026-12-02T11:20:03.000Z' },
    { id: 'prc-005', consumer_group: 'cg-notification', event_id: 'evt-seed-003', processed_at: '2026-12-03T06:10:06.000Z' },
  ];

  const virtual_accounts: DbVirtualAccount[] = [
    {
      id: 'va-seed-001',
      va_number: '88081298765432',
      bank_code: 'MANDIRI',
      user_id: 'usr-mrc001',
      purpose: 'MERCHANT_PAYMENT',
      label: 'Invoice Bahan Baku Kopi Nusantara',
      expected_amount: 120_000,
      status: 'ACTIVE',
      reference_id: 'INV-MRC-001',
      expires_at: '2026-12-31T23:59:59.000Z',
      created_at: now,
    },
    {
      id: 'va-seed-002',
      va_number: '88081234567890',
      bank_code: 'BRI',
      user_id: 'usr-flp001',
      purpose: 'TOPUP',
      label: 'Top Up Saldo Wallet Andi',
      expected_amount: 150_000,
      status: 'ACTIVE',
      reference_id: 'TOPUP-ANDI-001',
      expires_at: '2026-12-31T23:59:59.000Z',
      created_at: now,
    },
  ];

  const qris_codes: DbQrisCode[] = [
    {
      id: 'qris-seed-001',
      qr_string: 'ID.CO.FLOP.QRIS.WARUNGKOPIBUDI.001',
      merchant_user_id: 'usr-flp002',
      merchant_name: 'Warung Kopi Budi',
      amount: 25_000,
      status: 'ACTIVE',
      created_at: now,
    },
    {
      id: 'qris-seed-002',
      qr_string: 'ID.CO.FLOP.QRIS.KOPINUSANTARA.002',
      merchant_user_id: 'usr-mrc001',
      merchant_name: 'Kopi Nusantara B2B',
      amount: 60_000,
      status: 'ACTIVE',
      created_at: now,
    },
  ];

  // Budi (FLP002) has 4 months of metrics (>= 3 months eligible); Citra (FLP003) has 1 month (< 3 months not eligible)
  const umkm_monthly_metrics: DbUmkmMonthlyMetric[] = [
    {
      id: 'met-budi-08',
      user_id: 'usr-flp002',
      user_code: 'FLP002',
      month_period: '2026-08',
      qris_volume: 6_200_000,
      va_volume: 2_400_000,
      transfer_volume: 1_900_000,
      tx_frequency: 112,
      stability_index: 0.84,
      seasonality_factor: 0.96,
    },
    {
      id: 'met-budi-09',
      user_id: 'usr-flp002',
      user_code: 'FLP002',
      month_period: '2026-09',
      qris_volume: 6_850_000,
      va_volume: 2_600_000,
      transfer_volume: 2_100_000,
      tx_frequency: 124,
      stability_index: 0.87,
      seasonality_factor: 1.01,
    },
    {
      id: 'met-budi-10',
      user_id: 'usr-flp002',
      user_code: 'FLP002',
      month_period: '2026-10',
      qris_volume: 7_400_000,
      va_volume: 2_900_000,
      transfer_volume: 2_250_000,
      tx_frequency: 136,
      stability_index: 0.89,
      seasonality_factor: 1.04,
    },
    {
      id: 'met-budi-11',
      user_id: 'usr-flp002',
      user_code: 'FLP002',
      month_period: '2026-11',
      qris_volume: 7_950_000,
      va_volume: 3_150_000,
      transfer_volume: 2_500_000,
      tx_frequency: 148,
      stability_index: 0.91,
      seasonality_factor: 1.07,
    },
    {
      id: 'met-citra-11',
      user_id: 'usr-flp003',
      user_code: 'FLP003',
      month_period: '2026-11',
      qris_volume: 1_850_000,
      va_volume: 650_000,
      transfer_volume: 400_000,
      tx_frequency: 29,
      stability_index: 0.62,
      seasonality_factor: 0.92,
    },
  ];

  // Note: raw API key is NEVER placed inside default API responses; this hash matches demo header key when needed
  const demoMerchantRawKey = 'flp_live_demo_merchant_89af';
  const merchants: DbMerchant[] = [
    {
      id: 'mrc-001',
      user_id: 'usr-mrc001',
      merchant_code: 'MRC001',
      business_name: 'PT Kopi Nusantara Sejahtera',
      api_key_hash: hashSecret(demoMerchantRawKey),
      api_key_prefix: 'flp_live_',
      api_key_last4: '89af',
      rate_limit_rpm: 60,
      webhook_url: 'http://localhost:4000/mock-merchant/webhook',
      webhook_secret_masked: 'whsec_••••••••c4d2',
      webhook_secret_internal: 'whsec_flop_demo_kopi_c4d2',
      status: 'ACTIVE',
      requests_this_minute: 3,
      created_at: now,
    },
  ];

  const reconciliation_reports: DbReconciliationReport[] = [
    {
      id: 'rec-seed-001',
      report_code: 'RECON-20261202-01',
      report_date: '2026-12-02',
      total_internal_tx: 2,
      total_external_matched: 2,
      discrepancy_count: 0,
      discrepancy_details: [],
      duration_ms: 420,
      ledger_debit_sum: 125_000,
      ledger_credit_plus_reversal_sum: 125_000,
      status: 'MATCHED',
      created_at: '2026-12-02T23:55:00.000Z',
    },
  ];

  const notifications: DbNotification[] = [
    {
      id: 'ntf-seed-001',
      user_id: 'usr-flp002',
      title: 'Pembayaran QRIS masuk Rp50.000',
      message: 'Transfer internal dari Andi Wijaya tercatat final (TRX-20261201-0001).',
      category: 'PAYMENT',
      related_code: 'TRX-20261201-0001',
      read: false,
      correlation_id: seedCorr1,
      created_at: '2026-12-01T09:15:02.000Z',
    },
    {
      id: 'ntf-seed-002',
      user_id: 'usr-flp002',
      title: 'Reversal BI-FAST Rp40.000 selesai',
      message: 'Transfer BI-FAST ditolak bank tujuan. Dana Rp40.000 dikembalikan ke saldo via REVERSAL_CREDIT.',
      category: 'PAYMENT',
      related_code: 'TRX-20261203-0003',
      read: false,
      correlation_id: seedCorr3,
      created_at: '2026-12-03T06:10:06.000Z',
    },
  ];

  const dlq_messages: DbDlqMessage[] = [
    {
      id: 'dlq-seed-001',
      event_id: 'evt-dlq-seed-001',
      original_topic: 'flop.payments.events.v1',
      consumer_group: 'cg-notification',
      payload: {
        transaction_code: 'TRX-20261202-0002',
        description: 'Contoh pesan gagal sementara pada simulasi DLQ',
        amount: 75_000,
      },
      error_message: 'SMTP/Push Gateway timeout setelah 3x retry eksponensial',
      retry_count: 3,
      status: 'PENDING_REPLAY',
      correlation_id: seedCorr2,
      created_at: '2026-12-02T11:25:00.000Z',
      replayed_at: null,
    },
  ];

  return {
    users,
    wallets,
    transactions,
    ledger_entries,
    idempotency_records: [],
    redis_idempotency_cache: new Map(),
    outbox_events,
    processed_events,
    dlq_messages,
    virtual_accounts,
    qris_codes,
    consents: [],
    arusmodal_applications: [],
    arusmodal_installments: [],
    merchants,
    webhook_deliveries: [],
    reconciliation_reports,
    notifications,
    umkm_monthly_metrics,
    http_audit_logs: [],
    simulation_flags: {
      redis_down: false,
      bank_mode: 'NORMAL',
      circuit_breaker: {
        state: 'CLOSED',
        consecutive_failures: 0,
        opened_at_ms: null,
      },
    },
    counters: {
      tx: 4,
      app: 1,
      va: 3,
      qris: 3,
      recon: 2,
    },
  };
}

let dbInstance: FlopMockDatabase = buildInitialSeed();
let lockQueue: Promise<void> = Promise.resolve();

/**
 * Mengembalikan referensi tunggal Hardcoded Mock DB yang berpura-pura menjadi
 * flop_ledger_db, flop_analytics_db, Redis idempotency store, dan Kafka topics.
 */
export function getMockDb(): FlopMockDatabase {
  return dbInstance;
}

export function resetMockDb(): FlopMockDatabase {
  dbInstance = buildInitialSeed();
  return dbInstance;
}

/**
 * Mensimulasikan row-level lock (`SELECT ... FOR UPDATE`) secara serial di memori
 * untuk mencegah race condition mutasi ganda pada request paralel.
 */
export async function withDbTransactionLock<T>(fn: (db: FlopMockDatabase) => Promise<T> | T): Promise<T> {
  const previous = lockQueue;
  let release!: () => void;
  lockQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await fn(dbInstance);
  } finally {
    release();
  }
}

export function nextDbCode(prefix: string, counterKey: keyof FlopMockDatabase['counters'] | string): string {
  const current = dbInstance.counters[counterKey] ?? 1;
  dbInstance.counters[counterKey] = current + 1;
  return `${prefix}-${String(current).padStart(4, '0')}`;
}

