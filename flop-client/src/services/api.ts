export interface ApiMeta {
  correlation_id: string;
  phase?: string;
  replayed?: boolean;
  idempotency_layer?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
}

export interface ApiEnvelope<T> {
  success: true;
  data: T;
  meta: ApiMeta;
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  correlation_id: string;
  code: string;
}

export interface HttpTraceEntry {
  id: string;
  timestamp: string;
  method: string;
  url: string;
  status: number;
  correlationId: string;
  idempotencyKey: string | null;
  replayed: boolean;
  idempotencyLayer?: string;
  durationMs: number;
  responseBody: unknown;
}

type TraceListener = (entry: HttpTraceEntry) => void;
const traceListeners = new Set<TraceListener>();

export function subscribeHttpTraces(fn: TraceListener): () => void {
  traceListeners.add(fn);
  return () => {
    traceListeners.delete(fn);
  };
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export type ApiCallResult<T> =
  | { ok: true; status: number; data: T; meta: ApiMeta }
  | { ok: false; status: number; problem: ProblemDetails };

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    token?: string | null;
    apiKey?: string | null;
    idempotencyKey?: string | null;
    correlationId?: string;
    body?: unknown;
    extraHeaders?: Record<string, string>;
    silentTrace?: boolean;
  } = {},
): Promise<ApiCallResult<T>> {
  const correlationId = options.correlationId || crypto.randomUUID();
  const headers: Record<string, string> = {
    'X-Correlation-ID': correlationId,
    ...(options.extraHeaders ?? {}),
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  if (options.apiKey) {
    headers['X-API-Key'] = options.apiKey;
  }
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }

  const startedAt = performance.now();
  const url = `${API_BASE}${path}`;

  try {
    const res = await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const durationMs = Math.max(1, Math.round(performance.now() - startedAt));
    const json = await res.json();
    const replayed = res.headers.get('x-idempotency-replayed') === 'true' || Boolean(json?.meta?.replayed);

    if (!options.silentTrace) {
      const trace: HttpTraceEntry = {
        id: `tr-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        method: options.method ?? 'GET',
        url,
        status: res.status,
        correlationId: json?.meta?.correlation_id ?? json?.correlation_id ?? correlationId,
        idempotencyKey: options.idempotencyKey ?? null,
        replayed,
        idempotencyLayer: json?.meta?.idempotency_layer,
        durationMs,
        responseBody: json,
      };
      traceListeners.forEach((fn) => fn(trace));
    }

    if (res.ok && json?.success) {
      return { ok: true, status: res.status, data: json.data as T, meta: json.meta as ApiMeta };
    }

    return {
      ok: false,
      status: res.status,
      problem: {
        type: json?.type ?? 'https://api.flop.local/problems/error',
        title: json?.title ?? 'Request Failed',
        status: res.status,
        detail: json?.detail ?? 'Permintaan tidak dapat diproses oleh gateway.',
        instance: json?.instance ?? url,
        correlation_id: json?.correlation_id ?? correlationId,
        code: json?.code ?? 'API_ERROR',
      },
    };
  } catch (err) {
    const durationMs = Math.max(1, Math.round(performance.now() - startedAt));
    const problem: ProblemDetails = {
      type: 'https://api.flop.local/problems/network-unavailable',
      title: 'Backend Simulator Tidak Terhubung',
      status: 503,
      detail:
        err instanceof Error
          ? `Gagal menjangkau ${url} (${err.message}). Pastikan service API berjalan.`
          : 'Koneksi jaringan ke gateway terputus.',
      instance: url,
      correlation_id: correlationId,
      code: 'NETWORK_ERROR',
    };

    if (!options.silentTrace) {
      traceListeners.forEach((fn) =>
        fn({
          id: `tr-${Date.now()}`,
          timestamp: new Date().toISOString(),
          method: options.method ?? 'GET',
          url,
          status: 503,
          correlationId,
          idempotencyKey: options.idempotencyKey ?? null,
          replayed: false,
          durationMs,
          responseBody: problem,
        }),
      );
    }

    return { ok: false, status: 503, problem };
  }
}

export function formatIdr(amount: number): string {
  return `Rp${Math.round(amount).toLocaleString('id-ID')}`;
}

