import type { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { db } from './db.ts';
import { hashToken } from './crypto.ts';

export interface AuthUser {
  id: number;
  role: 'student' | 'admin';
  full_name: string;
  email: string;
  phone: string;
  account_status: 'unpaid' | 'payment_submitted' | 'pending_verification' | 'approved' | 'rejected' | 'suspended';
  registration_id: string | null;
  referral_code: string | null;
  intended_university: string;
  intended_course: string;
  subjects_json: string;
  totp_enabled: number;
  session_token_hash: string;
  totp_verified: number;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
    }
  }
}

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait a few minutes and try again.' },
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Request limit exceeded. Please slow down and try again shortly.' },
});

export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many upload attempts. Please wait before submitting again.' },
});

export function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length >= 20 ? token : null;
}

export function loadSessionUser(req: Request): AuthUser | null {
  const token = extractBearer(req);
  if (!token) return null;
  const tokenHash = hashToken(token);

  const row = db
    .prepare(
      `SELECT
        u.id, u.role, u.full_name, u.email, u.phone, u.account_status,
        u.registration_id, u.referral_code, u.intended_university,
        u.intended_course, u.subjects_json, u.totp_enabled,
        s.token_hash AS session_token_hash, s.totp_verified, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as (AuthUser & { expires_at: string }) | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
    return null;
  }
  return row;
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = loadSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  if (user.account_status === 'suspended' && user.role === 'student') {
    res.status(403).json({ error: 'Your account has been suspended. Please contact support via WhatsApp or email.' });
    return;
  }
  req.authUser = user;
  next();
}

export function requireApprovedStudent(req: Request, res: Response, next: NextFunction) {
  const user = loadSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  if (user.role !== 'student') {
    res.status(403).json({ error: 'This feature is reserved for verified student accounts.' });
    return;
  }
  if (user.account_status === 'suspended') {
    res.status(403).json({ error: 'Your account is suspended. Contact the administrator for assistance.' });
    return;
  }
  if (user.account_status !== 'approved') {
    res.status(403).json({
      error: 'Premium access requires verified ₦2,000 registration payment.',
      account_status: user.account_status,
      code: 'PAYMENT_REQUIRED',
    });
    return;
  }
  req.authUser = user;
  next();
}

export function requireAdmin(allowPending2fa = false) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = loadSessionUser(req);
    if (!user) {
      res.status(401).json({ error: 'Administrator authentication required.' });
      return;
    }
    if (user.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    if (!allowPending2fa && user.totp_enabled === 1 && user.totp_verified !== 1) {
      res.status(403).json({
        error: 'Two-factor authentication verification required.',
        code: 'TOTP_REQUIRED',
      });
      return;
    }
    req.authUser = user;
    next();
  };
}

export function sanitizeUser(user: AuthUser) {
  let subjects: string[] = [];
  try {
    const parsed = JSON.parse(user.subjects_json || '[]');
    if (Array.isArray(parsed)) subjects = parsed.map(String);
  } catch {
    subjects = [];
  }
  return {
    id: user.id,
    role: user.role,
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    account_status: user.account_status,
    registration_id: user.registration_id,
    referral_code: user.referral_code,
    intended_university: user.intended_university,
    intended_course: user.intended_course,
    subjects,
    totp_enabled: Boolean(user.totp_enabled),
    totp_verified: Boolean(user.totp_verified),
  };
}

export function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}
