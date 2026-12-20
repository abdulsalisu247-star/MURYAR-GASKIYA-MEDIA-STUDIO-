import { Router } from 'express';
import QRCode from 'qrcode';
import { db, getConfigMap, logAudit } from '../db.ts';
import { COURSE_RECOMMENDATIONS, NIGERIAN_UNIVERSITIES, OFFICIAL_BUSINESS } from '../config.ts';
import {
  buildOtpAuthUri,
  decryptSecret,
  encryptSecret,
  generateSessionToken,
  generateTotpSecret,
  hashPassword,
  hashToken,
  verifyPassword,
  verifyTotpCode,
} from '../crypto.ts';
import {
  authLimiter,
  getClientIp,
  loadSessionUser,
  requireAdmin,
  requireAuth,
  sanitizeUser,
} from '../middleware.ts';

export const authRouter = Router();

function createSession(userId: number, role: 'student' | 'admin', totpVerified: boolean, ip: string, ua: string): string {
  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, role, totp_verified, ip_address, user_agent, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(tokenHash, userId, role, totpVerified ? 1 : 0, ip, ua.slice(0, 250), expiresAt);
  return token;
}

// Public platform metadata (no sensitive data)
authRouter.get('/public/info', (_req, res) => {
  const cfg = getConfigMap();
  const subjects = db
    .prepare(
      `SELECT s.id, s.code, s.name, s.is_compulsory, s.description,
        COUNT(q.id) AS question_count
       FROM subjects s
       LEFT JOIN questions q ON q.subject_id = s.id
       GROUP BY s.id
       ORDER BY s.display_order ASC`
    )
    .all();

  const totalQuestions = (db.prepare(`SELECT COUNT(*) AS cnt FROM questions`).get() as { cnt: number }).cnt;
  const approvedStudents = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'student' AND account_status = 'approved'`).get() as { cnt: number }
  ).cnt;

  res.json({
    business: {
      businessName: cfg.business_name || OFFICIAL_BUSINESS.businessName,
      paymentMethod: cfg.payment_method || OFFICIAL_BUSINESS.paymentMethod,
      accountNumber: cfg.account_number || OFFICIAL_BUSINESS.accountNumber,
      accountName: cfg.account_name || OFFICIAL_BUSINESS.accountName,
      registrationFeeNgn: Number(cfg.registration_fee_ngn || OFFICIAL_BUSINESS.registrationFeeNgn),
      whatsappNumber: cfg.whatsapp_number || OFFICIAL_BUSINESS.whatsappNumber,
      whatsappLink: OFFICIAL_BUSINESS.whatsappLink,
      contactEmail: cfg.contact_email || OFFICIAL_BUSINESS.contactEmail,
      referralRewardNgn: Number(cfg.referral_reward_ngn || OFFICIAL_BUSINESS.referralRewardNgn),
      minWithdrawalNgn: Number(cfg.min_withdrawal_ngn || OFFICIAL_BUSINESS.minWithdrawalNgn),
    },
    examConfig: {
      durationMinutes: Number(cfg.exam_duration_minutes || 120),
      englishQuestionCount: Number(cfg.english_question_count || 60),
      otherSubjectQuestionCount: Number(cfg.other_subject_question_count || 40),
      maxScorePerSubject: Number(cfg.max_score_per_subject || 100),
      practiceQuestionLimit: Number(cfg.practice_question_limit || 100),
      totalQuestions:
        Number(cfg.english_question_count || 60) + Number(cfg.other_subject_question_count || 40) * 3,
      maxTotalScore: Number(cfg.max_score_per_subject || 100) * 4,
    },
    stats: {
      totalQuestions,
      approvedStudents,
      activeSubjectBanks: (subjects as Array<{ question_count: number }>).filter((s) => s.question_count >= 100).length,
    },
    subjects,
    courseRecommendations: COURSE_RECOMMENDATIONS,
    universities: NIGERIAN_UNIVERSITIES,
  });
});

// Student Registration
authRouter.post('/auth/register', authLimiter, (req, res) => {
  const {
    full_name,
    email,
    phone,
    password,
    intended_university,
    intended_course,
    subjects,
    referral_code,
    device_fingerprint,
  } = req.body ?? {};

  const cleanName = String(full_name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = String(phone || '').trim().replace(/\s+/g, '');
  const rawPass = String(password || '');
  const cleanUni = String(intended_university || '').trim();
  const cleanCourse = String(intended_course || '').trim();
  const refCode = String(referral_code || '').trim().toUpperCase();
  const deviceFp = String(device_fingerprint || '').trim().slice(0, 128);
  const ip = getClientIp(req);

  if (cleanName.length < 3 || cleanName.length > 100) {
    res.status(400).json({ error: 'Please enter your full name (at least 3 characters).' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!/^[+\d]{10,15}$/.test(cleanPhone)) {
    res.status(400).json({ error: 'Please enter a valid Nigerian phone number (e.g. 08012345678).' });
    return;
  }
  if (rawPass.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }
  if (!cleanUni || !cleanCourse) {
    res.status(400).json({ error: 'Please specify your intended university and course of study.' });
    return;
  }

  let selectedSubjects: string[] = Array.isArray(subjects) ? subjects.map((s) => String(s).trim()).filter(Boolean) : [];
  if (!selectedSubjects.includes('Use of English')) {
    selectedSubjects = ['Use of English', ...selectedSubjects];
  }
  selectedSubjects = Array.from(new Set(selectedSubjects));
  if (selectedSubjects.length !== 4) {
    res.status(400).json({ error: 'Select Use of English plus exactly 3 additional UTME subjects (4 total).' });
    return;
  }

  // Ensure all chosen subjects exist
  const validSubjects = db
    .prepare(`SELECT name FROM subjects WHERE name IN (${selectedSubjects.map(() => '?').join(',')})`)
    .all(...selectedSubjects) as Array<{ name: string }>;
  if (validSubjects.length !== 4) {
    res.status(400).json({ error: 'One or more selected UTME subjects are invalid.' });
    return;
  }

  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(cleanEmail) as { id: number } | undefined;
  if (existing) {
    res.status(409).json({ error: 'An account with this email address already exists. Please sign in.' });
    return;
  }

  // Anti-fraud check for duplicate phone
  const phoneDup = db
    .prepare(`SELECT id, full_name FROM users WHERE role = 'student' AND phone = ?`)
    .get(cleanPhone) as { id: number; full_name: string } | undefined;

  // Validate referral code (prevent self-referral and invalid codes)
  let referrer: { id: number; email: string; phone: string; device_fingerprint: string | null; ip_address: string | null } | undefined;
  if (refCode) {
    referrer = db
      .prepare(
        `SELECT id, email, phone, device_fingerprint, ip_address FROM users
         WHERE role = 'student' AND referral_code = ? AND account_status = 'approved'`
      )
      .get(refCode) as typeof referrer;
    if (referrer && (referrer.email.toLowerCase() === cleanEmail || referrer.phone === cleanPhone)) {
      res.status(400).json({ error: 'Self-referrals are not permitted.' });
      return;
    }
  }

  const passwordHash = hashPassword(rawPass);

  const registerTx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO users (
          role, full_name, email, phone, password_hash,
          intended_university, intended_course, subjects_json,
          account_status, referred_by_code, device_fingerprint, ip_address, last_login_at
        ) VALUES ('student', ?, ?, ?, ?, ?, ?, ?, 'unpaid', ?, ?, ?, datetime('now'))`
      )
      .run(
        cleanName,
        cleanEmail,
        cleanPhone,
        passwordHash,
        cleanUni,
        cleanCourse,
        JSON.stringify(selectedSubjects),
        referrer ? refCode : null,
        deviceFp || null,
        ip
      );

    const newUserId = Number(info.lastInsertRowid);

    if (phoneDup) {
      db.prepare(
        `INSERT INTO fraud_alerts (alert_type, severity, student_id, related_student_id, description)
         VALUES ('duplicate_phone', 'medium', ?, ?, ?)`
      ).run(
        newUserId,
        phoneDup.id,
        `Phone number ${cleanPhone} matches an existing student account (${phoneDup.full_name}). Flagged for review.`
      );
    }

    if (referrer) {
      let suspiciousReason: string | null = null;
      if (deviceFp && referrer.device_fingerprint && referrer.device_fingerprint === deviceFp) {
        suspiciousReason = 'Same browser device signature observed as referrer; flagged for manual investigation (not automatically rejected).';
      } else if (ip && ip !== 'unknown' && referrer.ip_address && referrer.ip_address === ip) {
        suspiciousReason = 'Shared IP address observed with referrer; flagged for manual review.';
      }

      db.prepare(
        `INSERT INTO referrals (referrer_id, referred_student_id, referral_code, status, reward_status, fraud_reason)
         VALUES (?, ?, ?, ?, 'unearned', ?)`
      ).run(referrer.id, newUserId, refCode, suspiciousReason ? 'flagged' : 'pending', suspiciousReason);

      if (suspiciousReason) {
        db.prepare(
          `INSERT INTO fraud_alerts (alert_type, severity, student_id, related_student_id, description)
           VALUES ('referral_pattern', 'medium', ?, ?, ?)`
        ).run(newUserId, referrer.id, suspiciousReason);
      }
    }

    logAudit({
      actorId: newUserId,
      actorRole: 'student',
      action: 'student_registered',
      entityType: 'user',
      entityId: newUserId,
      details: { email: cleanEmail, intended_course: cleanCourse, referred: Boolean(referrer) },
      ipAddress: ip,
    });

    return newUserId;
  });

  const userId = registerTx();
  const token = createSession(userId, 'student', true, ip, String(req.headers['user-agent'] || ''));
  const userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId) as any;

  res.status(201).json({
    token,
    user: sanitizeUser({ ...userRow, session_token_hash: '', totp_verified: 1 }),
    message: 'Registration successful. Please complete the ₦2,000 OPay payment to unlock premium CBT access.',
  });
});

