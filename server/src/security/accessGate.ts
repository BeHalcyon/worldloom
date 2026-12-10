import crypto from 'node:crypto';
import type http from 'node:http';
import type { NextFunction, Request, Response } from 'express';

const SESSION_COOKIE_NAME = 'worldloom_session';
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 min
const MAX_FAILED_ATTEMPTS = 12;

export interface AccessGateOptions {
  /** Override access key(s) for tests; defaults to env WORLDLOOM_ACCESS_KEY / WORLDLOOM_ACCESS_KEYS */
  accessKey?: string;
  sessionSecret?: string;
}

interface FailedAttemptBucket {
  count: number;
  resetAt: number;
}

function sha256Buf(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function timingSafeEqualStr(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256Buf(a), sha256Buf(b));
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function getClientIp(req: http.IncomingMessage): string {
  const edge = req.headers['x-worldloom-edge-ip'];
  if (typeof edge === 'string' && edge.trim()) return edge.trim();
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

function isSecureRequest(req: http.IncomingMessage): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.toLowerCase().includes('https')) return true;
  if ((process.env.WORLDLOOM_PUBLIC_ORIGIN || '').startsWith('https://')) return true;
  return false;
}

/**
 * Production Access Key Gate for Worldloom.
 * - When WORLDLOOM_ACCESS_KEY is unset/empty: runs in open local mode (zero friction on localhost).
 * - When WORLDLOOM_ACCESS_KEY is set: protects ALL /api/* routes (except /health & /auth/*)
 *   and ALL WebSocket /ws upgrades using signed HttpOnly cookies or Bearer/X-Worldloom-Key headers.
 */
export class AccessGate {
  private readonly keys: string[];
  private readonly sessionSecret: string;
  private readonly keyFingerprint: string;
  private readonly failedByIp = new Map<string, FailedAttemptBucket>();

  constructor(options?: AccessGateOptions) {
    const rawPrimary =
      options?.accessKey !== undefined
        ? options.accessKey
        : process.env.WORLDLOOM_ACCESS_KEY || '';
    const rawExtra =
      options?.accessKey !== undefined ? '' : process.env.WORLDLOOM_ACCESS_KEYS || '';

    this.keys = [rawPrimary, ...rawExtra.split(',')]
      .map((k) => k.trim())
      .filter((k) => k.length > 0);

    const configuredSecret =
      options?.sessionSecret ||
      process.env.WORLDLOOM_SESSION_SECRET ||
      '';

    // Derive deterministic session secret from primary key if explicit secret omitted,
    // so restarts preserve valid sessions while keeping the secret cryptographically bound.
    this.sessionSecret =
      configuredSecret.length >= 24
        ? configuredSecret
        : crypto
            .createHash('sha256')
            .update(`worldloom-session-v1:${this.keys[0] || 'open-local'}`)
            .digest('hex');

    this.keyFingerprint =
      this.keys.length > 0
        ? crypto
            .createHash('sha256')
            .update(this.keys.join('|'))
            .digest('hex')
            .slice(0, 16)
        : 'open';
  }

  public isProtected(): boolean {
    return this.keys.length > 0;
  }

  public verifyKey(candidate: string): boolean {
    if (!this.isProtected()) return true;
    const trimmed = candidate.trim();
    if (!trimmed) return false;
    return this.keys.some((k) => timingSafeEqualStr(trimmed, k));
  }

  private signSessionToken(expiresAt: number): string {
    const payload = `v1.${this.keyFingerprint}.${expiresAt}`;
    const sig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(payload)
      .digest('base64url');
    return `${payload}.${sig}`;
  }

