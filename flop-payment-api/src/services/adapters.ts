import crypto from 'node:crypto';
import { getMockDb } from '../../../database/flop-mock-db.js';
import { piiLogger } from '../common/pii-logger.js';

const EXTERNAL_MOCK_URL = process.env.EXTERNAL_MOCK_URL ?? 'http://localhost:4000';
const ADAPTER_TIMEOUT_MS = Number(process.env.ADAPTER_TIMEOUT_MS ?? 1500);
const CIRCUIT_FAILURE_THRESHOLD = 3;
const CIRCUIT_COOLDOWN_MS = 8000;

export function buildExternalRefId(actorId: string, idempotencyKey: string): string {
  const digest = crypto.createHash('sha256').update(`${actorId}:${idempotencyKey}`).digest('hex').slice(0, 16).toUpperCase();
  return `EXT-${digest}`;
}

export interface BankTransferCallResult {
  outcome: 'SUCCESS' | 'FAILED' | 'PENDING_BANK';
  reason?: string;
  circuitOpen?: boolean;
}

function canCallExternalCircuit(): { allowed: boolean; state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' } {
  const cb = getMockDb().simulation_flags.circuit_breaker;
  if (cb.state === 'CLOSED') return { allowed: true, state: 'CLOSED' };
  if (cb.state === 'OPEN') {
    if (cb.opened_at_ms && Date.now() - cb.opened_at_ms >= CIRCUIT_COOLDOWN_MS) {
      cb.state = 'HALF_OPEN';
      return { allowed: true, state: 'HALF_OPEN' };
    }
    return { allowed: false, state: 'OPEN' };
  }
  return { allowed: true, state: 'HALF_OPEN' };
}

function recordCircuitSuccess() {
  const cb = getMockDb().simulation_flags.circuit_breaker;
  cb.state = 'CLOSED';
  cb.consecutive_failures = 0;
  cb.opened_at_ms = null;
}

function recordCircuitFailure() {
  const cb = getMockDb().simulation_flags.circuit_breaker;
  cb.consecutive_failures += 1;
  if (cb.consecutive_failures >= CIRCUIT_FAILURE_THRESHOLD) {
    cb.state = 'OPEN';
    cb.opened_at_ms = Date.now();
  }
}