// Student Login
authRouter.post('/auth/login', authLimiter, (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const ip = getClientIp(req);

  if (!email || !password) {
    res.status(400).json({ error: 'Email address and password are required.' });
    return;
  }

  const user = db.prepare(`SELECT * FROM users WHERE email = ? AND role = 'student'`).get(email) as any;
  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email address or password.' });
    return;
  }

  if (user.account_status === 'suspended') {
    res.status(403).json({ error: 'Your account has been suspended. Contact the administrator for support.' });
    return;
  }

  db.prepare(`UPDATE users SET last_login_at = datetime('now'), ip_address = ? WHERE id = ?`).run(ip, user.id);
  const token = createSession(user.id, 'student', true, ip, String(req.headers['user-agent'] || ''));

  logAudit({
    actorId: user.id,
    actorRole: 'student',
    action: 'student_login',
    entityType: 'user',
    entityId: user.id,
    ipAddress: ip,
  });

  res.json({
    token,
    user: sanitizeUser({ ...user, session_token_hash: '', totp_verified: 1 }),
  });
});

// Current authenticated session profile
authRouter.get('/auth/me', requireAuth, (req, res) => {
  const user = req.authUser!;
  const latestPayment =
    user.role === 'student'
      ? db
          .prepare(
            `SELECT id, amount_ngn, sender_name, transaction_reference, payment_date, status, admin_notes, verified_at, created_at
             FROM payments WHERE student_id = ? ORDER BY id DESC LIMIT 1`
          )
          .get(user.id)
      : null;

  res.json({
    user: sanitizeUser(user),
    latestPayment,
  });
});

