import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  getMockDb,
  hashSecret,
  mapTxStatusToDisplay,
  verifySecret,
  withDbTransactionLock,
} from '../../../database/flop-mock-db.js';
import {
  requireAuth,
  signJwt,
  toPublicUser,
  type AuthedRequest,
} from '../common/auth.js';
import { getCorrelationId, sendProblem, sendSuccess } from '../common/http-helpers.js';
import { piiLogger } from '../common/pii-logger.js';
import { externalAclAdapter } from '../services/adapters.js';

const LoginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

const RegisterSchema = z.object({
  username: z.string().min(3).max(32),
  display_name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['INDIVIDU', 'UMKM', 'MERCHANT_B2B']).default('INDIVIDU'),
  business_name: z.string().optional(),
});

const KycVerifySchema = z.object({
  full_name: z.string().min(2),
  nik_last4: z.string().length(4),
  document_type: z.enum(['KTP', 'KTP_NPWP']).default('KTP'),
  document_ref: z.string().min(3),
});

export function createCoreRouter(): Router {
  const router = Router();

  router.get('/health', (req, res) => {
    const db = getMockDb();
    const debitSum = db.ledger_entries
      .filter((l) => l.entry_type === 'DEBIT')
      .reduce((a, b) => a + b.amount, 0);
    const creditSum = db.ledger_entries
      .filter((l) => l.entry_type === 'CREDIT' || l.entry_type === 'REVERSAL_CREDIT')
      .reduce((a, b) => a + b.amount, 0);

    sendSuccess(
      req,
      res,
      200,
      {
        status: 'UP',
        storage_mode: 'SINGLE_HARDCODED_MOCK_DB',
        storage_file: 'database/flop-mock-db.ts',
        services: {
          kong_gateway_sim: 'UP',
          ledger_store: debitSum === creditSum ? 'UP_BALANCED' : 'DEGRADED',
          analytics_store: 'UP',
          redis_idempotency_sim: db.simulation_flags.redis_down ? 'SIMULATED_DOWN' : 'UP',
          kafka_outbox_sim: 'UP',
          circuit_breaker_bank: db.simulation_flags.circuit_breaker.state,
        },
        counts: {
          users: db.users.length,
          transactions: db.transactions.length,
          outbox_unpublished: db.outbox_events.filter((e) => !e.published_at).length,
          dlq_pending: db.dlq_messages.filter((d) => d.status === 'PENDING_REPLAY').length,
        },
      },
      { phase: 'Phase 0 / Health' },
    );
  });

  router.get('/docs', (req, res) => {
    sendSuccess(
      req,
      res,
      200,
      {
        openapi: '3.0.3',
        info: {
          title: 'FLOP Enterprise Payment & ArusModal API',
          version: '1.0.0',
          description: 'Kontrak API /api/v1 sesuai Enterprise Integration Roadmap Kelompok 04.',
        },
        endpoints: [
          'POST /api/v1/auth/login',
          'POST /api/v1/auth/register',
          'GET /api/v1/me',
          'POST /api/v1/kyc/verify',
          'GET /api/v1/wallets/me',
          'POST /api/v1/transfers',
          'GET /api/v1/transfers',
          'GET /api/v1/transfers/:id',
          'POST /api/v1/qris/generate',
          'POST /api/v1/qris/pay',
          'POST /api/v1/va/generate',
          'POST /api/v1/va/pay',
          'POST /api/v1/ewallet/topup',
          'GET /api/v1/arusmodal/eligibility',
          'POST /api/v1/consents',
          'GET /api/v1/consents/me',
          'POST /api/v1/consents/:id/revoke',
          'POST /api/v1/arusmodal/applications',
          'GET /api/v1/arusmodal/applications',
          'GET /api/v1/arusmodal/applications/:id',
          'POST /api/v1/arusmodal/installments/:id/pay',
          'GET /api/v1/partner/applications',
          'POST /api/v1/partner/applications/:id/slik-check',
          'POST /api/v1/partner/applications/:id/decision',
          'POST /api/v1/b2b/merchants/onboard',
          'GET /api/v1/b2b/merchants/me',
          'POST /api/v1/b2b/merchants/api-keys',
          'POST /api/v1/b2b/webhooks/test',
          'GET /api/v1/ops/reconciliation/reports',
          'POST /api/v1/ops/reconciliation/run',
          'GET /api/v1/ops/traces/:correlationId',
          'GET /api/v1/ops/dlq',
          'POST /api/v1/ops/dlq/:id/replay',
          'POST /api/v1/ops/inquiry/trigger',
        ],
      },
      { phase: 'Phase 0 / OpenAPI' },
    );
  });

  router.post('/auth/login', (req, res) => {
    const correlationId = getCorrelationId(req, res);
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/validation-error',
        title: 'Invalid Login Payload',
        status: 400,
        detail: 'Username dan password wajib diisi.',
        instance: req.originalUrl,
        correlationId,
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const db = getMockDb();
    const query = parsed.data.username.trim().toLowerCase();
    const user = db.users.find((u) => u.username.toLowerCase() === query || u.email.toLowerCase() === query);

    if (!user || !verifySecret(parsed.data.password, user.password_hash)) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/unauthorized',
        title: 'Authentication Failed',
        status: 401,
        detail: 'Username/email atau kata sandi tidak cocok.',
        instance: req.originalUrl,
        correlationId,
        code: 'INVALID_CREDENTIALS',
      });
      return;
    }

    const token = signJwt({
      user_id: user.id,
      user_code: user.user_code,
      username: user.username,
      role: user.role,
    });

    piiLogger.info(correlationId, 'AUTH_LOGIN_SUCCESS', {
      user_code: user.user_code,
      role: user.role,
      nik: user.nik_raw,
    });

    const wallet = db.wallets.find((w) => w.user_id === user.id);
    sendSuccess(
      req,
      res,
      200,
      {
        access_token: token,
        token_type: 'Bearer',
        user: toPublicUser(user),
        wallet_balance: wallet?.balance ?? 0,
      },
      { phase: 'Phase 0 / Auth', actorCode: user.user_code },
    );
  });

  router.post('/auth/register', async (req, res) => {
    const correlationId = getCorrelationId(req, res);
    const parsed = RegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/validation-error',
        title: 'Validation Failed',
        status: 400,
        detail: 'Data registrasi belum valid. Periksa username, email, dan password minimal 6 karakter.',
        instance: req.originalUrl,
        correlationId,
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const result = await withDbTransactionLock((db) => {
      const exists = db.users.some(
        (u) => u.username.toLowerCase() === parsed.data.username.toLowerCase() || u.email.toLowerCase() === parsed.data.email.toLowerCase(),
      );
      if (exists) {
        return { conflict: true as const };
      }

      const nextNum = db.users.length + 1;
      const userCode = `FLP${String(nextNum).padStart(3, '0')}`;
      const userId = `usr-${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date().toISOString();

      const newUser = {
        id: userId,
        user_code: userCode,
        username: parsed.data.username.toLowerCase(),
        display_name: parsed.data.display_name,
        business_name: parsed.data.business_name,
        email: parsed.data.email.toLowerCase(),
        phone_raw: '081200000000',
        nik_raw: '3201000000000000',
        role: parsed.data.role,
        kyc_status: 'UNVERIFIED' as const,
        password_hash: hashSecret(parsed.data.password),
        pin_hash: hashSecret('123456'),
        status: 'ACTIVE' as const,
        created_at: now,
      };
      db.users.push(newUser);
      db.wallets.push({
        id: `wlt-${userCode.toLowerCase()}`,
        user_id: userId,
        opening_balance: 0,
        balance: 0,
        currency: 'IDR',
        status: 'ACTIVE',
        is_system: false,
        updated_at: now,
      });

      const token = signJwt({
        user_id: newUser.id,
        user_code: newUser.user_code,
        username: newUser.username,
        role: newUser.role,
      });
      return { conflict: false as const, user: newUser, token };
    });

    if (result.conflict) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/conflict',
        title: 'User Already Exists',
        status: 409,
        detail: 'Username atau email sudah terdaftar.',
        instance: req.originalUrl,
        correlationId,
        code: 'USER_EXISTS',
      });
      return;
    }

    sendSuccess(
      req,
      res,
      201,
      {
        access_token: result.token,
        token_type: 'Bearer',
        user: toPublicUser(result.user),
        wallet_balance: 0,
      },
      { phase: 'Phase 0 / Register', actorCode: result.user.user_code },
    );
  });

  router.get('/me', requireAuth(), (req: AuthedRequest, res) => {
    const db = getMockDb();
    const user = db.users.find((u) => u.id === req.auth!.user_id)!;
    const wallet = db.wallets.find((w) => w.user_id === user.id);
    const activeConsent = db.consents.find((c) => c.user_id === user.id && c.status === 'GRANTED') ?? null;

    sendSuccess(
      req,
      res,
      200,
      {
        user: toPublicUser(user),
        wallet: wallet ? { id: wallet.id, balance: wallet.balance, currency: wallet.currency, status: wallet.status } : null,
        active_arusmodal_consent: activeConsent,
      },
      { phase: 'Phase 0 / Profile' },
    );
  });

  router.get('/users', requireAuth(), (req: AuthedRequest, res) => {
    const db = getMockDb();
    const list = db.users
      .filter((u) => u.role === 'INDIVIDU' || u.role === 'UMKM' || u.role === 'MERCHANT_B2B')
      .map((u) => ({
        user_code: u.user_code,
        username: u.username,
        display_name: u.display_name,
        business_name: u.business_name ?? null,
        role: u.role,
      }));
    sendSuccess(req, res, 200, { users: list }, { phase: 'Phase 0 / Users' });
  });

  router.post('/kyc/verify', requireAuth(), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const parsed = KycVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/validation-error',
        title: 'Invalid KYC Submission',
        status: 400,
        detail: 'Nama lengkap, 4 digit akhir NIK, dan referensi dokumen wajib diisi.',
        instance: req.originalUrl,
        correlationId,
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const aclResult = await externalAclAdapter.verifyKyc(
      parsed.data.full_name,
      parsed.data.nik_last4,
      correlationId,
    );

    const db = getMockDb();
    const user = db.users.find((u) => u.id === req.auth!.user_id)!;
    user.kyc_status = aclResult.kyc_status;

    sendSuccess(
      req,
      res,
      200,
      {
        user: toPublicUser(user),
        kyc_adapter_result: {
          status: aclResult.kyc_status,
          match_score: aclResult.match_score,
          vendor_reference: aclResult.vendor_ref,
          note: 'Diterjemahkan lewat Anti-Corruption Layer (ACL) Vendor KYC.',
        },
      },
      { phase: 'Phase 0 / KYC Adapter' },
    );
  });

  router.get('/wallets/me', requireAuth(), (req: AuthedRequest, res) => {
    const db = getMockDb();
    const wallet = db.wallets.find((w) => w.user_id === req.auth!.user_id);
    const recentTxs = db.transactions
      .filter((t) => t.sender_wallet_id === wallet?.id || t.recipient_wallet_id === wallet?.id)
      .slice(0, 5)
      .map((t) => ({
        id: t.id,
        transaction_code: t.transaction_code,
        rail_type: t.rail_type,
        amount: t.amount,
        status: t.status,
        display_status: mapTxStatusToDisplay(t.status),
        direction: t.sender_wallet_id === wallet?.id ? 'OUT' : 'IN',
        description: t.description,
        correlation_id: t.correlation_id,
        created_at: t.created_at,
      }));
    const notifications = db.notifications
      .filter((n) => n.user_id === req.auth!.user_id)
      .slice(0, 15);

    sendSuccess(
      req,
      res,
      200,
      {
        wallet: wallet
          ? { id: wallet.id, balance: wallet.balance, currency: wallet.currency, status: wallet.status, updated_at: wallet.updated_at }
          : null,
        recent_transactions: recentTxs,
        notifications,
      },
      { phase: 'Phase 1 / Wallet' },
    );
  });

  router.post('/notifications/read', requireAuth(), (req: AuthedRequest, res) => {
    const db = getMockDb();
    for (const n of db.notifications) {
      if (n.user_id === req.auth!.user_id) n.read = true;
    }
    sendSuccess(req, res, 200, { updated: true }, { phase: 'Phase 2 / Notifications' });
  });

  return router;
}

