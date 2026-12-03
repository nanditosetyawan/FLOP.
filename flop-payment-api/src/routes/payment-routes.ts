import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { z } from 'zod';
import {
  getMockDb,
  mapTxStatusToDisplay,
  nextDbCode,
  withDbTransactionLock,
} from '../../../database/flop-mock-db.js';
import { requireAuth, type AuthedRequest } from '../common/auth.js';
import { getCorrelationId, sendProblem, sendSuccess } from '../common/http-helpers.js';
import {
  acquireIdempotency,
  finalizeIdempotency,
  releaseIdempotencyLock,
} from '../services/idempotency.js';
import { externalAclAdapter } from '../services/adapters.js';
import {
  executeExternalRailDebit,
  executeTransfer,
  serializeTransaction,
} from '../services/orchestrator.js';

const TransferSchema = z.object({
  rail_type: z.enum(['INTERNAL', 'BI_FAST']).default('INTERNAL'),
  recipient_code: z.string().optional(),
  bank_code: z.string().optional(),
  account_number: z.string().optional(),
  recipient_name: z.string().optional(),
  amount: z.number().int().positive(),
  description: z.string().max(240).optional().default(''),
});

const QrisGenSchema = z.object({
  amount: z.number().int().positive().nullable().optional(),
  merchant_note: z.string().max(120).optional(),
});

const QrisPaySchema = z.object({
  qr_string: z.string().min(4),
  amount: z.number().int().positive().optional(),
  note: z.string().max(120).optional(),
});

const VaGenSchema = z.object({
  purpose: z.enum(['TOPUP', 'MERCHANT_PAYMENT']).default('MERCHANT_PAYMENT'),
  expected_amount: z.number().int().positive(),
  label: z.string().max(120).optional(),
  bank_code: z.enum(['BCA', 'MANDIRI', 'BRI', 'BNI']).default('MANDIRI'),
});

const VaPaySchema = z.object({
  va_number: z.string().min(6),
  amount: z.number().int().positive().optional(),
});

const EwalletSchema = z.object({
  provider: z.enum(['GOPAY', 'OVO', 'DANA', 'SHOPEEPAY']),
  phone_number: z.string().min(8).max(16),
  amount: z.number().int().positive(),
  description: z.string().max(160).optional(),
});

async function runIdempotentMutation<T>(
  req: AuthedRequest,
  res: Response,
  endpointName: string,
  payload: unknown,
  phase: string,
  handler: () => Promise<{ ok: true; status: number; data: T } | { ok: false; status: number; code: string; title: string; detail: string }>,
) {
  const correlationId = getCorrelationId(req, res);
  const idempotencyKey = req.header('idempotency-key')?.trim();

  if (!idempotencyKey) {
    sendProblem(req, res, {
      type: 'https://api.flop.local/problems/idempotency-key-missing',
      title: 'Missing Idempotency-Key Header',
      status: 400,
      detail: 'Header Idempotency-Key wajib dikirim untuk setiap mutasi dana.',
      instance: req.originalUrl,
      correlationId,
      code: 'IDEMPOTENCY_KEY_REQUIRED',
    });
    return;
  }

  const actorId = req.auth!.user_id;
  const check = await acquireIdempotency(actorId, endpointName, idempotencyKey, payload, correlationId);

  if (check.action === 'CONFLICT_IN_PROGRESS') {
    sendProblem(req, res, {
      type: 'https://api.flop.local/problems/request-in-progress',
      title: 'Request Currently In Progress',
      status: 409,
      detail: 'Permintaan dengan Idempotency-Key ini sedang diproses oleh instance lain.',
      instance: req.originalUrl,
      correlationId,
      code: 'REQUEST_IN_PROGRESS',
    });
    return;
  }

  if (check.action === 'CONFLICT_MISMATCH') {
    sendProblem(req, res, {
      type: 'https://api.flop.local/problems/idempotency-conflict',
      title: 'Idempotency Key Payload Mismatch',
      status: 409,
      detail: 'Idempotency-Key yang sama tidak boleh dipakai ulang dengan payload berbeda.',
      instance: req.originalUrl,
      correlationId,
      code: 'IDEMPOTENCY_CONFLICT',
    });
    return;
  }

  if (check.action === 'REPLAY') {
    sendSuccess(req, res, check.cachedStatus ?? 201, check.cachedBody as T, {
      phase: `${phase} (Idempotent Replay)`,
      replayed: true,
      idempotencyLayer: check.layer,
    });
    return;
  }

  try {
    const result = await handler();
    if (!result.ok) {
      await releaseIdempotencyLock(actorId, endpointName, idempotencyKey);
      sendProblem(req, res, {
        type: `https://api.flop.local/problems/${result.code.toLowerCase()}`,
        title: result.title,
        status: result.status,
        detail: result.detail,
        instance: req.originalUrl,
        correlationId,
        code: result.code,
      });
      return;
    }

    await finalizeIdempotency(
      actorId,
      endpointName,
      idempotencyKey,
      check.payloadHash,
      result.status,
      result.data,
    );

    sendSuccess(req, res, result.status, result.data, {
      phase,
      replayed: false,
      idempotencyLayer: check.layer,
    });
  } catch (err) {
    await releaseIdempotencyLock(actorId, endpointName, idempotencyKey);
    sendProblem(req, res, {
      type: 'https://api.flop.local/problems/internal-error',
      title: 'Internal Orchestration Error',
      status: 500,
      detail: err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses mutasi.',
      instance: req.originalUrl,
      correlationId,
      code: 'INTERNAL_ERROR',
    });
  }
}