authRouter.post('/auth/logout', (req, res) => {
  const user = loadSessionUser(req);
  if (user) {
    db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(user.session_token_hash);
  }
  res.json({ ok: true });
});

// ---------- SEPARATE ADMINISTRATOR AUTH PORTAL ----------

authRouter.get('/admin/auth/status', (_req, res) => {
  const adminCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'`).get() as { cnt: number }).cnt;
  const envConfigured = Boolean(process.env.ADMIN_BOOTSTRAP_EMAIL?.trim() && process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim());
  res.json({
    adminExists: adminCount > 0,
    bootstrapAvailable: adminCount === 0 && !envConfigured,
  });
});

// One-time first-run administrator setup (locks itself permanently once claimed or when env secret is set)
authRouter.post('/admin/auth/bootstrap', authLimiter, (req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_BOOTSTRAP_EMAIL?.trim() && process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim());
  const adminCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'`).get() as { cnt: number }).cnt;

  if (envConfigured || adminCount > 0) {
    res.status(403).json({ error: 'Administrator setup is locked. Please use the administrator sign-in form.' });
    return;
  }

  const fullName = String(req.body?.full_name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const phone = String(req.body?.phone || OFFICIAL_BUSINESS.whatsappNumber).trim();

  if (fullName.length < 3) {
    res.status(400).json({ error: 'Please provide the administrator full name.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid administrator email address.' });
    return;
  }
  if (password.length < 10) {
    res.status(400).json({ error: 'Administrator password must be at least 10 characters long.' });
    return;
  }

  const emailTaken = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email) as { id: number } | undefined;
  if (emailTaken) {
    res.status(409).json({ error: 'That email address is already registered to a student account.' });
    return;
  }

  const ip = getClientIp(req);
  const info = db
    .prepare(
      `INSERT INTO users (role, full_name, email, phone, password_hash, account_status, last_login_at, ip_address)
       VALUES ('admin', ?, ?, ?, ?, 'approved', datetime('now'), ?)`
    )
    .run(fullName, email, phone, hashPassword(password), ip);

  const adminId = Number(info.lastInsertRowid);
  const token = createSession(adminId, 'admin', true, ip, String(req.headers['user-agent'] || ''));

  logAudit({
    actorId: adminId,
    actorRole: 'admin',
    action: 'admin_bootstrapped',
    entityType: 'user',
    entityId: adminId,
    details: { email },
    ipAddress: ip,
  });

  const admin = db.prepare(`SELECT * FROM users WHERE id = ?`).get(adminId) as any;
  res.status(201).json({
    token,
    user: sanitizeUser({ ...admin, session_token_hash: '', totp_verified: 1 }),
  });
});