  public verifySessionToken(token: string | undefined): boolean {
    if (!this.isProtected()) return true;
    if (!token) return false;
    const parts = token.split('.');
    if (parts.length !== 4) return false;
    const [ver, fp, expStr, sig] = parts;
    if (ver !== 'v1' || fp !== this.keyFingerprint) return false;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || Date.now() > exp) return false;
    const expected = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(`${ver}.${fp}.${expStr}`)
      .digest('base64url');
    return timingSafeEqualStr(sig, expected);
  }

  private extractHeaderKey(req: http.IncomingMessage): string {
    const custom = req.headers['x-worldloom-key'];
    if (typeof custom === 'string' && custom.trim()) return custom.trim();
    const auth = req.headers.authorization;
    if (typeof auth === 'string') {
      const m = auth.match(/^Bearer\s+(.+)$/i);
      if (m && m[1]) return m[1].trim();
    }
    return '';
  }

  public isRequestAuthenticated(req: http.IncomingMessage, allowQueryKey = false): boolean {
    if (!this.isProtected()) return true;

    const headerKey = this.extractHeaderKey(req);
    if (headerKey && this.verifyKey(headerKey)) return true;

    const cookies = parseCookies(req.headers.cookie);
    if (this.verifySessionToken(cookies[SESSION_COOKIE_NAME])) return true;

    if (allowQueryKey && req.url) {
      try {
        const parsed = new URL(req.url, 'http://localhost');
        const qKey = parsed.searchParams.get('key') || '';
        if (qKey && this.verifyKey(qKey)) return true;
      } catch {
        // ignore invalid URL
      }
    }

    return false;
  }

  public getAuthStatus(req: http.IncomingMessage) {
    const protectedMode = this.isProtected();
    const authenticated = this.isRequestAuthenticated(req);
    return {
      protected: protectedMode,
      authenticated,
      mode: protectedMode ? ('protected' as const) : ('open' as const),
      keyHint: protectedMode ? `长度 ${this.keys[0].length} 位密钥已启用` : undefined,
    };
  }

  public securityHeadersMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (this.isProtected()) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    }
    if (req.path.startsWith('/api')) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  };

  public requireAuthMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    if (!this.isProtected()) {
      next();
      return;
    }

    // Allow health check & auth endpoints without prior login
    if (
      req.path === '/health' ||
      req.path === '/auth/status' ||
      req.path === '/auth/login' ||
      req.path === '/auth/logout'
    ) {
      next();
      return;
    }

    if (this.isRequestAuthenticated(req)) {
      next();
      return;
    }

    res.status(401).json({
      error: '需要提供有效的私人访问密钥（Access Key）后方可访问此服务',
      code: 'AUTH_REQUIRED',
    });
  };

  public handleLogin = (req: Request, res: Response): void => {
    if (!this.isProtected()) {
      res.json({ ok: true, protected: false, authenticated: true });
      return;
    }

    const ip = getClientIp(req);
    const now = Date.now();
    const bucket = this.failedByIp.get(ip);
    if (bucket && bucket.resetAt > now && bucket.count >= MAX_FAILED_ATTEMPTS) {
      const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: `密钥尝试失败次数过多，请 ${Math.ceil(retryAfterSec / 60)} 分钟后再试`,
        code: 'RATE_LIMITED',
      });
      return;
    }

    const key = String(req.body?.key || req.body?.accessKey || '').trim();
    if (!this.verifyKey(key)) {
      const nextBucket: FailedAttemptBucket =
        bucket && bucket.resetAt > now
          ? { count: bucket.count + 1, resetAt: bucket.resetAt }
          : { count: 1, resetAt: now + LOGIN_WINDOW_MS };
      this.failedByIp.set(ip, nextBucket);
      res.status(401).json({
        error: '访问密钥不正确，请检查后重试',
        code: 'INVALID_ACCESS_KEY',
      });
      return;
    }

    // Clear failed counter on success
    this.failedByIp.delete(ip);

    const expiresAt = now + SESSION_TTL_MS;
    const token = this.signSessionToken(expiresAt);
    const secure = isSecureRequest(req);
    const cookieParts = [
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    ];
    if (secure) cookieParts.push('Secure');
    res.setHeader('Set-Cookie', cookieParts.join('; '));

    res.json({
      ok: true,
      protected: true,
      authenticated: true,
      expiresAt: new Date(expiresAt).toISOString(),
    });
  };

  public handleLogout = (req: Request, res: Response): void => {
    const secure = isSecureRequest(req);
    const cookieParts = [
      `${SESSION_COOKIE_NAME}=`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      'Max-Age=0',
    ];
    if (secure) cookieParts.push('Secure');
    res.setHeader('Set-Cookie', cookieParts.join('; '));
    res.json({ ok: true, protected: this.isProtected(), authenticated: !this.isProtected() });
  };
}
