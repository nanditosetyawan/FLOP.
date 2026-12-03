import assert from 'node:assert/strict';

const API_BASE = process.env.FLOP_API_URL || 'http://127.0.0.1:3000/api/v1';

async function api(path, opts = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: opts.method || 'GET',
    headers: {
      ...(opts.body ? { 'content-type': 'application/json' } : {}),
      ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
      ...(opts.apiKey ? { 'x-api-key': opts.apiKey } : {}),
      ...(opts.idemp ? { 'idempotency-key': opts.idemp } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, headers: res.headers, json };
}

async function login(username) {
  const res = await api('/auth/login', {
    method: 'POST',
    body: { username, password: 'password123' },
  });
  assert.equal(res.status, 200, `Login ${username} failed`);
  return res.json.data.access_token;
}

async function runChaosSuite() {
  console.log(`Running 4-Layer Idempotency & Chaos Suite against ${API_BASE}`);

  const reset = await api('/ops/reset-demo', { method: 'POST' });
  assert.equal(reset.status, 200);

  const andiToken = await login('andi');
  const budiToken = await login('budi');
  const citraToken = await login('citra');
  const mitraToken = await login('mitra_bpr');
  const sreToken = await login('sre_cs');
  const financeToken = await login('finance_ops');

  // 1. Duplicate Retry (Lapis 1 Redis Replay)
  const k1 = `chaos-dup-${Date.now()}`;
  const p1 = { rail_type: 'INTERNAL', recipient_code: 'budi', amount: 20_000, description: 'Chaos retry test' };
  const r1 = await api('/transfers', { method: 'POST', token: andiToken, idemp: k1, body: p1 });
  assert.equal(r1.status, 201);
  assert.equal(r1.json.data.new_balance, 80_000);

  const r1Replay = await api('/transfers', { method: 'POST', token: andiToken, idemp: k1, body: p1 });
  assert.equal(r1Replay.status, 201);
  assert.equal(r1Replay.json.meta.replayed, true);
  assert.equal(r1Replay.json.meta.idempotency_layer, 'L1_REDIS');

  // 2. Payload Mismatch (409 Conflict RFC 7807)
  const rMismatch = await api('/transfers', {
    method: 'POST',
    token: andiToken,
    idemp: k1,
    body: { ...p1, amount: 30_000 },
  });
  assert.equal(rMismatch.status, 409);
  assert.equal(rMismatch.json.code, 'IDEMPOTENCY_CONFLICT');

  // 3. Redis-down Fallback to Lapis 2 Mock DB
  await api('/ops/simulation/toggle', { method: 'POST', token: andiToken, body: { redis_down: true } });
  const rFallback = await api('/transfers', { method: 'POST', token: andiToken, idemp: k1, body: p1 });
  assert.equal(rFallback.status, 201);
  assert.equal(rFallback.json.meta.idempotency_layer, 'L2_MOCK_DB_FALLBACK');
  await api('/ops/simulation/toggle', { method: 'POST', token: andiToken, body: { redis_down: false } });

  // 4. Race Condition: 5 parallel requests of 50,000 when balance is 80,000 -> only 1 succeeds
  const race = await Promise.all(
    Array.from({ length: 5 }, (_, i) =>
      api('/transfers', {
        method: 'POST',
        token: andiToken,
        idemp: `chaos-race-${Date.now()}-${i}`,
        body: { rail_type: 'INTERNAL', recipient_code: 'budi', amount: 50_000, description: 'Race condition check' },
      }),
    ),
  );
  const raceStatuses = race.map((x) => x.status).sort();
  assert.deepEqual(raceStatuses, [201, 422, 422, 422, 422]);

  // 5. Bank Timeout (202 PENDING_BANK) + Inquiry Worker (Lapis 3)
  const timeoutTx = await api('/transfers', {
    method: 'POST',
    token: andiToken,
    idemp: `chaos-to-${Date.now()}`,
    body: {
      rail_type: 'BI_FAST',
      bank_code: 'BCA',
      account_number: '5420019283',
      amount: 10_000,
      description: 'Chaos BI-FAST [TIMEOUT]',
    },
  });
  assert.equal(timeoutTx.status, 202);
  assert.equal(timeoutTx.json.data.transaction.display_status, 'PENDING_BANK');

  const inq = await api('/ops/inquiry/trigger', {
    method: 'POST',
    token: sreToken,
    body: { transaction_code: timeoutTx.json.data.transaction.transaction_code },
  });
  assert.equal(inq.status, 200);
  assert.equal(inq.json.data.resolved[0].new_status, 'COMPLETED');

  // 6. Kafka [FORCE_DLQ] -> DLQ -> SOP Replay
  const dlqTx = await api('/transfers', {
    method: 'POST',
    token: andiToken,
    idemp: `chaos-dlq-${Date.now()}`,
    body: {
      rail_type: 'INTERNAL',
      recipient_code: 'budi',
      amount: 5_000,
      description: 'Uji gagal consumer [FORCE_DLQ]',
    },
  });
  assert.equal(dlqTx.status, 201);

  const dlqList = await api('/ops/dlq', { token: sreToken });
  const targetDlq = dlqList.json.data.dlq_messages.find(
    (d) => d.status === 'PENDING_REPLAY' && d.correlation_id === dlqTx.json.meta.correlation_id,
  );
  assert.ok(targetDlq, 'DLQ entry should exist for [FORCE_DLQ] event');

  const replayOut = await api(`/ops/dlq/${targetDlq.id}/replay`, { method: 'POST', token: sreToken, body: {} });
  assert.equal(replayOut.status, 200);
  assert.equal(replayOut.json.data.replayed_message.status, 'REPLAYED');

  // 7. ArusModal Eligibility + UU PDP Consent + Mitra Approval + Ledger Audit
  const citraElig = await api('/arusmodal/eligibility', { token: citraToken });
  assert.equal(citraElig.json.data.eligible, false);

  const budiConsent = await api('/consents', {
    method: 'POST',
    token: budiToken,
    body: { partner_name: 'PT BPR Sejahtera Mandiri (Berizin OJK)', agreed: true },
  });
  assert.equal(budiConsent.status, 201);

  const apply = await api('/arusmodal/applications', {
    method: 'POST',
    token: budiToken,
    idemp: `chaos-arm-${Date.now()}`,
    body: {
      requested_amount: 6_000_000,
      tenor_months: 3,
      purpose: 'Ekspansi kopi',
      monthly_revenue: 15_000_000,
      monthly_expense: 9_000_000,
    },
  });
  assert.equal(apply.status, 201);

  const appId = apply.json.data.application.id;
  await api(`/partner/applications/${appId}/slik-check`, { method: 'POST', token: mitraToken, body: {} });
  const dec = await api(`/partner/applications/${appId}/decision`, {
    method: 'POST',
    token: mitraToken,
    body: { decision: 'APPROVED', approved_amount: 6_000_000, tenor_months: 3 },
  });
  assert.equal(dec.status, 200);
  assert.equal(dec.json.data.installments.length, 3);

  const recon = await api('/ops/reconciliation/reports', { token: financeToken });
  assert.equal(recon.json.data.ledger_audit.balanced, true);
  assert.equal(recon.json.data.ledger_audit.negative_wallets, 0);

  console.log('ALL CHAOS & 4-LAYER IDEMPOTENCY CHECKS PASSED!');
}

runChaosSuite().catch((err) => {
  console.error(err);
  process.exit(1);
});

