import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  getMockDb,
  nextDbCode,
  withDbTransactionLock,
  type ScoreBreakdownItem,
} from '../../../database/flop-mock-db.js';
import { requireAuth, type AuthedRequest } from '../common/auth.js';
import { getCorrelationId, sendProblem, sendSuccess } from '../common/http-helpers.js';
import { externalAclAdapter } from '../services/adapters.js';
import { flushOutboxEvents } from '../services/workers.js';
import {
  acquireIdempotency,
  finalizeIdempotency,
  releaseIdempotencyLock,
} from '../services/idempotency.js';

const ConsentSchema = z.object({
  partner_name: z.string().min(3).default('PT BPR Sejahtera Mandiri (Berizin OJK)'),
  agreed: z.literal(true),
});

const RevokeSchema = z.object({
  reason: z.string().max(200).optional(),
});

const ApplySchema = z.object({
  requested_amount: z.number().int().min(1_000_000).max(100_000_000),
  tenor_months: z.union([z.literal(3), z.literal(6), z.literal(12)]),
  purpose: z.string().min(4).max(200),
  monthly_revenue: z.number().int().positive(),
  monthly_expense: z.number().int().nonnegative(),
});

const PartnerDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  approved_amount: z.number().int().positive().optional(),
  tenor_months: z.union([z.literal(3), z.literal(6), z.literal(12)]).optional(),
  notes: z.string().max(250).optional(),
});

function computeTransparentScore(
  userId: string,
  monthlyRevenue: number,
  monthlyExpense: number,
) {
  const db = getMockDb();
  const metrics = db.umkm_monthly_metrics.filter((m) => m.user_id === userId);
  const activeMonths = metrics.length;

  const avgVol =
    activeMonths > 0
      ? Math.round(metrics.reduce((s, m) => s + m.qris_volume + m.va_volume + m.transfer_volume, 0) / activeMonths)
      : 0;
  const avgFreq =
    activeMonths > 0 ? Math.round(metrics.reduce((s, m) => s + m.tx_frequency, 0) / activeMonths) : 0;
  const avgStability =
    activeMonths > 0
      ? Number((metrics.reduce((s, m) => s + m.stability_index, 0) / activeMonths).toFixed(2))
      : 0;
  const avgSeasonality =
    activeMonths > 0
      ? Number((metrics.reduce((s, m) => s + m.seasonality_factor, 0) / activeMonths).toFixed(2))
      : 0;

  const netProfit = Math.max(0, monthlyRevenue - monthlyExpense);
  const marginRatio = monthlyRevenue > 0 ? netProfit / monthlyRevenue : 0;

  const volScore = Math.min(25, Math.round((avgVol / 15_000_000) * 25));
  const freqScore = Math.min(20, Math.round((avgFreq / 150) * 20));
  const stabilityScore = Math.min(20, Math.round(avgStability * 20));
  const seasonScore = Math.min(15, Math.round(Math.min(1, avgSeasonality) * 15));
  const financeScore = Math.min(20, Math.round(Math.min(0.4, marginRatio) / 0.4 * 20));

  const totalScore = volScore + freqScore + stabilityScore + seasonScore + financeScore;

  const breakdown: ScoreBreakdownItem[] = [
    {
      factor: 'Volume Transaksi Agregat',
      weight_percent: 25,
      score: volScore,
      max_score: 25,
      explanation: `Rata-rata volume QRIS + VA + Transfer Rp${avgVol.toLocaleString('id-ID')}/bulan.`,
    },
    {
      factor: 'Frekuensi Transaksi',
      weight_percent: 20,
      score: freqScore,
      max_score: 20,
      explanation: `Rata-rata ${avgFreq} transaksi tercatat per bulan di FLOP.`,
    },
    {
      factor: 'Indeks Stabilitas Usaha',
      weight_percent: 20,
      score: stabilityScore,
      max_score: 20,
      explanation: `Konsistensi arus masuk bulanan (${Math.round(avgStability * 100)}%).`,
    },
    {
      factor: 'Pola Musim Usaha',
      weight_percent: 15,
      score: seasonScore,
      max_score: 15,
      explanation: `Faktor musim usaha (${avgSeasonality}x baseline).`,
    },
    {
      factor: 'Laporan Keuangan Sederhana',
      weight_percent: 20,
      score: financeScore,
      max_score: 20,
      explanation: `Estimasi laba bersih Rp${netProfit.toLocaleString('id-ID')}/bulan (margin ${Math.round(marginRatio * 100)}%).`,
    },
  ];

  return {
    totalScore,
    breakdown,
    aggregateSnapshot: {
      active_months: activeMonths,
      avg_monthly_volume: avgVol,
      avg_monthly_frequency: avgFreq,
      stability_index: avgStability,
      seasonality_factor: avgSeasonality,
    },
    netProfit,
  };
}

