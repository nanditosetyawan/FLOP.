const SENSITIVE_KEYS = new Set([
  'password',
  'password_hash',
  'pin',
  'pin_hash',
  'nik',
  'nik_raw',
  'nik_encrypted',
  'phone',
  'phone_raw',
  'phone_number',
  'account_number',
  'api_key',
  'raw_api_key',
  'webhook_secret',
  'authorization',
]);

export function maskNik(nik: string): string {
  if (!nik || nik.length < 8) return '********';
  return `${nik.slice(0, 4)}${'*'.repeat(nik.length - 8)}${nik.slice(-4)}`;
}

export function maskPhone(phone: string): string {
  if (!phone || phone.length < 7) return '****';
  return `${phone.slice(0, 4)}****${phone.slice(-3)}`;
}

export function maskAccountNumber(acc: string): string {
  if (!acc || acc.length < 6) return '****';
  return `${acc.slice(0, 4)}****${acc.slice(-2)}`;
}

export function maskEmail(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return '***';
  return `${parts[0].slice(0, 1)}***@${parts[1]}`;
}

export function sanitizeForLog(input: unknown): unknown {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) return input.map(sanitizeForLog);
  if (typeof input !== 'object') return input;

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    const lower = key.toLowerCase();
    if (SENSITIVE_KEYS.has(lower)) {
      if (lower.includes('nik') && typeof val === 'string') out[key] = maskNik(val);
      else if (lower.includes('phone') && typeof val === 'string') out[key] = maskPhone(val);
      else if (lower.includes('account') && typeof val === 'string') out[key] = maskAccountNumber(val);
      else out[key] = '[REDACTED]';
    } else {
      out[key] = sanitizeForLog(val);
    }
  }
  return out;
}

export const piiLogger = {
  info(correlationId: string, event: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV === 'test') return;
    console.log(
      JSON.stringify({
        level: 'info',
        ts: new Date().toISOString(),
        correlation_id: correlationId,
        event,
        ...(meta ? { meta: sanitizeForLog(meta) } : {}),
      }),
    );
  },
  warn(correlationId: string, event: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV === 'test') return;
    console.warn(
      JSON.stringify({
        level: 'warn',
        ts: new Date().toISOString(),
        correlation_id: correlationId,
        event,
        ...(meta ? { meta: sanitizeForLog(meta) } : {}),
      }),
    );
  },
};