// Admin Login (checks password, enforces 2FA challenge if enabled)
authRouter.post('/admin/auth/login', authLimiter, (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const ip = getClientIp(req);

  if (!email || !password) {
    res.status(400).json({ error: 'Administrator email and password are required.' });
    return;
  }

  const admin = db.prepare(`SELECT * FROM users WHERE email = ? AND role = 'admin'`).get(email) as any;
  if (!admin || !verifyPassword(password, admin.password_hash)) {
    res.status(401).json({ error: 'Invalid administrator credentials.' });
    return;
  }

  const requires2fa = admin.totp_enabled === 1;
  db.prepare(`UPDATE users SET last_login_at = datetime('now'), ip_address = ? WHERE id = ?`).run(ip, admin.id);
  const token = createSession(admin.id, 'admin', !requires2fa, ip, String(req.headers['user-agent'] || ''));

  logAudit({
    actorId: admin.id,
    actorRole: 'admin',
    action: requires2fa ? 'admin_login_password_verified_awaiting_2fa' : 'admin_login_success',
    entityType: 'user',
    entityId: admin.id,
    ipAddress: ip,
  });

  res.json({
    token,
    requires2fa,
    user: sanitizeUser({ ...admin, session_token_hash: '', totp_verified: requires2fa ? 0 : 1 }),
  });
});

// Admin 2FA Setup (generates secret + QR code)
authRouter.post('/admin/auth/2fa/setup', requireAdmin(false), async (req, res) => {
  try {
    const admin = req.authUser!;
    const secret = generateTotpSecret(20);
    const enc = encryptSecret(secret);
    db.prepare(`UPDATE users SET totp_secret_enc = ?, updated_at = datetime('now') WHERE id = ?`).run(enc, admin.id);

    const uri = buildOtpAuthUri(admin.email, 'Muryar Gaskiya Admin', secret);
    const qrDataUrl = await QRCode.toDataURL(uri, { margin: 2, width: 220 });

    res.json({ secret, qrDataUrl, otpauthUri: uri });
  } catch (err) {
    console.error('2FA setup failed:', err);
    res.status(500).json({ error: 'Failed to generate two-factor setup key.' });
  }
});

