import { beforeEach, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { getMockDb, resetMockDb } from '../../database/flop-mock-db.js';
import { resetRateLimits } from './common/auth.js';
import { maskAccountNumber, maskNik, maskPhone, sanitizeForLog } from './common/pii-logger.js';
import { createFlopApp } from './app.js';

async function startServer() {
  const app = createFlopApp();
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    baseUrl: `http://127.0.0.1:${port}/api/v1`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

async function login(baseUrl: string, username: string) {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password: 'password123' }),
  });
  const json = await res.json();
  return json.data.access_token as string;
}

describe('FLOP Backend Enterprise Integration & 4-Layer Idempotency', () => {
  beforeEach(() => {
    resetMockDb();
    resetRateLimits();
  });

  it('masks PII in logger utilities', () => {
    expect(maskNik('3201123456780001')).toBe('3201********0001');
    expect(maskPhone('081234567890')).toBe('0812****890');
    expect(maskAccountNumber('5420019283')).toBe('5420****83');
    const clean = sanitizeForLog({ nik: '3201123456780001', password: 'secret', amount: 50000 }) as Record<string, unknown>;
    expect(clean.nik).toBe('3201********0001');
    expect(clean.password).toBe('[REDACTED]');
    expect(clean.amount).toBe(50000);
  });

  it('enforces RFC 7807 on unauthorized, missing idempotency key, replay, and 409 mismatch (including Redis-down L2 fallback)', async () => {
    const srv = await startServer();
    try {
      const unauth = await fetch(`${srv.baseUrl}/wallets/me`);
      expect(unauth.status).toBe(401);
      expect(unauth.headers.get('content-type')).toContain('application/problem+json');
      const unauthBody = await unauth.json();
      expect(unauthBody.correlation_id).toBeTruthy();

      const token = await login(srv.baseUrl, 'andi');

      // 1. Transfer internal normal (201)
      const tx1 = await fetch(`${srv.baseUrl}/transfers`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
          'idempotency-key': 'k-internal-1',
        },
        body: JSON.stringify({ rail_type: 'INTERNAL', recipient_code: 'budi', amount: 25_000, description: 'Beli kopi' }),
      });
      expect(tx1.status).toBe(201);
      const j1 = await tx1.json();
      expect(j1.data.new_balance).toBe(75_000);

      // 2. Retry same key + same payload -> Replay L1 Redis (no double debit)
      const replay1 = await fetch(`${srv.baseUrl}/transfers`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
          'idempotency-key': 'k-internal-1',
        },
        body: JSON.stringify({ rail_type: 'INTERNAL', recipient_code: 'budi', amount: 25_000, description: 'Beli kopi' }),
      });
      expect(replay1.status).toBe(201);
      expect(replay1.headers.get('x-idempotency-replayed')).toBe('true');
      const jr1 = await replay1.json();
      expect(jr1.meta.replayed).toBe(true);
      expect(jr1.meta.idempotency_layer).toBe('L1_REDIS');

      // 3. Toggle Redis DOWN -> Retry same key falls back to L2 Mock DB without double debit
      await fetch(`${srv.baseUrl}/ops/simulation/toggle`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ redis_down: true }),
      });
      const replayFallback = await fetch(`${srv.baseUrl}/transfers`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
          'idempotency-key': 'k-internal-1',
        },
        body: JSON.stringify({ rail_type: 'INTERNAL', recipient_code: 'budi', amount: 25_000, description: 'Beli kopi' }),
      });
      expect(replayFallback.status).toBe(201);
      const jf = await replayFallback.json();
      expect(jf.meta.idempotency_layer).toBe('L2_MOCK_DB_FALLBACK');

      // 4. Same key + different payload -> 409 Conflict RFC 7807
      const mismatch = await fetch(`${srv.baseUrl}/transfers`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
          'idempotency-key': 'k-internal-1',
        },
        body: JSON.stringify({ rail_type: 'INTERNAL', recipient_code: 'budi', amount: 40_000, description: 'Ubah nominal' }),
      });
      expect(mismatch.status).toBe(409);
      const jm = await mismatch.json();
      expect(jm.code).toBe('IDEMPOTENCY_CONFLICT');

      // Balance must still be 75,000
      const walletRes = await fetch(`${srv.baseUrl}/wallets/me`, {
        headers: { authorization: `Bearer ${token}` },
      });
      const walletJson = await walletRes.json();
      expect(walletJson.data.wallet.balance).toBe(75_000);
    } finally {
      await srv.close();
    }
  });

  it('prevents double debit under 5 concurrent race requests and resolves BI-FAST PENDING_BANK via Inquiry Worker', async () => {
    const srv = await startServer();
    try {
      const token = await login(srv.baseUrl, 'andi'); // balance 100,000

      // 5 concurrent requests with DIFFERENT keys for 60,000 each -> only 1 can succeed, 4 must fail 422!
      const raceCalls = Array.from({ length: 5 }, (_, idx) =>
        fetch(`${srv.baseUrl}/transfers`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${token}`,
            'idempotency-key': `race-key-${idx}`,
          },
          body: JSON.stringify({ rail_type: 'INTERNAL', recipient_code: 'budi', amount: 60_000, description: 'Race test' }),
        }),
      );
      const responses = await Promise.all(raceCalls);
      const statuses = responses.map((r) => r.status).sort();
      expect(statuses).toEqual([201, 422, 422, 422, 422]);

      // Remaining balance is 40,000; run BI-FAST [TIMEOUT] -> 202 PENDING_BANK -> Inquiry Worker -> COMPLETED
      const timeoutTx = await fetch(`${srv.baseUrl}/transfers`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
          'idempotency-key': `bifast-timeout-${Date.now()}`,
        },
        body: JSON.stringify({
          rail_type: 'BI_FAST',
          bank_code: 'BCA',
          account_number: '5420019283',
          amount: 15_000,
          description: 'Transfer [TIMEOUT]',
        }),
      });
      expect(timeoutTx.status).toBe(202);
      const tj = await timeoutTx.json();
      expect(tj.data.transaction.display_status).toBe('PENDING_BANK');

      const inqRes = await fetch(`${srv.baseUrl}/ops/inquiry/trigger`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ transaction_code: tj.data.transaction.transaction_code }),
      });
      const ij = await inqRes.json();
      expect(ij.data.resolved[0].new_status).toBe('COMPLETED');
    } finally {
      await srv.close();
    }
  });

  it('enforces ArusModal eligibility, UU PDP consent guard & revocation, Mitra SLIK & disbursement, and DLQ replay', async () => {
    const srv = await startServer();
    try {
      const citraToken = await login(srv.baseUrl, 'citra');
      const citraElig = await (await fetch(`${srv.baseUrl}/arusmodal/eligibility`, { headers: { authorization: `Bearer ${citraToken}` } })).json();
      expect(citraElig.data.eligible).toBe(false);
      expect(citraElig.data.active_months).toBe(1);

      const budiToken = await login(srv.baseUrl, 'budi');
      const budiElig = await (await fetch(`${srv.baseUrl}/arusmodal/eligibility`, { headers: { authorization: `Bearer ${budiToken}` } })).json();
      expect(budiElig.data.eligible).toBe(true);
      expect(budiElig.data.active_months).toBe(4);

      // Apply without consent -> 403 CONSENT_REQUIRED
      const blocked = await fetch(`${srv.baseUrl}/arusmodal/applications`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${budiToken}`,
          'idempotency-key': 'arm-no-consent',
        },
        body: JSON.stringify({
          requested_amount: 5_000_000,
          tenor_months: 3,
          purpose: 'Tambah mesin espresso',
          monthly_revenue: 15_000_000,
          monthly_expense: 9_000_000,
        }),
      });
      expect(blocked.status).toBe(403);

      // Grant consent -> apply -> Mitra SLIK & Approve -> balance increases + installments created
      const consentRes = await fetch(`${srv.baseUrl}/consents`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${budiToken}` },
        body: JSON.stringify({ partner_name: 'PT BPR Sejahtera Mandiri (Berizin OJK)', agreed: true }),
      });
      expect(consentRes.status).toBe(201);
      const consentId = (await consentRes.json()).data.consent.id as string;

      const applyRes = await fetch(`${srv.baseUrl}/arusmodal/applications`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${budiToken}`,
          'idempotency-key': 'arm-apply-1',
        },
        body: JSON.stringify({
          requested_amount: 6_000_000,
          tenor_months: 3,
          purpose: 'Tambah mesin espresso',
          monthly_revenue: 15_000_000,
          monthly_expense: 9_000_000,
        }),
      });
      expect(applyRes.status).toBe(201);
      const appId = (await applyRes.json()).data.application.id as string;

      const mitraToken = await login(srv.baseUrl, 'mitra_bpr');
      const slikRes = await fetch(`${srv.baseUrl}/partner/applications/${appId}/slik-check`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${mitraToken}` },
      });
      expect(slikRes.status).toBe(200);

      const approveRes = await fetch(`${srv.baseUrl}/partner/applications/${appId}/decision`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${mitraToken}` },
        body: JSON.stringify({ decision: 'APPROVED', approved_amount: 6_000_000, tenor_months: 3 }),
      });
      expect(approveRes.status).toBe(200);
      const appApproved = await approveRes.json();
      expect(appApproved.data.installments).toHaveLength(3);

      // Revoke consent -> blocks new application
      const revokeRes = await fetch(`${srv.baseUrl}/consents/${consentId}/revoke`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${budiToken}` },
        body: JSON.stringify({ reason: 'Uji UU PDP' }),
      });
      expect(revokeRes.status).toBe(200);

      const blockedAfterRevoke = await fetch(`${srv.baseUrl}/arusmodal/applications`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${budiToken}`,
          'idempotency-key': 'arm-after-revoke',
        },
        body: JSON.stringify({
          requested_amount: 3_000_000,
          tenor_months: 3,
          purpose: 'Stok kopi',
          monthly_revenue: 15_000_000,
          monthly_expense: 9_000_000,
        }),
      });
      expect(blockedAfterRevoke.status).toBe(403);

      // Verify DLQ replay SOP & ledger balance
      const sreToken = await login(srv.baseUrl, 'sre_cs');
      const dlqList = await (await fetch(`${srv.baseUrl}/ops/dlq`, { headers: { authorization: `Bearer ${sreToken}` } })).json();
      const pendingDlq = dlqList.data.dlq_messages.find((d: { status: string }) => d.status === 'PENDING_REPLAY');
      expect(pendingDlq).toBeTruthy();

      const replayRes = await fetch(`${srv.baseUrl}/ops/dlq/${pendingDlq.id}/replay`, {
        method: 'POST',
        headers: { authorization: `Bearer ${sreToken}` },
      });
      expect(replayRes.status).toBe(200);

      const db = getMockDb();
      const debitSum = db.ledger_entries.filter((l) => l.entry_type === 'DEBIT').reduce((a, b) => a + b.amount, 0);
      const creditSum = db.ledger_entries
        .filter((l) => l.entry_type === 'CREDIT' || l.entry_type === 'REVERSAL_CREDIT')
        .reduce((a, b) => a + b.amount, 0);
      expect(debitSum).toBe(creditSum);
    } finally {
      await srv.close();
    }
  });
});

