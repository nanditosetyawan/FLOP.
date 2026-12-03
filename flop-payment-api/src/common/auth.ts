import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getMockDb, type DbUser, type UserRole } from '../../../database/flop-mock-db.js';
import { getCorrelationId, sendProblem } from './http-helpers.js';

const JWT_SECRET = process.env.JWT_SECRET ?? 'flop-dev-jwt-secret-local-only';

export interface AuthContext {
  user_id: string;
  user_code: string;
  username: string;
  role: UserRole;
  auth_type: 'JWT' | 'API_KEY';
  merchant_id?: string;
}

export type AuthedRequest = Request & { auth?: AuthContext; _startedAtMs?: number };

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signJwt(payload: Omit<AuthContext, 'auth_type'>): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 8;
  const body = base64UrlEncode(JSON.stringify({ ...payload, exp }));
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

export function verifyJwt(token: string): (Omit<AuthContext, 'auth_type'> & { exp: number }) | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  if (sig !== expected) return null;
  try {
    const parsed = JSON.parse(base64UrlDecode(body));
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function toPublicUser(user: DbUser) {
  const maskPhoneLocal = (p: string) => (p.length >= 7 ? `${p.slice(0, 4)}****${p.slice(-3)}` : '****');
  const maskNikLocal = (n: string) => (n.length >= 8 ? `${n.slice(0, 4)}${'*'.repeat(n.length - 8)}${n.slice(-4)}` : '********');
  return {
    id: user.id,
    user_code: user.user_code,
    username: user.username,
    display_name: user.display_name,
    business_name: user.business_name ?? null,
    email: user.email,
    phone_masked: maskPhoneLocal(user.phone_raw),
    nik_masked: maskNikLocal(user.nik_raw),
    role: user.role,
    kyc_status: user.kyc_status,
    status: user.status,
  };
}

// Per-user / per-merchant sliding minute rate-limiter simulating Kong rate-limiting plugin
const rateBuckets = new Map<string, { count: number; windowStartMs: number }>();

export function resetRateLimits() {
  rateBuckets.clear();
}

export function gatewayMiddleware(req: AuthedRequest, res: Response, next: NextFunction) {
  req._startedAtMs = Date.now();
  const incomingCorr = req.header('x-correlation-id');
  const correlationId = incomingCorr && incomingCorr.trim() ? incomingCorr.trim() : crypto.randomUUID();
  res.locals.correlationId = correlationId;
  res.setHeader('X-Correlation-ID', correlationId);
  res.setHeader('X-Gateway-Simulated', 'Kong-3.7-Declarative-v1');

  // Optional rate-limit stress header for quick demo/test without locking standard flows
  const limitHeader = req.header('x-demo-rate-limit');
  const bucketKey = req.header('x-api-key') || req.header('authorization')?.slice(0, 28) || req.ip || 'anon';
  const now = Date.now();
  const bucket = rateBuckets.get(bucketKey);
  const maxRpm = limitHeader ? Math.max(1, Number(limitHeader)) : Number(process.env.RATE_LIMIT_DEFAULT_RPM ?? 300);

  if (!bucket || now - bucket.windowStartMs > 60_000) {
    rateBuckets.set(bucketKey, { count: 1, windowStartMs: now });
    res.setHeader('X-RateLimit-Limit', String(maxRpm));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRpm - 1)));
    next();
    return;
  }

  bucket.count += 1;
  const remaining = Math.max(0, maxRpm - bucket.count);
  res.setHeader('X-RateLimit-Limit', String(maxRpm));
  res.setHeader('X-RateLimit-Remaining', String(remaining));

  if (bucket.count > maxRpm) {
    sendProblem(req, res, {
      type: 'https://api.flop.local/problems/rate-limit-exceeded',
      title: 'Rate Limit Exceeded',
      status: 429,
      detail: `Kuota permintaan Kong Gateway (${maxRpm} req/menit) terlampaui. Coba lagi setelah jendela waktu reset.`,
      instance: req.originalUrl,
      correlationId,
      code: 'RATE_LIMIT_EXCEEDED',
    });
    return;
  }

  next();
}

