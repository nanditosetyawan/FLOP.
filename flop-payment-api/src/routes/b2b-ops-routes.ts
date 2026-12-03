import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  getMockDb,
  hashSecret,
  mapTxStatusToDisplay,
  resetMockDb,
} from '../../../database/flop-mock-db.js';
import { requireAuth, resetRateLimits, type AuthedRequest } from '../common/auth.js';
import { getCorrelationId, sendProblem, sendSuccess } from '../common/http-helpers.js';
import { externalAclAdapter } from '../services/adapters.js';
import {
  dispatchMerchantWebhook,
  replayDlqMessage,
  runAutomatedReconciliation,
  runInquiryWorker,
  runInstallmentReminderWorker,
} from '../services/workers.js';

const OnboardSchema = z.object({
  business_name: z.string().min(3),
  webhook_url: z.string().url(),
  rate_limit_rpm: z.number().int().min(5).max(1000).default(60),
});

const SimulationToggleSchema = z.object({
  redis_down: z.boolean().optional(),
  bank_mode: z.enum(['NORMAL', 'TIMEOUT', 'DOWN']).optional(),
  reset_circuit_breaker: z.boolean().optional(),
});

export function createB2bAndOpsRouter(): Router {
  const router = Router();

  // --- MERCHANT B2B (Phase 3A) ---
  router.get('/b2b/merchants/me', requireAuth({ roles: ['MERCHANT_B2B'] }), (req: AuthedRequest, res) => {
    const db = getMockDb();
    const merchant = db.merchants.find((m) => m.user_id === req.auth!.user_id);
    if (!merchant) {
      sendSuccess(req, res, 200, { merchant: null, webhook_deliveries: [] }, { phase: 'Phase 3 / B2B' });
      return;
    }

    const wallet = db.wallets.find((w) => w.user_id === req.auth!.user_id);
    const merchantTxs = db.transactions
      .filter((t) => t.sender_wallet_id === wallet?.id || t.recipient_wallet_id === wallet?.id)
      .slice(0, 20)
      .map((t) => ({
        id: t.id,
        transaction_code: t.transaction_code,
        rail_type: t.rail_type,
        amount: t.amount,
        status: t.status,
        display_status: mapTxStatusToDisplay(t.status),
        correlation_id: t.correlation_id,
        created_at: t.created_at,
      }));

    // Strict security: NEVER expose api_key_hash or raw webhook_secret_internal in response
    sendSuccess(
      req,
      res,
      200,
      {
        merchant: {
          id: merchant.id,
          merchant_code: merchant.merchant_code,
          business_name: merchant.business_name,
          api_key_masked: `${merchant.api_key_prefix}••••••••${merchant.api_key_last4}`,
          rate_limit_rpm: merchant.rate_limit_rpm,
          requests_this_minute: merchant.requests_this_minute,
          webhook_url: merchant.webhook_url,
          webhook_secret_masked: merchant.webhook_secret_masked,
          status: merchant.status,
          created_at: merchant.created_at,
        },
        wallet_balance: wallet?.balance ?? 0,
        merchant_transactions: merchantTxs,
        webhook_deliveries: db.webhook_deliveries.filter((w) => w.merchant_id === merchant.id).slice(0, 15),
      },
      { phase: 'Phase 3 / B2B Merchant' },
    );
  });

  router.post('/b2b/merchants/onboard', requireAuth({ roles: ['MERCHANT_B2B'] }), (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const parsed = OnboardSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/validation-error',
        title: 'Invalid Merchant Onboarding Data',
        status: 400,
        detail: 'Nama bisnis, webhook_url valid, dan kuota rate limit (5-1000 RPM) wajib diisi.',
        instance: req.originalUrl,
        correlationId,
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const db = getMockDb();
    let merchant = db.merchants.find((m) => m.user_id === req.auth!.user_id);
    if (merchant) {
      merchant.business_name = parsed.data.business_name;
      merchant.webhook_url = parsed.data.webhook_url;
      merchant.rate_limit_rpm = parsed.data.rate_limit_rpm;
      merchant.status = 'ACTIVE';
    } else {
      merchant = {
        id: `mrc-${crypto.randomUUID().slice(0, 8)}`,
        user_id: req.auth!.user_id,
        merchant_code: `MRC${String(db.merchants.length + 1).padStart(3, '0')}`,
        business_name: parsed.data.business_name,
        api_key_hash: hashSecret('flp_live_pending_rotate'),
        api_key_prefix: 'flp_live_',
        api_key_last4: '0000',
        rate_limit_rpm: parsed.data.rate_limit_rpm,
        webhook_url: parsed.data.webhook_url,
        webhook_secret_masked: 'whsec_••••••••0000',
        webhook_secret_internal: `whsec_${crypto.randomBytes(8).toString('hex')}`,
        status: 'ACTIVE',
        requests_this_minute: 0,
        created_at: new Date().toISOString(),
      };
      db.merchants.push(merchant);
    }

    sendSuccess(
      req,
      res,
      201,
      {
        merchant_code: merchant.merchant_code,
        business_name: merchant.business_name,
        rate_limit_rpm: merchant.rate_limit_rpm,
        webhook_url: merchant.webhook_url,
        status: merchant.status,
      },
      { phase: 'Phase 3 / B2B Onboard' },
    );
  });

  router.post('/b2b/merchants/api-keys', requireAuth({ roles: ['MERCHANT_B2B'] }), (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const db = getMockDb();
    const merchant = db.merchants.find((m) => m.user_id === req.auth!.user_id);
    if (!merchant) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/not-found',
        title: 'Merchant Profile Not Found',
        status: 404,
        detail: 'Lakukan onboarding merchant terlebih dahulu.',
        instance: req.originalUrl,
        correlationId,
        code: 'MERCHANT_NOT_FOUND',
      });
      return;
    }

    const suffix = crypto.randomBytes(6).toString('hex');
    const rawKey = `flp_live_${suffix}`;
    merchant.api_key_hash = hashSecret(rawKey);
    merchant.api_key_prefix = 'flp_live_';
    merchant.api_key_last4 = rawKey.slice(-4);

    sendSuccess(
      req,
      res,
      201,
      {
        one_time_raw_api_key: rawKey,
        api_key_masked: `${merchant.api_key_prefix}••••••••${merchant.api_key_last4}`,
        notice: 'Simpan key ini sekarang. Hanya hash SHA-256 dan 4 karakter akhir yang disimpan.',
      },
      { phase: 'Phase 3 / API Key Rotation' },
    );
  });

  router.post('/b2b/webhooks/test', requireAuth({ roles: ['MERCHANT_B2B'] }), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const eventType = String(req.body?.event_type ?? 'VA_PAID');
    const delivery = await dispatchMerchantWebhook(
      req.auth!.user_id,
      eventType,
      {
        test_event: true,
        sample_amount: 125_000,
        currency: 'IDR',
      },
      correlationId,
    );
    sendSuccess(req, res, 200, { delivery }, { phase: 'Phase 3 / Webhook HMAC' });
  });

  // --- OPS FINANCE & CS/SRE ---
  router.get('/ops/reconciliation/reports', requireAuth({ roles: ['OPS_FINANCE', 'OPS_CS'] }), (req: AuthedRequest, res) => {
    const db = getMockDb();
    const debitSum = db.ledger_entries.filter((l) => l.entry_type === 'DEBIT').reduce((a, b) => a + b.amount, 0);
    const creditPlusRevSum = db.ledger_entries
      .filter((l) => l.entry_type === 'CREDIT' || l.entry_type === 'REVERSAL_CREDIT')
      .reduce((a, b) => a + b.amount, 0);
    const totalUserBalance = db.wallets.filter((w) => !w.is_system).reduce((a, b) => a + b.balance, 0);

    sendSuccess(
      req,
      res,
      200,
      {
        reports: db.reconciliation_reports,
        ledger_audit: {
          total_user_wallet_balance: totalUserBalance,
          sum_debit: debitSum,
          sum_credit_plus_reversal: creditPlusRevSum,
          balanced: debitSum === creditPlusRevSum,
          negative_wallets: db.wallets.filter((w) => w.balance < 0).length,
        },
      },
      { phase: 'Phase 2 / Reconciliation' },
    );
  });

  router.post('/ops/reconciliation/run', requireAuth({ roles: ['OPS_FINANCE'] }), (req: AuthedRequest, res) => {
    const report = runAutomatedReconciliation();
    sendSuccess(req, res, 201, { report }, { phase: 'Phase 2 / Reconciliation Run' });
  });

  router.get('/ops/traces/:correlationId', requireAuth(), (req: AuthedRequest, res) => {
    const query = String(req.params.correlationId).trim();
    const db = getMockDb();

    // Match either exact correlation_id or transaction_code
    const matchedTxByCode = db.transactions.find((t) => t.transaction_code === query || t.id === query);
    const targetCorr = matchedTxByCode ? matchedTxByCode.correlation_id : query;

    const transactions = db.transactions.filter((t) => t.correlation_id === targetCorr);
    const txIds = new Set(transactions.map((t) => t.id));
    const ledger_entries = db.ledger_entries.filter((l) => txIds.has(l.transaction_id));
    const outbox_events = db.outbox_events.filter((o) => o.correlation_id === targetCorr);
    const eventIds = new Set(outbox_events.map((o) => o.event_id));
    const processed_events = db.processed_events.filter((p) => eventIds.has(p.event_id));
    const dlq_messages = db.dlq_messages.filter((d) => d.correlation_id === targetCorr);
    const http_logs = db.http_audit_logs.filter((h) => h.correlation_id === targetCorr);

    sendSuccess(
      req,
      res,
      200,
      {
        correlation_id: targetCorr,
        transactions: transactions.map((t) => ({
          transaction_code: t.transaction_code,
          rail_type: t.rail_type,
          amount: t.amount,
          status: t.status,
          display_status: mapTxStatusToDisplay(t.status),
          external_ref_id: t.external_ref_id,
          idempotency_key: t.idempotency_key,
          created_at: t.created_at,
        })),
        ledger_entries,
        outbox_events,
        processed_events,
        dlq_messages,
        http_logs,
      },
      { phase: 'Observability / X-Correlation-ID' },
    );
  });

  router.get('/ops/dlq', requireAuth({ roles: ['OPS_CS', 'OPS_FINANCE'] }), (req, res) => {
    const db = getMockDb();
    sendSuccess(req, res, 200, { dlq_messages: db.dlq_messages }, { phase: 'Phase 2 / Kafka DLQ' });
  });

  router.post('/ops/dlq/:id/replay', requireAuth({ roles: ['OPS_CS'] }), async (req, res) => {
    const correlationId = getCorrelationId(req, res);
    const replayed = await replayDlqMessage(String(req.params.id), correlationId);
    if (!replayed) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/not-found',
        title: 'DLQ Message Not Found',
        status: 404,
        detail: 'Pesan DLQ tidak ditemukan.',
        instance: req.originalUrl,
        correlationId,
        code: 'DLQ_NOT_FOUND',
      });
      return;
    }
    sendSuccess(req, res, 200, { replayed_message: replayed }, { phase: 'Phase 2 / DLQ Replay SOP' });
  });

  router.post('/ops/inquiry/trigger', requireAuth(), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const targetTxCode = typeof req.body?.transaction_code === 'string' ? req.body.transaction_code : undefined;
    const resolved = await runInquiryWorker(targetTxCode, correlationId);
    sendSuccess(req, res, 200, { resolved_count: resolved.length, resolved }, { phase: 'Phase 1 / Inquiry Worker' });
  });

  router.post('/ops/reminders/trigger', requireAuth(), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const triggered = await runInstallmentReminderWorker(correlationId);
    sendSuccess(req, res, 200, { triggered }, { phase: 'Phase 3 / Installment Reminder' });
  });

  router.post('/ops/simulation/toggle', requireAuth(), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const parsed = SimulationToggleSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/validation-error',
        title: 'Invalid Simulation Toggle',
        status: 400,
        detail: 'Parameter simulasi tidak valid.',
        instance: req.originalUrl,
        correlationId,
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const db = getMockDb();
    if (typeof parsed.data.redis_down === 'boolean') {
      db.simulation_flags.redis_down = parsed.data.redis_down;
    }
    if (parsed.data.bank_mode) {
      db.simulation_flags.bank_mode = parsed.data.bank_mode;
      await externalAclAdapter.syncBankMode(parsed.data.bank_mode, correlationId);
    }
    if (parsed.data.reset_circuit_breaker) {
      db.simulation_flags.circuit_breaker = { state: 'CLOSED', consecutive_failures: 0, opened_at_ms: null };
    }

    sendSuccess(req, res, 200, { simulation_flags: db.simulation_flags }, { phase: 'Chaos Simulation' });
  });

  router.post('/ops/reset-demo', async (_req, res) => {
    resetMockDb();
    resetRateLimits();
    await externalAclAdapter.resetMocks(getCorrelationId(_req, res));
    sendSuccess(_req, res, 200, { reset: true }, { phase: 'Demo Control' });
  });

  // Live Inspector feed for Hybrid Split-Screen Integration Inspector
  router.get('/ops/inspector-feed', (req, res) => {
    const db = getMockDb();
    const pendingBankTxs = db.transactions
      .filter((t) => t.status === 'PENDING_BANK')
      .map((t) => ({
        transaction_code: t.transaction_code,
        external_ref_id: t.external_ref_id,
        amount: t.amount,
        correlation_id: t.correlation_id,
      }));

    sendSuccess(
      req,
      res,
      200,
      {
        simulation_flags: db.simulation_flags,
        http_logs: db.http_audit_logs.slice(0, 15),
        idempotency_summary: {
          redis_entries: db.redis_idempotency_cache.size,
          mock_db_records: db.idempotency_records.length,
          latest_records: db.idempotency_records.slice(-5).reverse(),
        },
        outbox_and_kafka: {
          total_outbox: db.outbox_events.length,
          unpublished_outbox: db.outbox_events.filter((o) => !o.published_at).length,
          processed_events_l4: db.processed_events.length,
          dlq_pending: db.dlq_messages.filter((d) => d.status === 'PENDING_REPLAY').length,
          latest_events: db.outbox_events.slice(-6).reverse(),
        },
        pending_bank_transactions: pendingBankTxs,
      },
      { phase: 'Inspector Telemetry' },
    );
  });

  return router;
}