// Admin 2FA Confirmation (enables TOTP)
authRouter.post('/admin/auth/2fa/confirm', authLimiter, requireAdmin(false), (req, res) => {
  const admin = req.authUser!;
  const code = String(req.body?.code || '').trim();
  const row = db.prepare(`SELECT totp_secret_enc FROM users WHERE id = ?`).get(admin.id) as { totp_secret_enc: string | null } | undefined;
  if (!row?.totp_secret_enc) {
    res.status(400).json({ error: 'Please generate a 2FA setup key first.' });
    return;
  }
  const secret = decryptSecret(row.totp_secret_enc);
  if (!secret || !verifyTotpCode(secret, code)) {
    res.status(400).json({ error: 'Invalid 6-digit verification code. Check your authenticator app time and try again.' });
    return;
  }
  db.prepare(`UPDATE users SET totp_enabled = 1, updated_at = datetime('now') WHERE id = ?`).run(admin.id);
  db.prepare(`UPDATE sessions SET totp_verified = 1 WHERE token_hash = ?`).run(admin.session_token_hash);

  logAudit({
    actorId: admin.id,
    actorRole: 'admin',
    action: 'admin_2fa_enabled',
    entityType: 'user',
    entityId: admin.id,
    ipAddress: getClientIp(req),
  });

  res.json({ ok: true, message: 'Two-factor authentication is now enabled for your administrator account.' });
});

// Admin 2FA Disable (requires current valid 6-digit code)
authRouter.post('/admin/auth/2fa/disable', authLimiter, requireAdmin(false), (req, res) => {
  const admin = req.authUser!;
  const code = String(req.body?.code || '').trim();
  const row = db.prepare(`SELECT totp_secret_enc FROM users WHERE id = ?`).get(admin.id) as { totp_secret_enc: string | null } | undefined;
  const secret = row?.totp_secret_enc ? decryptSecret(row.totp_secret_enc) : null;
  if (!secret || !verifyTotpCode(secret, code)) {
    res.status(400).json({ error: 'Invalid 6-digit code. Cannot disable 2FA.' });
    return;
  }
  db.prepare(`UPDATE users SET totp_enabled = 0, totp_secret_enc = NULL, updated_at = datetime('now') WHERE id = ?`).run(admin.id);

  logAudit({
    actorId: admin.id,
    actorRole: 'admin',
    action: 'admin_2fa_disabled',
    entityType: 'user',
    entityId: admin.id,
    ipAddress: getClientIp(req),
  });

  res.json({ ok: true, message: 'Two-factor authentication disabled.' });
});

// Admin 2FA Login Step Verification
authRouter.post('/admin/auth/2fa/verify', authLimiter, requireAdmin(true), (req, res) => {
  const admin = req.authUser!;
  const code = String(req.body?.code || '').trim();
  const row = db.prepare(`SELECT totp_secret_enc FROM users WHERE id = ?`).get(admin.id) as { totp_secret_enc: string | null } | undefined;
  const secret = row?.totp_secret_enc ? decryptSecret(row.totp_secret_enc) : null;
  if (!secret || !verifyTotpCode(secret, code)) {
    res.status(401).json({ error: 'Invalid 6-digit authenticator code.' });
    return;
  }
  db.prepare(`UPDATE sessions SET totp_verified = 1 WHERE token_hash = ?`).run(admin.session_token_hash);

  logAudit({
    actorId: admin.id,
    actorRole: 'admin',
    action: 'admin_2fa_verified',
    entityType: 'user',
    entityId: admin.id,
    ipAddress: getClientIp(req),
  });

  res.json({
    ok: true,
    user: sanitizeUser({ ...admin, totp_verified: 1 }),
  });
});