export function requireAuth(options?: { allowApiKey?: boolean; roles?: UserRole[] }) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const correlationId = getCorrelationId(req, res);
    const db = getMockDb();

    const apiKeyHeader = req.header('x-api-key');
    if (options?.allowApiKey && apiKeyHeader) {
      const apiKeyHash = crypto.createHash('sha256').update(`flop-salt:${apiKeyHeader}`).digest('hex');
      const merchant = db.merchants.find((m) => m.api_key_hash === apiKeyHash && m.status === 'ACTIVE');
      if (!merchant) {
        sendProblem(req, res, {
          type: 'https://api.flop.local/problems/unauthorized',
          title: 'Invalid Merchant API Key',
          status: 401,
          detail: 'X-API-Key tidak valid atau merchant tidak aktif.',
          instance: req.originalUrl,
          correlationId,
          code: 'INVALID_API_KEY',
        });
        return;
      }
      merchant.requests_this_minute += 1;
      if (merchant.requests_this_minute > merchant.rate_limit_rpm) {
        sendProblem(req, res, {
          type: 'https://api.flop.local/problems/rate-limit-exceeded',
          title: 'Merchant Rate Limit Exceeded',
          status: 429,
          detail: `Kuota API B2B (${merchant.rate_limit_rpm} RPM) untuk ${merchant.merchant_code} terlampaui.`,
          instance: req.originalUrl,
          correlationId,
          code: 'MERCHANT_RATE_LIMITED',
        });
        return;
      }

      const owner = db.users.find((u) => u.id === merchant.user_id);
      if (!owner) {
        sendProblem(req, res, {
          type: 'https://api.flop.local/problems/unauthorized',
          title: 'Merchant Owner Missing',
          status: 401,
          detail: 'Akun pemilik merchant tidak ditemukan.',
          instance: req.originalUrl,
          correlationId,
          code: 'UNAUTHORIZED',
        });
        return;
      }
      req.auth = {
        user_id: owner.id,
        user_code: owner.user_code,
        username: owner.username,
        role: owner.role,
        auth_type: 'API_KEY',
        merchant_id: merchant.id,
      };
      next();
      return;
    }

    const authHeader = req.header('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/unauthorized',
        title: 'Unauthorized',
        status: 401,
        detail: 'Header Authorization: Bearer <token> wajib disertakan.',
        instance: req.originalUrl,
        correlationId,
        code: 'UNAUTHORIZED',
      });
      return;
    }

    const decoded = verifyJwt(authHeader.slice(7).trim());
    if (!decoded) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/unauthorized',
        title: 'Invalid or Expired Token',
        status: 401,
        detail: 'Token JWT tidak valid atau telah kedaluwarsa.',
        instance: req.originalUrl,
        correlationId,
        code: 'INVALID_TOKEN',
      });
      return;
    }

    const user = db.users.find((u) => u.id === decoded.user_id);
    if (!user) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/unauthorized',
        title: 'Account Not Found',
        status: 401,
        detail: 'Pengguna tidak terdaftar.',
        instance: req.originalUrl,
        correlationId,
        code: 'UNAUTHORIZED',
      });
      return;
    }

    if (options?.roles && !options.roles.includes(user.role)) {
      sendProblem(req, res, {
        type: 'https://api.flop.local/problems/forbidden',
        title: 'Insufficient Role Permissions',
        status: 403,
        detail: `Akses ditolak. Endpoint ini memerlukan role: ${options.roles.join(', ')}.`,
        instance: req.originalUrl,
        correlationId,
        code: 'FORBIDDEN_ROLE',
      });
      return;
    }

    req.auth = {
      user_id: user.id,
      user_code: user.user_code,
      username: user.username,
      role: user.role,
      auth_type: 'JWT',
    };
    next();
  };
}

