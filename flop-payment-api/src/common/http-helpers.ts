import type { Request, Response } from 'express';
import { getMockDb } from '../../../database/flop-mock-db.js';

export interface ProblemOptions {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  correlationId: string;
  code: string;
  extra?: Record<string, unknown>;
}

export function getCorrelationId(req: Request, res?: Response): string {
  const fromRes = res?.locals?.correlationId as string | undefined;
  if (fromRes) return fromRes;
  const fromHeader = req.header('x-correlation-id');
  return fromHeader && fromHeader.trim() ? fromHeader.trim() : 'unknown-correlation-id';
}

export function recordHttpAudit(
  req: Request,
  status: number,
  actorCode: string,
  correlationId: string,
  replayed: boolean,
  phase: string,
  responsePreview: unknown,
) {
  // Keep inspector feed readable by skipping read-only polling /ops/inspector-feed
  if (req.path.includes('/ops/inspector-feed') || req.path.includes('/health')) return;
  const db = getMockDb();
  const startedAt = Number((req as Request & { _startedAtMs?: number })._startedAtMs ?? Date.now());
  db.http_audit_logs.unshift({
    id: `log-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    method: req.method,
    path: req.originalUrl,
    status,
    actor_code: actorCode,
    correlation_id: correlationId,
    idempotency_key: req.header('idempotency-key') ?? null,
    replayed,
    phase,
    duration_ms: Math.max(1, Date.now() - startedAt),
    response_preview: responsePreview,
    created_at: new Date().toISOString(),
  });
  if (db.http_audit_logs.length > 60) {
    db.http_audit_logs.length = 60;
  }
}

export function sendSuccess<T>(
  req: Request,
  res: Response,
  status: number,
  data: T,
  options?: {
    phase?: string;
    replayed?: boolean;
    idempotencyLayer?: string;
    pagination?: { page: number; limit: number; total: number; total_pages: number };
    actorCode?: string;
  },
) {
  const correlationId = getCorrelationId(req, res);
  const replayed = Boolean(options?.replayed);
  if (replayed) {
    res.setHeader('X-Idempotency-Replayed', 'true');
  }
  const body = {
    success: true,
    data,
    meta: {
      correlation_id: correlationId,
      phase: options?.phase ?? 'Phase 1',
      replayed,
      ...(options?.idempotencyLayer ? { idempotency_layer: options.idempotencyLayer } : {}),
      ...(options?.pagination ? { pagination: options.pagination } : {}),
    },
  };
  recordHttpAudit(
    req,
    status,
    options?.actorCode ?? ((req as Request & { auth?: { user_code?: string } }).auth?.user_code ?? 'ANON'),
    correlationId,
    replayed,
    options?.phase ?? 'Phase 1',
    body,
  );
  res.status(status).json(body);
}

export function sendProblem(req: Request, res: Response, opts: ProblemOptions) {
  const body = {
    type: opts.type,
    title: opts.title,
    status: opts.status,
    detail: opts.detail,
    instance: opts.instance,
    correlation_id: opts.correlationId,
    code: opts.code,
    ...(opts.extra ?? {}),
  };
  recordHttpAudit(
    req,
    opts.status,
    (req as Request & { auth?: { user_code?: string } }).auth?.user_code ?? 'ANON',
    opts.correlationId,
    false,
    'Phase 0 / RFC 7807',
    body,
  );
  res.status(opts.status).type('application/problem+json').json(body);
}