export function createPaymentRouter(): Router {
  const router = Router();

  router.post('/transfers', requireAuth({ allowApiKey: true }), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const parsed = TransferSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/validation-error',
        title: 'Invalid Transfer Payload',
        status: 400,
        detail: 'Payload transfer tidak valid. Pastikan nominal bilangan bulat positif dan tujuan lengkap.',
        instance: req.originalUrl,
        correlationId,
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    await runIdempotentMutation(
      req,
      res,
      'POST /v1/transfers',
      parsed.data,
      'Phase 1 / Transfer Orchestrator',
      async () => {
        const out = await executeTransfer({
          actorUserId: req.auth!.user_id,
          railType: parsed.data.rail_type,
          recipientCode: parsed.data.recipient_code,
          bankCode: parsed.data.bank_code,
          accountNumber: parsed.data.account_number,
          recipientName: parsed.data.recipient_name,
          amount: parsed.data.amount,
          description: parsed.data.description,
          idempotencyKey: req.header('idempotency-key')!.trim(),
          correlationId,
        });
        if (!out.ok) {
          return { ok: false, ...out.error };
        }
        return { ok: true, status: out.status, data: out.data };
      },
    );
  });

  router.get('/transfers', requireAuth({ allowApiKey: true }), (req: AuthedRequest, res) => {
    const db = getMockDb();
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
    const railFilter = req.query.rail_type ? String(req.query.rail_type).toUpperCase() : null;
    const statusFilter = req.query.status ? String(req.query.status).toUpperCase() : null;

    const myWallet = db.wallets.find((w) => w.user_id === req.auth!.user_id);
    const isOpsOrPartner = req.auth!.role === 'OPS_FINANCE' || req.auth!.role === 'OPS_CS';

    const filtered = db.transactions
      .filter((t) => isOpsOrPartner || t.sender_wallet_id === myWallet?.id || t.recipient_wallet_id === myWallet?.id)
      .filter((t) => !railFilter || railFilter === 'ALL' || t.rail_type === railFilter)
      .filter((t) => {
        if (!statusFilter || statusFilter === 'ALL') return true;
        const disp = mapTxStatusToDisplay(t.status);
        return t.status === statusFilter || disp === statusFilter;
      });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const slice = filtered.slice((page - 1) * limit, page * limit).map(serializeTransaction);

    sendSuccess(
      req,
      res,
      200,
      { items: slice },
      {
        phase: 'Phase 1 / History',
        pagination: { page, limit, total, total_pages: totalPages },
      },
    );
  });

  router.get('/transfers/:id', requireAuth({ allowApiKey: true }), (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const db = getMockDb();
    const key = String(req.params.id);
    const tx = db.transactions.find((t) => t.id === key || t.transaction_code === key);

    if (!tx) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/not-found',
        title: 'Transaction Not Found',
        status: 404,
        detail: `Transaksi ${key} tidak ditemukan.`,
        instance: req.originalUrl,
        correlationId,
        code: 'TRANSACTION_NOT_FOUND',
      });
      return;
    }

    const myWallet = db.wallets.find((w) => w.user_id === req.auth!.user_id);
    const isOps = req.auth!.role === 'OPS_FINANCE' || req.auth!.role === 'OPS_CS';
    const isOwner = myWallet && (tx.sender_wallet_id === myWallet.id || tx.recipient_wallet_id === myWallet.id);

    if (!isOps && !isOwner) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/forbidden',
        title: 'Cross-User Access Forbidden',
        status: 403,
        detail: 'Anda tidak memiliki izin melihat detail transaksi milik pengguna lain.',
        instance: req.originalUrl,
        correlationId,
        code: 'FORBIDDEN_CROSS_USER',
      });
      return;
    }

    const ledger = db.ledger_entries.filter((l) => l.transaction_id === tx.id);
    sendSuccess(
      req,
      res,
      200,
      {
        transaction: serializeTransaction(tx),
        ledger_entries: ledger,
      },
      { phase: 'Phase 1 / Transfer Detail' },
    );
  });

  router.get('/qris/active', requireAuth(), (_req, res) => {
    const db = getMockDb();
    sendSuccess(_req, res, 200, { qris_codes: db.qris_codes.slice(0, 12) }, { phase: 'Phase 1 / QRIS' });
  });

  router.post('/qris/generate', requireAuth({ allowApiKey: true }), (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const parsed = QrisGenSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/validation-error',
        title: 'Invalid QRIS Request',
        status: 400,
        detail: 'Format pembuatan QRIS tidak valid.',
        instance: req.originalUrl,
        correlationId,
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const db = getMockDb();
    const user = db.users.find((u) => u.id === req.auth!.user_id)!;
    const code = nextDbCode('QRIS', 'qris');
    const qris = {
      id: `qris-${crypto.randomUUID().slice(0, 8)}`,
      qr_string: `ID.CO.FLOP.QRIS.${user.user_code}.${code}`,
      merchant_user_id: user.id,
      merchant_name: user.business_name ?? user.display_name,
      amount: parsed.data.amount ?? null,
      status: 'ACTIVE' as const,
      created_at: new Date().toISOString(),
    };
    db.qris_codes.unshift(qris);
    sendSuccess(req, res, 201, { qris }, { phase: 'Phase 1 / QRIS Generate' });
  });

  router.post('/qris/pay', requireAuth(), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const parsed = QrisPaySchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/validation-error',
        title: 'Invalid QRIS Payment',
        status: 400,
        detail: 'qr_string wajib diisi.',
        instance: req.originalUrl,
        correlationId,
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    await runIdempotentMutation(req, res, 'POST /v1/qris/pay', parsed.data, 'Phase 1 / QRIS Pay', async () => {
      const db = getMockDb();
      const qris = db.qris_codes.find((q) => q.qr_string === parsed.data.qr_string);
      const payAmount = parsed.data.amount ?? qris?.amount ?? 0;
      if (!payAmount || payAmount <= 0) {
        return {
          ok: false,
          status: 400,
          code: 'AMOUNT_REQUIRED',
          title: 'Nominal Wajib Diisi',
          detail: 'QRIS statis memerlukan nominal pembayaran positif.',
        };
      }

      const merchantWallet = qris ? db.wallets.find((w) => w.user_id === qris.merchant_user_id) : undefined;
      const out = await executeExternalRailDebit({
        actorUserId: req.auth!.user_id,
        railType: 'QRIS',
        recipientWalletId: merchantWallet?.id ?? 'wlt-sys-settlement',
        externalDestination: {
          qris_id: parsed.data.qr_string,
          merchant_name: qris?.merchant_name ?? 'Merchant QRIS Eksternal',
        },
        amount: payAmount,
        description: parsed.data.note || `Pembayaran QRIS ${qris?.merchant_name ?? parsed.data.qr_string}`,
        idempotencyKey: req.header('idempotency-key')!.trim(),
        correlationId,
        eventType: 'QRIS_PAID',
        adapterCheck: (extRef) => externalAclAdapter.payQris(extRef, parsed.data.qr_string, payAmount, correlationId),
      });

      if (!out.ok) return { ok: false, ...out.error };
      if (qris && out.data.transaction.status === 'SUCCESS') qris.status = 'PAID';
      return { ok: true, status: out.status, data: out.data };
    });
  });

  router.get('/va/active', requireAuth(), (req: AuthedRequest, res) => {
    const db = getMockDb();
    sendSuccess(
      req,
      res,
      200,
      { virtual_accounts: db.virtual_accounts.slice(0, 15) },
      { phase: 'Phase 1 / VA' },
    );
  });

  router.post('/va/generate', requireAuth({ allowApiKey: true }), (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const parsed = VaGenSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/validation-error',
        title: 'Invalid VA Request',
        status: 400,
        detail: 'expected_amount positif wajib diisi.',
        instance: req.originalUrl,
        correlationId,
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const db = getMockDb();
    const vaNum = `8808${Date.now().toString().slice(-10)}`;
    const va = {
      id: `va-${crypto.randomUUID().slice(0, 8)}`,
      va_number: vaNum,
      bank_code: parsed.data.bank_code,
      user_id: req.auth!.user_id,
      purpose: parsed.data.purpose,
      label: parsed.data.label || (parsed.data.purpose === 'TOPUP' ? 'Top Up Wallet FLOP' : 'Tagihan Merchant FLOP'),
      expected_amount: parsed.data.expected_amount,
      status: 'ACTIVE' as const,
      reference_id: nextDbCode('INV', 'va'),
      expires_at: new Date(Date.now() + 86_400_000 * 7).toISOString(),
      created_at: new Date().toISOString(),
    };
    db.virtual_accounts.unshift(va);
    sendSuccess(req, res, 201, { virtual_account: va }, { phase: 'Phase 1 / VA Generate' });
  });

  router.post('/va/pay', requireAuth(), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const parsed = VaPaySchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/validation-error',
        title: 'Invalid VA Payment',
        status: 400,
        detail: 'Nomor Virtual Account tidak valid.',
        instance: req.originalUrl,
        correlationId,
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    await runIdempotentMutation(req, res, 'POST /v1/va/pay', parsed.data, 'Phase 1 / VA Pay', async () => {
      const db = getMockDb();
      const va = db.virtual_accounts.find((v) => v.va_number === parsed.data.va_number);
      if (va && va.status === 'PAID') {
        return {
          ok: false,
          status: 422,
          code: 'VA_ALREADY_PAID',
          title: 'VA Sudah Terbayar',
          detail: `Virtual Account ${va.va_number} sudah berstatus PAID.`,
        };
      }

      const amount = parsed.data.amount ?? va?.expected_amount ?? 0;
      if (amount <= 0) {
        return {
          ok: false,
          status: 400,
          code: 'AMOUNT_REQUIRED',
          title: 'Nominal Wajib Diisi',
          detail: 'Masukkan nominal pembayaran Virtual Account.',
        };
      }

      // If VA belongs to TOPUP for self, credit user's wallet from settlement pool; otherwise debit payer
      if (va && va.purpose === 'TOPUP') {
        const topupOut = await withDbTransactionLock((state) => {
          const userWallet = state.wallets.find((w) => w.user_id === req.auth!.user_id);
          const pool = state.wallets.find((w) => w.id === 'wlt-sys-settlement');
          if (!userWallet || !pool) {
            return { ok: false as const, status: 422, code: 'WALLET_MISSING', title: 'Wallet Error', detail: 'Wallet tidak ditemukan.' };
          }
          const now = new Date().toISOString();
          const txId = `tx-${crypto.randomUUID().slice(0, 8)}`;
          const txCode = nextDbCode('TRX-20261203', 'tx');
          pool.balance -= amount;
          userWallet.balance += amount;
          userWallet.updated_at = now;

          const tx = {
            id: txId,
            transaction_code: txCode,
            rail_type: 'VIRTUAL_ACCOUNT' as const,
            sender_wallet_id: pool.id,
            recipient_wallet_id: userWallet.id,
            external_destination: { va_number: va.va_number, bank_code: va.bank_code, purpose: 'TOPUP' },
            external_ref_id: `VA-TOPUP-${txCode}`,
            amount,
            fee: 0,
            currency: 'IDR' as const,
            status: 'SUCCESS' as const,
            description: `Top Up Saldo via VA ${va.bank_code} (${va.va_number})`,
            idempotency_key: req.header('idempotency-key')!.trim(),
            correlation_id: correlationId,
            created_at: now,
            updated_at: now,
          };
          state.transactions.unshift(tx);
          state.ledger_entries.push(
            { id: `ldg-${crypto.randomUUID().slice(0, 8)}`, transaction_id: txId, wallet_id: pool.id, entry_type: 'DEBIT', amount, created_at: now },
            { id: `ldg-${crypto.randomUUID().slice(0, 8)}`, transaction_id: txId, wallet_id: userWallet.id, entry_type: 'CREDIT', amount, created_at: now },
          );
          va.status = 'PAID';
          return {
            ok: true as const,
            status: 201,
            data: { transaction: serializeTransaction(tx), new_balance: userWallet.balance },
          };
        });
        return topupOut;
      }

      const recipientWallet =
        va?.purpose === 'ARUSMODAL_CICILAN'
          ? db.wallets.find((w) => w.user_id === 'usr-mtr001')
          : va
            ? db.wallets.find((w) => w.user_id === va.user_id)
            : undefined;

      const out = await executeExternalRailDebit({
        actorUserId: req.auth!.user_id,
        railType: va?.purpose === 'ARUSMODAL_CICILAN' ? 'ARUSMODAL_REPAYMENT' : 'VIRTUAL_ACCOUNT',
        recipientWalletId: recipientWallet?.id ?? 'wlt-sys-settlement',
        externalDestination: {
          va_number: parsed.data.va_number,
          bank_code: va?.bank_code ?? 'MANDIRI',
          purpose: va?.purpose ?? 'MERCHANT_PAYMENT',
        },
        amount,
        description: va ? `Bayar VA ${va.label} (${va.va_number})` : `Bayar VA ${parsed.data.va_number}`,
        idempotencyKey: req.header('idempotency-key')!.trim(),
        correlationId,
        eventType: 'VA_PAID',
        adapterCheck: (extRef) => externalAclAdapter.payVa(extRef, parsed.data.va_number, amount, correlationId),
      });

      if (!out.ok) return { ok: false, ...out.error };
      if (va && out.data.transaction.status === 'SUCCESS') {
        va.status = 'PAID';
        if (va.purpose === 'ARUSMODAL_CICILAN') {
          const inst = db.arusmodal_installments.find((i) => i.va_number === va.va_number);
          if (inst) {
            inst.status = 'PAID';
            inst.paid_tx_id = out.data.transaction.id;
            inst.paid_at = new Date().toISOString();
          }
        }
      }
      return { ok: true, status: out.status, data: out.data };
    });
  });

  router.post('/ewallet/topup', requireAuth(), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const parsed = EwalletSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/validation-error',
        title: 'Invalid E-Wallet Payload',
        status: 400,
        detail: 'Pilih provider e-wallet, nomor HP valid, dan nominal positif.',
        instance: req.originalUrl,
        correlationId,
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    await runIdempotentMutation(req, res, 'POST /v1/ewallet/topup', parsed.data, 'Phase 1 / E-Wallet Top-Up', async () => {
      const out = await executeExternalRailDebit({
        actorUserId: req.auth!.user_id,
        railType: 'EWALLET_TOPUP',
        recipientWalletId: 'wlt-sys-settlement',
        externalDestination: {
          provider: parsed.data.provider,
          phone_masked: `${parsed.data.phone_number.slice(0, 4)}****${parsed.data.phone_number.slice(-3)}`,
        },
        amount: parsed.data.amount,
        description: parsed.data.description || `Top-Up ${parsed.data.provider} ke ${parsed.data.phone_number.slice(0, 4)}****`,
        idempotencyKey: req.header('idempotency-key')!.trim(),
        correlationId,
        eventType: 'EWALLET_TOPPED_UP',
        adapterCheck: (extRef) =>
          externalAclAdapter.topupEwallet(
            extRef,
            parsed.data.provider,
            parsed.data.phone_number,
            parsed.data.amount,
            correlationId,
          ),
      });

      if (!out.ok) return { ok: false, ...out.error };
      return { ok: true, status: out.status, data: out.data };
    });
  });

  return router;
}