export function createArusModalRouter(): Router {
  const router = Router();

  router.get('/arusmodal/eligibility', requireAuth(), (req: AuthedRequest, res) => {
    const db = getMockDb();
    const user = db.users.find((u) => u.id === req.auth!.user_id)!;
    const metrics = db.umkm_monthly_metrics.filter((m) => m.user_id === user.id);
    const activeMonths = metrics.length;
    const requiredMonths = 3;
    const eligible = user.role === 'UMKM' && activeMonths >= requiredMonths;
    const activeConsent = db.consents.find((c) => c.user_id === user.id && c.status === 'GRANTED') ?? null;

    const avgVolume =
      activeMonths > 0
        ? Math.round(metrics.reduce((s, m) => s + m.qris_volume + m.va_volume + m.transfer_volume, 0) / activeMonths)
        : 0;
    const avgFreq =
      activeMonths > 0 ? Math.round(metrics.reduce((s, m) => s + m.tx_frequency, 0) / activeMonths) : 0;

    sendSuccess(
      req,
      res,
      200,
      {
        eligible,
        active_months: activeMonths,
        required_months: requiredMonths,
        has_active_consent: Boolean(activeConsent),
        active_consent: activeConsent,
        role_boundary_notice:
          'FLOP bukan bank dan bukan pemberi pinjaman. Pengecekan SLIK OJK, keputusan kredit, dan penyaluran dana dilakukan oleh Mitra BPR/Pindar berizin OJK.',
        metrics,
        summary: {
          avg_monthly_volume: avgVolume,
          avg_monthly_frequency: avgFreq,
          missing_reason: eligible
            ? null
            : user.role !== 'UMKM'
              ? 'Produk ArusModal ditujukan untuk akun ber-role UMKM.'
              : `Riwayat aktif baru ${activeMonths} bulan. Minimal ${requiredMonths} bulan transaksi aktif QRIS/VA/Transfer diperlukan (asumsi draf roadmap).`,
        },
      },
      { phase: 'Phase 3 / ArusModal Eligibility' },
    );
  });

  router.get('/consents/me', requireAuth(), (req: AuthedRequest, res) => {
    const db = getMockDb();
    const list = db.consents.filter((c) => c.user_id === req.auth!.user_id);
    sendSuccess(req, res, 200, { consents: list }, { phase: 'Phase 3 / UU PDP Consent' });
  });

  router.post('/consents', requireAuth(), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const parsed = ConsentSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/validation-error',
        title: 'Consent Explicitly Required',
        status: 400,
        detail: 'Persetujuan eksplisit (agreed: true) wajib dicentang sesuai UU PDP No. 27 Tahun 2022.',
        instance: req.originalUrl,
        correlationId,
        code: 'CONSENT_VALIDATION_ERROR',
      });
      return;
    }

    const db = getMockDb();
    // Revoke older granted consents cleanly or reuse active
    const existing = db.consents.find((c) => c.user_id === req.auth!.user_id && c.status === 'GRANTED');
    if (existing) {
      sendSuccess(req, res, 200, { consent: existing }, { phase: 'Phase 3 / UU PDP Consent' });
      return;
    }

    const consent = {
      id: `cns-${crypto.randomUUID().slice(0, 8)}`,
      user_id: req.auth!.user_id,
      purpose: 'ARUSMODAL_SCORING_AND_PARTNER_SHARING' as const,
      partner_name: parsed.data.partner_name,
      data_scope: [
        'Agregat volume transaksi bulanan (QRIS, VA, Transfer)',
        'Frekuensi & indeks stabilitas transaksi usaha (>= 3 bulan)',
        'Laporan keuangan ringkas yang diisi pengguna',
      ],
      excluded_scope: ['Mutasi rekening mentah per transaksi', 'Daftar kontak/PII pihak ketiga'],
      retention_policy: 'Disimpan selama masa pengajuan/cicilan berjalan + kewajiban retensi audit keuangan; tidak dipakai untuk tujuan di luar pembiayaan UMKM.',
      status: 'GRANTED' as const,
      granted_at: new Date().toISOString(),
      revoked_at: null,
      correlation_id: correlationId,
    };
    db.consents.unshift(consent);

    db.outbox_events.push({
      id: `obx-${crypto.randomUUID().slice(0, 8)}`,
      event_id: crypto.randomUUID(),
      aggregate_id: consent.id,
      topic: 'flop.arusmodal.events.v1',
      event_type: 'CONSENT_GRANTED',
      schema_version: '1.0',
      payload: {
        sender_user_id: req.auth!.user_id,
        consent_id: consent.id,
        partner_name: consent.partner_name,
        description: 'Consent eksplisit UU PDP untuk ArusModal dicatat',
      },
      correlation_id: correlationId,
      created_at: new Date().toISOString(),
      published_at: null,
    });

    await flushOutboxEvents();
    sendSuccess(req, res, 201, { consent }, { phase: 'Phase 3 / UU PDP Consent' });
  });

  router.post('/consents/:id/revoke', requireAuth(), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const parsed = RevokeSchema.safeParse(req.body ?? {});
    const db = getMockDb();
    const consent = db.consents.find((c) => c.id === req.params.id && c.user_id === req.auth!.user_id);

    if (!consent) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/not-found',
        title: 'Consent Not Found',
        status: 404,
        detail: 'Data consent tidak ditemukan.',
        instance: req.originalUrl,
        correlationId,
        code: 'CONSENT_NOT_FOUND',
      });
      return;
    }

    consent.status = 'REVOKED';
    consent.revoked_at = new Date().toISOString();
    consent.revocation_reason = parsed.success ? parsed.data.reason || 'Dicabut langsung oleh pengguna di Profil/Consent Center' : 'Dicabut pengguna';
    consent.partner_deletion_requested = true;

    await externalAclAdapter.notifyPartnerConsentRevoked(consent.id, correlationId);

    db.outbox_events.push({
      id: `obx-${crypto.randomUUID().slice(0, 8)}`,
      event_id: crypto.randomUUID(),
      aggregate_id: consent.id,
      topic: 'flop.arusmodal.events.v1',
      event_type: 'CONSENT_REVOKED',
      schema_version: '1.0',
      payload: {
        sender_user_id: req.auth!.user_id,
        consent_id: consent.id,
        description: 'Consent ArusModal dicabut (REVOKED); pengajuan baru diblokir',
      },
      correlation_id: correlationId,
      created_at: new Date().toISOString(),
      published_at: null,
    });

    await flushOutboxEvents();
    sendSuccess(req, res, 200, { consent }, { phase: 'Phase 3 / UU PDP Revocation' });
  });

  router.post('/arusmodal/applications', requireAuth({ roles: ['UMKM'] }), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const idempotencyKey = req.header('idempotency-key')?.trim();

    if (!idempotencyKey) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/idempotency-key-missing',
        title: 'Missing Idempotency-Key Header',
        status: 400,
        detail: 'Header Idempotency-Key wajib dikirim saat mengajukan ArusModal.',
        instance: req.originalUrl,
        correlationId,
        code: 'IDEMPOTENCY_KEY_REQUIRED',
      });
      return;
    }

    const parsed = ApplySchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/validation-error',
        title: 'Invalid ArusModal Application',
        status: 400,
        detail: 'Periksa nominal pengajuan (Rp1jt-Rp100jt), tenor (3/6/12 bulan), tujuan, dan laporan keuangan sederhana.',
        instance: req.originalUrl,
        correlationId,
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const db = getMockDb();
    const activeConsent = db.consents.find((c) => c.user_id === req.auth!.user_id && c.status === 'GRANTED');
    if (!activeConsent) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/consent-required',
        title: 'Explicit UU PDP Consent Required',
        status: 403,
        detail: 'Pengajuan ArusModal ditolak. Berikan consent eksplisit UU PDP terlebih dahulu (atau perbarui setelah pencabutan consent).',
        instance: req.originalUrl,
        correlationId,
        code: 'CONSENT_REQUIRED',
      });
      return;
    }

    const metrics = db.umkm_monthly_metrics.filter((m) => m.user_id === req.auth!.user_id);
    if (metrics.length < 3) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/not-eligible',
        title: 'Minimum 3-Month Activity Required',
        status: 422,
        detail: `Riwayat transaksi usaha Anda baru ${metrics.length} bulan (minimal 3 bulan).`,
        instance: req.originalUrl,
        correlationId,
        code: 'ARUSMODAL_NOT_ELIGIBLE',
      });
      return;
    }

    const check = await acquireIdempotency(req.auth!.user_id, 'POST /v1/arusmodal/applications', idempotencyKey, parsed.data, correlationId);
    if (check.action === 'CONFLICT_MISMATCH') {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/idempotency-conflict',
        title: 'Idempotency Conflict',
        status: 409,
        detail: 'Idempotency-Key tidak boleh dipakai untuk payload pengajuan berbeda.',
        instance: req.originalUrl,
        correlationId,
        code: 'IDEMPOTENCY_CONFLICT',
      });
      return;
    }
    if (check.action === 'REPLAY') {
      sendSuccess(req, res, check.cachedStatus ?? 201, check.cachedBody, {
        phase: 'Phase 3 / ArusModal Apply (Replay)',
        replayed: true,
        idempotencyLayer: check.layer,
      });
      return;
    }

    try {
      const scoring = computeTransparentScore(req.auth!.user_id, parsed.data.monthly_revenue, parsed.data.monthly_expense);
      const now = new Date().toISOString();
      const app = {
        id: `arm-${crypto.randomUUID().slice(0, 8)}`,
        application_code: nextDbCode('ARM-2026', 'app'),
        user_id: req.auth!.user_id,
        consent_id: activeConsent.id,
        requested_amount: parsed.data.requested_amount,
        approved_amount: null,
        tenor_months: parsed.data.tenor_months,
        purpose: parsed.data.purpose,
        financial_summary: {
          monthly_revenue: parsed.data.monthly_revenue,
          monthly_expense: parsed.data.monthly_expense,
          net_profit: scoring.netProfit,
        },
        aggregate_snapshot: scoring.aggregateSnapshot,
        initial_score: scoring.totalScore,
        score_breakdown: scoring.breakdown,
        slik_status: 'PENDING' as const,
        slik_checked_at: null,
        partner_decision: 'PENDING' as const,
        partner_notes: null,
        disbursement_tx_id: null,
        status: 'PARTNER_REVIEW' as const,
        correlation_id: correlationId,
        created_at: now,
        updated_at: now,
      };
      db.arusmodal_applications.unshift(app);

      db.outbox_events.push({
        id: `obx-${crypto.randomUUID().slice(0, 8)}`,
        event_id: crypto.randomUUID(),
        aggregate_id: app.application_code,
        topic: 'flop.arusmodal.events.v1',
        event_type: 'APPLICATION_SUBMITTED',
        schema_version: '1.0',
        payload: {
          sender_user_id: req.auth!.user_id,
          application_code: app.application_code,
          initial_score: app.initial_score,
          requested_amount: app.requested_amount,
          description: `Pengajuan ArusModal ${app.application_code} diteruskan ke Mitra BPR OJK (hanya data agregat ber-consent)`,
        },
        correlation_id: correlationId,
        created_at: now,
        published_at: null,
      });

      await flushOutboxEvents();
      const payloadOut = { application: app };
      await finalizeIdempotency(req.auth!.user_id, 'POST /v1/arusmodal/applications', idempotencyKey, check.payloadHash, 201, payloadOut);
      sendSuccess(req, res, 201, payloadOut, { phase: 'Phase 3 / ArusModal Apply', idempotencyLayer: check.layer });
    } catch (err) {
      await releaseIdempotencyLock(req.auth!.user_id, 'POST /v1/arusmodal/applications', idempotencyKey);
      throw err;
    }
  });

  router.get('/arusmodal/applications', requireAuth(), (req: AuthedRequest, res) => {
    const db = getMockDb();
    const apps = db.arusmodal_applications
      .filter((a) => req.auth!.role === 'MITRA_OJK' || req.auth!.role === 'OPS_CS' || a.user_id === req.auth!.user_id)
      .map((a) => ({
        ...a,
        display_partner_status:
          a.partner_decision === 'APPROVED'
            ? 'DISETUJUI_MITRA'
            : a.partner_decision === 'REJECTED'
              ? 'DITOLAK_MITRA'
              : 'MENUNGGU_MITRA',
        installments: db.arusmodal_installments.filter((i) => i.application_id === a.id),
      }));
    sendSuccess(req, res, 200, { applications: apps }, { phase: 'Phase 3 / ArusModal List' });
  });

  router.get('/arusmodal/applications/:id', requireAuth(), (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const db = getMockDb();
    const app = db.arusmodal_applications.find((a) => a.id === req.params.id || a.application_code === req.params.id);
    if (!app) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/not-found',
        title: 'Application Not Found',
        status: 404,
        detail: 'Pengajuan ArusModal tidak ditemukan.',
        instance: req.originalUrl,
        correlationId,
        code: 'APPLICATION_NOT_FOUND',
      });
      return;
    }
    const installments = db.arusmodal_installments.filter((i) => i.application_id === app.id);
    sendSuccess(
      req,
      res,
      200,
      {
        application: {
          ...app,
          display_partner_status:
            app.partner_decision === 'APPROVED'
              ? 'DISETUJUI_MITRA'
              : app.partner_decision === 'REJECTED'
                ? 'DITOLAK_MITRA'
                : 'MENUNGGU_MITRA',
        },
        installments,
      },
      { phase: 'Phase 3 / ArusModal Status' },
    );
  });

  router.post('/arusmodal/installments/:id/pay', requireAuth({ roles: ['UMKM'] }), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const db = getMockDb();
    const inst = db.arusmodal_installments.find((i) => i.id === req.params.id && i.user_id === req.auth!.user_id);
    if (!inst) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/not-found',
        title: 'Installment Not Found',
        status: 404,
        detail: 'Jadwal cicilan tidak ditemukan.',
        instance: req.originalUrl,
        correlationId,
        code: 'INSTALLMENT_NOT_FOUND',
      });
      return;
    }
    if (inst.status === 'PAID') {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/already-paid',
        title: 'Installment Already Paid',
        status: 422,
        detail: `Cicilan ke-${inst.installment_no} sudah lunas.`,
        instance: req.originalUrl,
        correlationId,
        code: 'INSTALLMENT_ALREADY_PAID',
      });
      return;
    }

    const payRes = await withDbTransactionLock((state) => {
      const umkmWallet = state.wallets.find((w) => w.user_id === req.auth!.user_id);
      const mitraWallet = state.wallets.find((w) => w.user_id === 'usr-mtr001');
      if (!umkmWallet || !mitraWallet || umkmWallet.balance < inst.amount) {
        return { ok: false as const };
      }

      const now = new Date().toISOString();
      const txId = `tx-${crypto.randomUUID().slice(0, 8)}`;
      const txCode = nextDbCode('TRX-20261203', 'tx');
      umkmWallet.balance -= inst.amount;
      umkmWallet.updated_at = now;
      mitraWallet.balance += inst.amount;
      mitraWallet.updated_at = now;

      state.transactions.unshift({
        id: txId,
        transaction_code: txCode,
        rail_type: 'ARUSMODAL_REPAYMENT',
        sender_wallet_id: umkmWallet.id,
        recipient_wallet_id: mitraWallet.id,
        external_destination: { va_number: inst.va_number, installment_no: inst.installment_no },
        external_ref_id: `REPAY-${txCode}`,
        amount: inst.amount,
        fee: 0,
        currency: 'IDR',
        status: 'SUCCESS',
        description: `Pembayaran Cicilan ArusModal ke-${inst.installment_no} via VA ${inst.va_number}`,
        idempotency_key: req.header('idempotency-key') || `repay-${inst.id}`,
        correlation_id: correlationId,
        created_at: now,
        updated_at: now,
      });
      state.ledger_entries.push(
        { id: `ldg-${crypto.randomUUID().slice(0, 8)}`, transaction_id: txId, wallet_id: umkmWallet.id, entry_type: 'DEBIT', amount: inst.amount, created_at: now },
        { id: `ldg-${crypto.randomUUID().slice(0, 8)}`, transaction_id: txId, wallet_id: mitraWallet.id, entry_type: 'CREDIT', amount: inst.amount, created_at: now },
      );

      inst.status = 'PAID';
      inst.paid_tx_id = txId;
      inst.paid_at = now;
      const va = state.virtual_accounts.find((v) => v.va_number === inst.va_number);
      if (va) va.status = 'PAID';

      return { ok: true as const, txCode, balance: umkmWallet.balance };
    });

    if (!payRes.ok) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/insufficient-balance',
        title: 'Saldo Tidak Mencukupi',
        status: 422,
        detail: 'Saldo wallet Anda belum cukup untuk membayar cicilan ini.',
        instance: req.originalUrl,
        correlationId,
        code: 'INSUFFICIENT_BALANCE',
      });
      return;
    }

    sendSuccess(
      req,
      res,
      201,
      { installment: inst, transaction_code: payRes.txCode, new_balance: payRes.balance },
      { phase: 'Phase 3 / ArusModal Repayment' },
    );
  });

  // --- MITRA BPR / PINDAR OJK ENDPOINTS ---
  router.get('/partner/applications', requireAuth({ roles: ['MITRA_OJK'] }), (req: AuthedRequest, res) => {
    const db = getMockDb();
    // Only return applications whose consent is currently GRANTED (never expose raw mutations)
    const eligibleApps = db.arusmodal_applications
      .map((app) => {
        const consent = db.consents.find((c) => c.id === app.consent_id);
        const applicant = db.users.find((u) => u.id === app.user_id);
        return {
          ...app,
          consent_status: consent?.status ?? 'REVOKED',
          applicant_name: applicant?.business_name || applicant?.display_name || 'UMKM',
          applicant_code: applicant?.user_code ?? 'UMKM',
        };
      })
      .filter((item) => item.consent_status === 'GRANTED' || item.status === 'DISBURSED');

    sendSuccess(
      req,
      res,
      200,
      {
        applications: eligibleApps,
        partner_governance_note:
          'Mitra hanya menerima agregat usaha ber-consent (bukan mutasi mentah). Keputusan kredit & SLIK OJK sepenuhnya wewenang Mitra berizin OJK.',
      },
      { phase: 'Phase 3 / Partner OJK' },
    );
  });

  router.post('/partner/applications/:id/slik-check', requireAuth({ roles: ['MITRA_OJK'] }), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const db = getMockDb();
    const app = db.arusmodal_applications.find((a) => a.id === req.params.id || a.application_code === req.params.id);
    if (!app) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/not-found',
        title: 'Application Not Found',
        status: 404,
        detail: 'Pengajuan tidak ditemukan.',
        instance: req.originalUrl,
        correlationId,
        code: 'APPLICATION_NOT_FOUND',
      });
      return;
    }

    const consent = db.consents.find((c) => c.id === app.consent_id);
    if (!consent || consent.status !== 'GRANTED') {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/consent-revoked',
        title: 'Consent Revoked by UMKM',
        status: 403,
        detail: 'Consent UU PDP sudah dicabut oleh UMKM. Cek SLIK dan pemrosesan baru dihentikan.',
        instance: req.originalUrl,
        correlationId,
        code: 'CONSENT_REVOKED',
      });
      return;
    }

    const applicant = db.users.find((u) => u.id === app.user_id)!;
    const slik = await externalAclAdapter.partnerSlikCheck(applicant.user_code, app.requested_amount, correlationId);
    app.slik_status = slik.slik_status;
    app.slik_checked_at = new Date().toISOString();
    app.updated_at = app.slik_checked_at;

    sendSuccess(req, res, 200, { application: app, slik }, { phase: 'Phase 3 / Partner SLIK OJK' });
  });

  router.post('/partner/applications/:id/decision', requireAuth({ roles: ['MITRA_OJK'] }), async (req: AuthedRequest, res) => {
    const correlationId = getCorrelationId(req, res);
    const parsed = PartnerDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/validation-error',
        title: 'Invalid Partner Decision',
        status: 400,
        detail: 'Keputusan harus APPROVED atau REJECTED.',
        instance: req.originalUrl,
        correlationId,
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const db = getMockDb();
    const app = db.arusmodal_applications.find((a) => a.id === req.params.id || a.application_code === req.params.id);
    if (!app) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/not-found',
        title: 'Application Not Found',
        status: 404,
        detail: 'Pengajuan tidak ditemukan.',
        instance: req.originalUrl,
        correlationId,
        code: 'APPLICATION_NOT_FOUND',
      });
      return;
    }

    if (app.status === 'DISBURSED' || app.partner_decision === 'APPROVED') {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/already-decided',
        title: 'Application Already Approved & Disbursed',
        status: 409,
        detail: 'Pengajuan ini sudah disetujui dan dicairkan sebelumnya.',
        instance: req.originalUrl,
        correlationId,
        code: 'ALREADY_DISBURSED',
      });
      return;
    }

    const consent = db.consents.find((c) => c.id === app.consent_id);
    if (!consent || consent.status !== 'GRANTED') {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/consent-revoked',
        title: 'Consent Revoked',
        status: 403,
        detail: 'Tidak dapat menyetujui pengajuan karena consent UU PDP telah dicabut.',
        instance: req.originalUrl,
        correlationId,
        code: 'CONSENT_REVOKED',
      });
      return;
    }

    if (parsed.data.decision === 'REJECTED') {
      app.partner_decision = 'REJECTED';
      app.status = 'REJECTED';
      app.partner_notes = parsed.data.notes || 'Ditolak berdasarkan evaluasi risiko kredit Mitra BPR OJK.';
      app.updated_at = new Date().toISOString();
      sendSuccess(req, res, 200, { application: app, installments: [] }, { phase: 'Phase 3 / Partner Decision' });
      return;
    }

    const approvedAmount = parsed.data.approved_amount ?? app.requested_amount;
    const tenor = parsed.data.tenor_months ?? app.tenor_months;

    const result = await withDbTransactionLock((state) => {
      const mitraWallet = state.wallets.find((w) => w.user_id === 'usr-mtr001')!;
      const umkmWallet = state.wallets.find((w) => w.user_id === app.user_id)!;
      if (mitraWallet.balance < approvedAmount) {
        return { ok: false as const };
      }

      const now = new Date().toISOString();
      const txId = `tx-${crypto.randomUUID().slice(0, 8)}`;
      const txCode = nextDbCode('TRX-20261203', 'tx');

      mitraWallet.balance -= approvedAmount;
      mitraWallet.updated_at = now;
      umkmWallet.balance += approvedAmount;
      umkmWallet.updated_at = now;

      state.transactions.unshift({
        id: txId,
        transaction_code: txCode,
        rail_type: 'ARUSMODAL_DISBURSEMENT',
        sender_wallet_id: mitraWallet.id,
        recipient_wallet_id: umkmWallet.id,
        external_destination: { partner: 'PT BPR Sejahtera Mandiri (Berizin OJK)', application_code: app.application_code },
        external_ref_id: `DISB-${app.application_code}`,
        amount: approvedAmount,
        fee: 0,
        currency: 'IDR',
        status: 'SUCCESS',
        description: `Pencairan ArusModal ${app.application_code} dari Mitra BPR OJK ke Wallet UMKM`,
        idempotency_key: `disb-${app.id}`,
        correlation_id: correlationId,
        created_at: now,
        updated_at: now,
      });

      state.ledger_entries.push(
        { id: `ldg-${crypto.randomUUID().slice(0, 8)}`, transaction_id: txId, wallet_id: mitraWallet.id, entry_type: 'DEBIT', amount: approvedAmount, created_at: now },
        { id: `ldg-${crypto.randomUUID().slice(0, 8)}`, transaction_id: txId, wallet_id: umkmWallet.id, entry_type: 'CREDIT', amount: approvedAmount, created_at: now },
      );

      app.approved_amount = approvedAmount;
      app.tenor_months = tenor;
      app.partner_decision = 'APPROVED';
      app.partner_notes = parsed.data.notes || 'Disetujui oleh Komite Kredit Mitra BPR berizin OJK setelah cek SLIK.';
      app.disbursement_tx_id = txCode;
      app.status = 'DISBURSED';
      app.updated_at = now;

      // Create monthly installments + Virtual Account Cicilan per installment
      const perMonth = Math.ceil(approvedAmount / tenor);
      const installments = [];
      for (let i = 1; i <= tenor; i++) {
        const dueDate = new Date(Date.now() + i * 30 * 86_400_000).toISOString().slice(0, 10);
        const vaNum = `8899${app.application_code.slice(-4)}${String(i).padStart(2, '0')}`;
        const inst = {
          id: `inst-${crypto.randomUUID().slice(0, 8)}`,
          application_id: app.id,
          user_id: app.user_id,
          installment_no: i,
          due_date: dueDate,
          amount: i === tenor ? approvedAmount - perMonth * (tenor - 1) : perMonth,
          va_number: vaNum,
          status: 'UNPAID' as const,
          reminder_h3_sent: false,
          reminder_h1_sent: false,
          reminder_h0_sent: false,
          paid_tx_id: null,
          paid_at: null,
        };
        state.arusmodal_installments.push(inst);
        installments.push(inst);
        state.virtual_accounts.unshift({
          id: `va-${crypto.randomUUID().slice(0, 8)}`,
          va_number: vaNum,
          bank_code: 'MANDIRI',
          user_id: app.user_id,
          purpose: 'ARUSMODAL_CICILAN',
          label: `Cicilan #${i} ${app.application_code}`,
          expected_amount: inst.amount,
          status: 'ACTIVE',
          reference_id: app.application_code,
          expires_at: `${dueDate}T23:59:59.000Z`,
          created_at: now,
        });
      }

      state.outbox_events.push({
        id: `obx-${crypto.randomUUID().slice(0, 8)}`,
        event_id: crypto.randomUUID(),
        aggregate_id: app.application_code,
        topic: 'flop.arusmodal.events.v1',
        event_type: 'LOAN_DISBURSED',
        schema_version: '1.0',
        payload: {
          sender_user_id: mitraWallet.user_id,
          recipient_user_id: app.user_id,
          transaction_code: txCode,
          application_code: app.application_code,
          amount: approvedAmount,
          description: `Pencairan modal dari Mitra OJK untuk ${app.application_code}`,
        },
        correlation_id: correlationId,
        created_at: now,
        published_at: null,
      });

      return { ok: true as const, installments };
    });

    if (!result.ok) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/partner-limit',
        title: 'Partner Settlement Pool Insufficient',
        status: 422,
        detail: 'Saldo likuiditas simulasi mitra tidak cukup.',
        instance: req.originalUrl,
        correlationId,
        code: 'PARTNER_LIQUIDITY_INSUFFICIENT',
      });
      return;
    }

    await flushOutboxEvents();
    sendSuccess(
      req,
      res,
      200,
      { application: app, installments: result.installments },
      { phase: 'Phase 3 / Partner Disbursement' },
    );
  });

  return router;
}

