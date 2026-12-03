import crypto from 'node:crypto';
import { getMockDb, withDbTransactionLock } from '../../../database/flop-mock-db.js';
import { piiLogger } from '../common/pii-logger.js';

export interface IdempotencyCheckResult {
  action: 'PROCEED' | 'REPLAY' | 'CONFLICT_MISMATCH' | 'CONFLICT_IN_PROGRESS';
  layer: 'L1_REDIS' | 'L2_MOCK_DB_FALLBACK' | 'L2_MOCK_DB';
  payloadHash: string;
  cachedStatus?: number;
  cachedBody?: unknown;
}

function stableSortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableSortValue);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = stableSortValue((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

export function computeCanonicalPayloadHash(payload: unknown): string {
  const canonical = JSON.stringify(stableSortValue(payload));
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export async function acquireIdempotency(
  actorId: string,
  endpoint: string,
  idempotencyKey: string,
  payload: unknown,
  correlationId: string,
): Promise<IdempotencyCheckResult> {
  const payloadHash = computeCanonicalPayloadHash(payload);
  const redisKey = `idemp:${actorId}:${endpoint}:${idempotencyKey}`;

  return withDbTransactionLock((db) => {
    const nowMs = Date.now();
    const redisDown = db.simulation_flags.redis_down;

    // Layer 1: Redis SET NX simulation (fast lookup + 30s IN_PROGRESS lease)
    if (!redisDown) {
      const cached = db.redis_idempotency_cache.get(redisKey);
      if (cached && cached.expires_at_ms > nowMs) {
        if (cached.status === 'IN_PROGRESS' && cached.lease_until_ms > nowMs) {
          return { action: 'CONFLICT_IN_PROGRESS', layer: 'L1_REDIS', payloadHash };
        }
        if (cached.status === 'COMPLETED') {
          if (cached.payload_hash !== payloadHash) {
            return { action: 'CONFLICT_MISMATCH', layer: 'L1_REDIS', payloadHash };
          }
          return {
            action: 'REPLAY',
            layer: 'L1_REDIS',
            payloadHash,
            cachedStatus: cached.response_status ?? 200,
            cachedBody: cached.response_body,
          };
        }
      }
    } else {
      piiLogger.warn(correlationId, 'REDIS_UNAVAILABLE_FALLBACK_TO_MOCK_DB_L2', {
        actorId,
        endpoint,
        idempotencyKey,
      });
    }

    // Layer 2: Permanent Mock DB idempotency_records (acts as ACID fallback if Redis is down)
    const layerTag = redisDown ? 'L2_MOCK_DB_FALLBACK' : 'L2_MOCK_DB';
    const existing = db.idempotency_records.find(
      (r) => r.actor_id === actorId && r.endpoint === endpoint && r.idempotency_key === idempotencyKey,
    );

    if (existing) {
      if (existing.status === 'IN_PROGRESS' && Date.parse(existing.lease_until) > nowMs) {
        return { action: 'CONFLICT_IN_PROGRESS', layer: layerTag, payloadHash };
      }
      if (existing.status === 'COMPLETED') {
        if (existing.payload_hash !== payloadHash) {
          return { action: 'CONFLICT_MISMATCH', layer: layerTag, payloadHash };
        }
        return {
          action: 'REPLAY',
          layer: layerTag,
          payloadHash,
          cachedStatus: existing.response_status ?? 200,
          cachedBody: existing.response_body,
        };
      }
      existing.payload_hash = payloadHash;
      existing.status = 'IN_PROGRESS';
      existing.lease_until = new Date(nowMs + 30_000).toISOString();
    } else {
      db.idempotency_records.push({
        id: `idm-${crypto.randomUUID().slice(0, 8)}`,
        actor_id: actorId,
        endpoint,
        idempotency_key: idempotencyKey,
        payload_hash: payloadHash,
        status: 'IN_PROGRESS',
        response_status: null,
        response_body: null,
        lease_until: new Date(nowMs + 30_000).toISOString(),
        created_at: new Date(nowMs).toISOString(),
        expires_at: new Date(nowMs + 86_400_000).toISOString(),
      });
    }

    if (!redisDown) {
      db.redis_idempotency_cache.set(redisKey, {
        key: redisKey,
        status: 'IN_PROGRESS',
        payload_hash: payloadHash,
        response_status: null,
        response_body: null,
        lease_until_ms: nowMs + 30_000,
        expires_at_ms: nowMs + 86_400_000,
      });
    }

    return { action: 'PROCEED', layer: redisDown ? 'L2_MOCK_DB_FALLBACK' : 'L1_REDIS', payloadHash };
  });
}

export async function finalizeIdempotency(
  actorId: string,
  endpoint: string,
  idempotencyKey: string,
  payloadHash: string,
  responseStatus: number,
  responseBody: unknown,
) {
  const redisKey = `idemp:${actorId}:${endpoint}:${idempotencyKey}`;
  await withDbTransactionLock((db) => {
    const nowMs = Date.now();
    const rec = db.idempotency_records.find(
      (r) => r.actor_id === actorId && r.endpoint === endpoint && r.idempotency_key === idempotencyKey,
    );
    if (rec) {
      rec.status = 'COMPLETED';
      rec.payload_hash = payloadHash;
      rec.response_status = responseStatus;
      rec.response_body = responseBody;
      rec.expires_at = new Date(nowMs + 86_400_000).toISOString();
    }

    if (!db.simulation_flags.redis_down) {
      db.redis_idempotency_cache.set(redisKey, {
        key: redisKey,
        status: 'COMPLETED',
        payload_hash: payloadHash,
        response_status: responseStatus,
        response_body: responseBody,
        lease_until_ms: nowMs + 30_000,
        expires_at_ms: nowMs + 86_400_000,
      });
    }
  });
}

export async function releaseIdempotencyLock(actorId: string, endpoint: string, idempotencyKey: string) {
  const redisKey = `idemp:${actorId}:${endpoint}:${idempotencyKey}`;
  await withDbTransactionLock((db) => {
    db.redis_idempotency_cache.delete(redisKey);
    const idx = db.idempotency_records.findIndex(
      (r) => r.actor_id === actorId && r.endpoint === endpoint && r.idempotency_key === idempotencyKey && r.status === 'IN_PROGRESS',
    );
    if (idx !== -1) {
      db.idempotency_records.splice(idx, 1);
    }
  });
}

export function clearRedisCacheOnly() {
  const db = getMockDb();
  db.redis_idempotency_cache.clear();
}