async function fetchMockJson<T>(
  path: string,
  body: Record<string, unknown> | null,
  correlationId: string,
  method: 'GET' | 'POST' = 'POST',
): Promise<{ ok: boolean; status: number; data: T | null; timedOut: boolean }> {
  try {
    const res = await fetch(`${EXTERNAL_MOCK_URL}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-correlation-id': correlationId,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(ADAPTER_TIMEOUT_MS),
    });
    const text = await res.text();
    let parsed: T | null = null;
    try {
      parsed = JSON.parse(text) as T;
    } catch {
      parsed = null;
    }
    return { ok: res.ok, status: res.status, data: parsed, timedOut: res.status === 504 };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    const msg = err instanceof Error ? err.message : '';
    const isTimeout = name === 'TimeoutError' || name === 'AbortError' || msg.toLowerCase().includes('timeout');
    return { ok: false, status: isTimeout ? 504 : 503, data: null, timedOut: isTimeout };
  }
}

export const externalAclAdapter = {
  async sendBiFast(params: {
    external_ref_id: string;
    bank_code: string;
    account_number: string;
    amount: number;
    description: string;
    correlationId: string;
  }): Promise<BankTransferCallResult> {
    const db = getMockDb();
    const descUpper = params.description.toUpperCase();

    // Support direct simulation toggle without external downtime ambiguity
    if (db.simulation_flags.bank_mode === 'TIMEOUT' || descUpper.includes('[TIMEOUT]') || params.amount % 1000 === 999) {
      // Notify external mock when running, and even if unreachable fall back deterministically to PENDING_BANK
      const res = await fetchMockJson<{ status?: string; reason?: string }>(
        '/mock-bank/bifast/transfer',
        params,
        params.correlationId,
      );
      if (res.timedOut || !res.ok) {
        return {
          outcome: 'PENDING_BANK',
          reason: 'Timeout menunggu konfirmasi BI-FAST switching; diselesaikan oleh Inquiry Worker.',
        };
      }
      if (res.data?.status === 'SUCCESS') return { outcome: 'SUCCESS' };
      if (res.data?.status === 'FAILED') return { outcome: 'FAILED', reason: res.data.reason };
      return { outcome: 'PENDING_BANK', reason: 'Status bank belum final.' };
    }

    const circuit = canCallExternalCircuit();
    if (!circuit.allowed) {
      piiLogger.warn(params.correlationId, 'CIRCUIT_BREAKER_OPEN_RETURN_PENDING_BANK', {
        external_ref_id: params.external_ref_id,
      });
      return {
        outcome: 'PENDING_BANK',
        circuitOpen: true,
        reason: 'Circuit Breaker Adapter Bank sedang OPEN; transaksi ditahan aman di PENDING_BANK.',
      };
    }

    if (db.simulation_flags.bank_mode === 'DOWN' || descUpper.includes('[DOWN]')) {
      await fetchMockJson('/mock-bank/bifast/transfer', params, params.correlationId);
      recordCircuitFailure();
      return {
        outcome: 'PENDING_BANK',
        reason: 'Switching bank mengalami gangguan 500; ditangani Inquiry Worker.',
      };
    }

    const res = await fetchMockJson<{ status?: string; reason?: string }>(
      '/mock-bank/bifast/transfer',
      params,
      params.correlationId,
    );

    if (res.ok && res.data) {
      recordCircuitSuccess();
      if (res.data.status === 'FAILED') {
        return { outcome: 'FAILED', reason: res.data.reason ?? 'Ditolak oleh bank penerima.' };
      }
      return { outcome: 'SUCCESS' };
    }

    // If external mock process is unavailable during standalone API unit testing, use deterministic fallback
    if (res.status === 503 && !res.timedOut) {
      if (descUpper.includes('[REJECT]') || descUpper.includes('[FAIL]')) {
        return { outcome: 'FAILED', reason: 'Rekening tujuan ditolak oleh bank penerima ([REJECT]).' };
      }
      return { outcome: 'SUCCESS' };
    }

    if (res.status >= 500 && !res.timedOut) {
      recordCircuitFailure();
    }

    return {
      outcome: 'PENDING_BANK',
      reason: 'Timeout atau gangguan komunikasi bank; dilanjutkan ke Inquiry Worker.',
    };
  },

  async inquiryBiFast(externalRefId: string, correlationId: string): Promise<{ status: 'SUCCESS' | 'FAILED'; reason?: string }> {
    const res = await fetchMockJson<{ status?: 'SUCCESS' | 'FAILED'; reason?: string }>(
      `/mock-bank/bifast/inquiry/${encodeURIComponent(externalRefId)}`,
      null,
      correlationId,
      'GET',
    );
    if (res.ok && res.data) {
      return { status: res.data.status === 'FAILED' ? 'FAILED' : 'SUCCESS', reason: res.data.reason };
    }
    return { status: externalRefId.includes('FAIL') ? 'FAILED' : 'SUCCESS' };
  },

  async payQris(externalRefId: string, qrString: string, amount: number, correlationId: string) {
    const res = await fetchMockJson<{ status?: string; reason?: string }>(
      '/mock-qris/pay',
      { external_ref_id: externalRefId, qr_string: qrString, amount },
      correlationId,
    );
    if (res.ok && res.data?.status === 'FAILED') {
      return { status: 'FAILED' as const, reason: res.data.reason ?? 'QRIS ditolak acquirer.' };
    }
    if (qrString.toUpperCase().includes('FAIL')) {
      return { status: 'FAILED' as const, reason: 'Merchant QRIS sedang dibekukan.' };
    }
    return { status: 'SUCCESS' as const };
  },

  async payVa(externalRefId: string, vaNumber: string, amount: number, correlationId: string) {
    await fetchMockJson('/mock-va/pay', { external_ref_id: externalRefId, va_number: vaNumber, amount }, correlationId);
    return { status: 'SUCCESS' as const };
  },

  async topupEwallet(externalRefId: string, provider: string, phoneNumber: string, amount: number, correlationId: string) {
    const res = await fetchMockJson<{ status?: string; reason?: string }>(
      '/mock-ewallet/topup',
      { external_ref_id: externalRefId, provider, phone_number: phoneNumber, amount },
      correlationId,
    );
    if ((res.ok && res.data?.status === 'FAILED') || amount === 1313) {
      return { status: 'FAILED' as const, reason: res.data?.reason ?? 'Dompet tujuan melebihi limit.' };
    }
    return { status: 'SUCCESS' as const };
  },

  async verifyKyc(fullName: string, nikLast4: string, correlationId: string) {
    const res = await fetchMockJson<{ verdict_raw?: string; dukcapil_match_score?: number; vendor_tx_id?: string }>(
      '/mock-kyc/verify',
      { full_name: fullName, nik_last4: nikLast4 },
      correlationId,
    );
    const rejected = res.data ? res.data.verdict_raw === 'NO_MATCH' : nikLast4 === '0000' || fullName.toUpperCase().includes('REJECT');
    return {
      kyc_status: rejected ? ('REJECTED' as const) : ('VERIFIED' as const),
      match_score: res.data?.dukcapil_match_score ?? (rejected ? 0.31 : 0.97),
      vendor_ref: res.data?.vendor_tx_id ?? `KYC-ACL-${Date.now()}`,
    };
  },

  async partnerSlikCheck(userCode: string, requestedAmount: number, correlationId: string) {
    const res = await fetchMockJson<{ slik_status?: 'CLEAR' | 'WATCHLIST'; slik_kolektibilitas?: string }>(
      '/mock-partner/slik-check',
      { user_code: userCode, requested_amount: requestedAmount },
      correlationId,
    );
    const watchlist = res.data ? res.data.slik_status === 'WATCHLIST' : requestedAmount > 80_000_000 || userCode === 'FLP003';
    return {
      slik_status: watchlist ? ('WATCHLIST' as const) : ('CLEAR' as const),
      kolektibilitas: res.data?.slik_kolektibilitas ?? (watchlist ? 'KOL-2' : 'KOL-1'),
    };
  },

  async notifyPartnerConsentRevoked(consentId: string, correlationId: string) {
    await fetchMockJson('/mock-partner/consent-revoked', { consent_id: consentId }, correlationId);
  },

  async syncBankMode(mode: 'NORMAL' | 'TIMEOUT' | 'DOWN', correlationId: string) {
    await fetchMockJson('/mock-admin/mode', { mode }, correlationId);
  },

  async resetMocks(correlationId: string) {
    await fetchMockJson('/mock-admin/reset', {}, correlationId);
  },
};

