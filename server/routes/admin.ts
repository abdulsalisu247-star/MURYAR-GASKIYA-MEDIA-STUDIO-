import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import ExcelJS from 'exceljs';
import { db, getConfigMap, logAudit } from '../db.ts';
import { DATA_DIR } from '../config.ts';
import { generateReferralCode } from '../crypto.ts';
import { getClientIp, requireAdmin } from '../middleware.ts';

export const adminRouter = Router();

const bulkUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

// Protect EVERY route in adminRouter with strict admin role + verified 2FA check
adminRouter.use(requireAdmin(false));

// ---------- A. DASHBOARD OVERVIEW ----------
adminRouter.get('/overview', (_req, res) => {
  const totalStudents = (db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'student'`).get() as { cnt: number }).cnt;
  const approvedStudents = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'student' AND account_status = 'approved'`).get() as { cnt: number }
  ).cnt;
  const pendingPayments = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM payments WHERE status IN ('pending_verification', 'payment_submitted')`).get() as { cnt: number }
  ).cnt;
  const rejectedPayments = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM payments WHERE status = 'rejected'`).get() as { cnt: number }
  ).cnt;
  const suspendedAccounts = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'student' AND account_status = 'suspended'`).get() as { cnt: number }
  ).cnt;
  const totalRevenue = (
    db.prepare(`SELECT COALESCE(SUM(amount_ngn), 0) AS total FROM payments WHERE status = 'approved'`).get() as { total: number }
  ).total;
  const totalExams = (db.prepare(`SELECT COUNT(*) AS cnt FROM exams`).get() as { cnt: number }).cnt;
  const activeStudents = (
    db.prepare(
      `SELECT COUNT(DISTINCT student_id) AS cnt FROM exams
       WHERE created_at >= datetime('now', '-30 days')`
    ).get() as { cnt: number }
  ).cnt;
  const fraudAlertsOpen = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM fraud_alerts WHERE status IN ('open', 'investigating')`).get() as { cnt: number }
  ).cnt;
  const totalQuestions = (db.prepare(`SELECT COUNT(*) AS cnt FROM questions`).get() as { cnt: number }).cnt;
  const pendingWithdrawals = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM withdrawals WHERE status = 'pending'`).get() as { cnt: number }
  ).cnt;

  const subjectCounts = db
    .prepare(
      `SELECT s.id, s.code, s.name, COUNT(q.id) AS total_questions,
        SUM(CASE WHEN q.source_type = 'verified_past' THEN 1 ELSE 0 END) AS verified_past,
        SUM(CASE WHEN q.source_type = 'original_practice' THEN 1 ELSE 0 END) AS original_practice
       FROM subjects s
       LEFT JOIN questions q ON q.subject_id = s.id
       GROUP BY s.id
       ORDER BY s.display_order ASC`
    )
    .all();

  const recentAudit = db
    .prepare(
      `SELECT a.id, a.actor_role, a.action, a.entity_type, a.entity_id, a.ip_address, a.created_at,
        u.full_name AS actor_name
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_id
       ORDER BY a.id DESC LIMIT 12`
    )
    .all();

  res.json({
    metrics: {
      totalStudents,
      approvedStudents,
      pendingPayments,
      rejectedPayments,
      suspendedAccounts,
      totalRevenue,
      totalExams,
      activeStudents,
      fraudAlertsOpen,
      totalQuestions,
      pendingWithdrawals,
    },
    subjectCounts,
    recentAudit,
  });
});

// ---------- B. PAYMENT VERIFICATION ----------
adminRouter.get('/payments', (req, res) => {
  const status = String(req.query.status || '').trim();
  const params: unknown[] = [];
  let where = '';
  if (['pending_verification', 'payment_submitted', 'approved', 'rejected'].includes(status)) {
    where = 'WHERE p.status = ?';
    params.push(status);
  }

  const rows = db
    .prepare(
      `SELECT p.*,
        u.full_name AS student_name, u.email AS student_email, u.phone AS student_phone,
        u.intended_university, u.intended_course, u.account_status AS student_status,
        u.registration_id,
        (SELECT COUNT(*) FROM payments p2 WHERE UPPER(p2.transaction_reference) = UPPER(p.transaction_reference) AND p2.id != p.id) AS duplicate_ref_count,
        (SELECT COUNT(*) FROM payments p3 WHERE p3.receipt_sha256 = p.receipt_sha256 AND p3.id != p.id) AS duplicate_receipt_count
       FROM payments p
       JOIN users u ON u.id = p.student_id
       ${where}
       ORDER BY
         CASE p.status WHEN 'pending_verification' THEN 0 WHEN 'payment_submitted' THEN 1 WHEN 'rejected' THEN 2 ELSE 3 END,
         p.id DESC`
    )
    .all(...params);

  res.json({ payments: rows });
});

adminRouter.post('/payments/:id/approve', (req, res) => {
  const admin = req.authUser!;
  const paymentId = Number(req.params.id);
  const notes = String(req.body?.admin_notes || 'Payment verified against OPay statement.').trim();
  const ip = getClientIp(req);

  const tx = db.transaction(() => {
    const payment = db.prepare(`SELECT * FROM payments WHERE id = ?`).get(paymentId) as any;
    if (!payment) throw new Error('Payment submission not found.');
    if (payment.status === 'approved') throw new Error('This payment has already been approved.');

    const student = db.prepare(`SELECT * FROM users WHERE id = ?`).get(payment.student_id) as any;
    if (!student) throw new Error('Associated student account not found.');

    db.prepare(
      `UPDATE payments
       SET status = 'approved', admin_notes = ?, verified_by = ?, verified_at = datetime('now')
       WHERE id = ?`
    ).run(notes, admin.id, paymentId);

    // Generate unique Registration ID & Referral Code if not already assigned
    let regId = student.registration_id;
    if (!regId) {
      const year = new Date().getFullYear();
      const seq = (
        db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE registration_id IS NOT NULL`).get() as { cnt: number }
      ).cnt + 1;
      regId = `MGJ-${year}-${String(seq).padStart(4, '0')}`;
    }

    let refCode = student.referral_code;
    if (!refCode) {
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidate = generateReferralCode(student.full_name);
        const exists = db.prepare(`SELECT id FROM users WHERE referral_code = ?`).get(candidate);
        if (!exists) {
          refCode = candidate;
          break;
        }
      }
    }

    db.prepare(
      `UPDATE users
       SET account_status = 'approved', registration_id = ?, referral_code = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(regId, refCode, student.id);

    // Process Referral Reward safely (no self-referrals, no double credits)
    const referral = db
      .prepare(`SELECT * FROM referrals WHERE referred_student_id = ?`)
      .get(student.id) as any;

    if (referral && referral.referrer_id !== student.id && referral.reward_status === 'unearned') {
      const cfg = getConfigMap();
      const rewardAmount = Number(cfg.referral_reward_ngn || 500);
      if (referral.status === 'flagged' || referral.status === 'blocked') {
        // Hold reward pending fraud investigation
        db.prepare(
          `UPDATE referrals SET reward_amount_ngn = ?, reward_status = 'pending', updated_at = datetime('now') WHERE id = ?`
        ).run(rewardAmount, referral.id);
      } else {
        db.prepare(
          `UPDATE referrals
           SET status = 'rewarded', reward_amount_ngn = ?, reward_status = 'credited', updated_at = datetime('now')
           WHERE id = ?`
        ).run(rewardAmount, referral.id);
      }
    }

    logAudit({
      actorId: admin.id,
      actorRole: 'admin',
      action: 'payment_approved',
      entityType: 'payment',
      entityId: paymentId,
      details: { student_id: student.id, registration_id: regId, referral_code: refCode, notes },
      ipAddress: ip,
    });

    return { regId, refCode };
  });

  try {
    const result = tx();
    res.json({ ok: true, ...result, message: 'Payment approved and student premium account activated.' });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Approval failed.' });
  }
});

adminRouter.post('/payments/:id/reject', (req, res) => {
  const admin = req.authUser!;
  const paymentId = Number(req.params.id);
  const notes = String(req.body?.admin_notes || '').trim();
  if (notes.length < 3) {
    res.status(400).json({ error: 'Please include a clear verification note explaining why the payment was rejected.' });
    return;
  }

  const payment = db.prepare(`SELECT * FROM payments WHERE id = ?`).get(paymentId) as any;
  if (!payment) {
    res.status(404).json({ error: 'Payment submission not found.' });
    return;
  }
  if (payment.status === 'approved') {
    res.status(400).json({ error: 'Approved payments cannot be rejected directly.' });
    return;
  }

  db.transaction(() => {
    db.prepare(
      `UPDATE payments
       SET status = 'rejected', admin_notes = ?, verified_by = ?, verified_at = datetime('now')
       WHERE id = ?`
    ).run(notes, admin.id, paymentId);

    db.prepare(
      `UPDATE users SET account_status = 'rejected', updated_at = datetime('now') WHERE id = ? AND account_status != 'approved'`
    ).run(payment.student_id);

    logAudit({
      actorId: admin.id,
      actorRole: 'admin',
      action: 'payment_rejected',
      entityType: 'payment',
      entityId: paymentId,
      details: { student_id: payment.student_id, notes },
      ipAddress: getClientIp(req),
    });
  })();

  res.json({ ok: true, message: 'Payment rejected. Student has been notified via their portal status.' });
});

// ---------- C. STUDENT MANAGEMENT ----------
adminRouter.get('/students', (req, res) => {
  const search = String(req.query.search || '').trim();
  const status = String(req.query.status || '').trim();
  const params: unknown[] = [];
  const clauses: string[] = [`u.role = 'student'`];

  if (search) {
    const like = `%${search}%`;
    clauses.push(`(u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR COALESCE(u.registration_id,'') LIKE ? OR COALESCE(u.referral_code,'') LIKE ?)`);
    params.push(like, like, like, like, like);
  }
  if (['unpaid', 'payment_submitted', 'pending_verification', 'approved', 'rejected', 'suspended'].includes(status)) {
    clauses.push(`u.account_status = ?`);
    params.push(status);
  }

  const rows = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.phone, u.intended_university, u.intended_course,
        u.subjects_json, u.account_status, u.registration_id, u.referral_code,
        u.referred_by_code, u.last_login_at, u.created_at,
        (SELECT COUNT(*) FROM exams e WHERE e.student_id = u.id) AS exam_count,
        (SELECT MAX(total_score) FROM exams e WHERE e.student_id = u.id AND e.exam_type = 'full_mock' AND e.status != 'in_progress') AS best_mock_score,
        (SELECT status FROM payments p WHERE p.student_id = u.id ORDER BY p.id DESC LIMIT 1) AS latest_payment_status
       FROM users u
       WHERE ${clauses.join(' AND ')}
       ORDER BY u.id DESC
       LIMIT 200`
    )
    .all(...params);

  res.json({ students: rows });
});

adminRouter.get('/students/:id', (req, res) => {
  const id = Number(req.params.id);
  const student = db
    .prepare(
      `SELECT id, full_name, email, phone, intended_university, intended_course,
        subjects_json, account_status, registration_id, referral_code, referred_by_code,
        last_login_at, created_at
       FROM users WHERE id = ? AND role = 'student'`
    )
    .get(id);
  if (!student) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  const payments = db.prepare(`SELECT * FROM payments WHERE student_id = ? ORDER BY id DESC`).all(id);
  const exams = db
    .prepare(`SELECT id, exam_type, total_questions, total_score, max_score, status, subject_scores_json, submitted_at, created_at FROM exams WHERE student_id = ? ORDER BY id DESC`)
    .all(id)
    .map((e: any) => ({ ...e, subject_scores: JSON.parse(e.subject_scores_json || '[]') }));
  res.json({ student, payments, exams });
});

adminRouter.post('/students/:id/status', (req, res) => {
  const admin = req.authUser!;
  const id = Number(req.params.id);
  const action = String(req.body?.action || '');
  const reason = String(req.body?.reason || '').trim();

  const student = db.prepare(`SELECT id, account_status FROM users WHERE id = ? AND role = 'student'`).get(id) as
    | { id: number; account_status: string }
    | undefined;
  if (!student) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  let nextStatus = student.account_status;
  if (action === 'suspend') {
    nextStatus = 'suspended';
    // Revoke active sessions immediately
    db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(id);
  } else if (action === 'reactivate') {
    const hasApprovedPayment = db
      .prepare(`SELECT id FROM payments WHERE student_id = ? AND status = 'approved' LIMIT 1`)
      .get(id);
    nextStatus = hasApprovedPayment ? 'approved' : 'unpaid';
  } else {
    res.status(400).json({ error: 'Action must be "suspend" or "reactivate".' });
    return;
  }

  db.prepare(`UPDATE users SET account_status = ?, updated_at = datetime('now') WHERE id = ?`).run(nextStatus, id);

  logAudit({
    actorId: admin.id,
    actorRole: 'admin',
    action: `student_${action}`,
    entityType: 'user',
    entityId: id,
    details: { previous: student.account_status, next: nextStatus, reason },
    ipAddress: getClientIp(req),
  });

  res.json({ ok: true, account_status: nextStatus });
});

// ---------- D. QUESTION BANK MANAGEMENT ----------
adminRouter.get('/subjects', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT s.*, COUNT(q.id) AS question_count
       FROM subjects s LEFT JOIN questions q ON q.subject_id = s.id
       GROUP BY s.id ORDER BY s.display_order ASC`
    )
    .all();
  res.json({ subjects: rows });
});

adminRouter.get('/questions', (req, res) => {
  const subjectId = Number(req.query.subject_id || 0);
  const search = String(req.query.search || '').trim();
  const sourceType = String(req.query.source_type || '').trim();
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = 25;
  const offset = (page - 1) * limit;

  const clauses: string[] = [];
  const params: unknown[] = [];

  if (subjectId > 0) {
    clauses.push('q.subject_id = ?');
    params.push(subjectId);
  }
  if (sourceType === 'verified_past' || sourceType === 'original_practice') {
    clauses.push('q.source_type = ?');
    params.push(sourceType);
  }
  if (search) {
    clauses.push('(q.question_text LIKE ? OR q.topic LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const total = (db.prepare(`SELECT COUNT(*) AS cnt FROM questions q ${where}`).get(...params) as { cnt: number }).cnt;
  const rows = db
    .prepare(
      `SELECT q.*, s.name AS subject_name, s.code AS subject_code
       FROM questions q
       JOIN subjects s ON s.id = q.subject_id
       ${where}
       ORDER BY q.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  res.json({ questions: rows, total, page, totalPages: Math.ceil(total / limit) });
});

adminRouter.post('/questions', (req, res) => {
  const admin = req.authUser!;
  const {
    subject_id,
    topic,
    question_text,
    option_a,
    option_b,
    option_c,
    option_d,
    correct_option,
    explanation,
    source_type,
    exam_year,
    difficulty,
  } = req.body ?? {};

  const sid = Number(subject_id);
  const ans = String(correct_option || '').toUpperCase();
  const src = source_type === 'verified_past' ? 'verified_past' : 'original_practice';
  const diff = ['easy', 'medium', 'hard'].includes(difficulty) ? difficulty : 'medium';

  if (!sid || !question_text || !option_a || !option_b || !option_c || !option_d || !['A', 'B', 'C', 'D'].includes(ans)) {
    res.status(400).json({ error: 'All question fields, four options, and a valid correct option (A–D) are required.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO questions (
        subject_id, topic, question_text, option_a, option_b, option_c, option_d,
        correct_option, explanation, source_type, exam_year, difficulty, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      sid,
      String(topic || 'General').trim(),
      String(question_text).trim(),
      String(option_a).trim(),
      String(option_b).trim(),
      String(option_c).trim(),
      String(option_d).trim(),
      ans,
      String(explanation || '').trim(),
      src,
      exam_year ? Number(exam_year) : null,
      diff,
      admin.id
    );

  const qid = Number(info.lastInsertRowid);
  logAudit({
    actorId: admin.id,
    actorRole: 'admin',
    action: 'question_created',
    entityType: 'question',
    entityId: qid,
    details: { subject_id: sid, source_type: src },
    ipAddress: getClientIp(req),
  });

  res.status(201).json({ id: qid, message: 'Question added to the bank.' });
});

adminRouter.put('/questions/:id', (req, res) => {
  const admin = req.authUser!;
  const qid = Number(req.params.id);
  const {
    subject_id,
    topic,
    question_text,
    option_a,
    option_b,
    option_c,
    option_d,
    correct_option,
    explanation,
    source_type,
    exam_year,
    difficulty,
  } = req.body ?? {};

  const ans = String(correct_option || '').toUpperCase();
  if (!['A', 'B', 'C', 'D'].includes(ans)) {
    res.status(400).json({ error: 'Correct option must be A, B, C, or D.' });
    return;
  }

  db.prepare(
    `UPDATE questions
     SET subject_id = ?, topic = ?, question_text = ?,
       option_a = ?, option_b = ?, option_c = ?, option_d = ?,
       correct_option = ?, explanation = ?, source_type = ?,
       exam_year = ?, difficulty = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    Number(subject_id),
    String(topic || 'General').trim(),
    String(question_text).trim(),
    String(option_a).trim(),
    String(option_b).trim(),
    String(option_c).trim(),
    String(option_d).trim(),
    ans,
    String(explanation || '').trim(),
    source_type === 'verified_past' ? 'verified_past' : 'original_practice',
    exam_year ? Number(exam_year) : null,
    ['easy', 'medium', 'hard'].includes(difficulty) ? difficulty : 'medium',
    qid
  );

  logAudit({
    actorId: admin.id,
    actorRole: 'admin',
    action: 'question_updated',
    entityType: 'question',
    entityId: qid,
    ipAddress: getClientIp(req),
  });

  res.json({ ok: true, message: 'Question updated.' });
});

adminRouter.delete('/questions/:id', (req, res) => {
  const admin = req.authUser!;
  const qid = Number(req.params.id);
  db.prepare(`DELETE FROM questions WHERE id = ?`).run(qid);
  logAudit({
    actorId: admin.id,
    actorRole: 'admin',
    action: 'question_deleted',
    entityType: 'question',
    entityId: qid,
    ipAddress: getClientIp(req),
  });
  res.json({ ok: true, message: 'Question deleted.' });
});

// Bulk CSV / Excel (.xlsx) import
adminRouter.post('/questions/import', bulkUpload.single('file'), async (req, res) => {
  const admin = req.authUser!;
  if (!req.file) {
    res.status(400).json({ error: 'Please attach a CSV or Excel (.xlsx) file.' });
    return;
  }

  const ext = path.extname(req.file.originalname).toLowerCase();
  const subjects = db.prepare(`SELECT id, name, code FROM subjects`).all() as Array<{ id: number; name: string; code: string }>;
  const subjMap = new Map<string, number>();
  for (const s of subjects) {
    subjMap.set(s.name.toLowerCase(), s.id);
    subjMap.set(s.code.toLowerCase(), s.id);
  }

  const records: Array<Record<string, string>> = [];

  try {
    if (ext === '.csv') {
      const parsed = parse(req.file.buffer.toString('utf8'), {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      }) as Array<Record<string, string>>;
      records.push(...parsed);
    } else if (ext === '.xlsx') {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(req.file.buffer as any);
      const ws = wb.worksheets[0];
      if (!ws) {
        res.status(400).json({ error: 'Excel workbook contains no worksheets.' });
        return;
      }
      const headers: string[] = [];
      ws.getRow(1).eachCell((cell, colNumber) => {
        headers[colNumber] = String(cell.value || '').trim().toLowerCase();
      });
      ws.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const obj: Record<string, string> = {};
        row.eachCell((cell, colNumber) => {
          const h = headers[colNumber];
          if (h) obj[h] = String(cell.value ?? '').trim();
        });
        records.push(obj);
      });
    } else {
      res.status(400).json({ error: 'Supported import formats are .csv and .xlsx.' });
      return;
    }
  } catch (err: any) {
    res.status(400).json({ error: `Could not parse file: ${err.message}` });
    return;
  }

  const insertQ = db.prepare(
    `INSERT INTO questions (
      subject_id, topic, question_text, option_a, option_b, option_c, option_d,
      correct_option, explanation, source_type, exam_year, difficulty, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  let imported = 0;
  let skipped = 0;

  const tx = db.transaction(() => {
    for (const raw of records.slice(0, 1000)) {
      const row: Record<string, string> = {};
      for (const [k, v] of Object.entries(raw)) row[k.trim().toLowerCase()] = String(v ?? '').trim();

      const subjKey = (row.subject || row.subject_code || row.subject_name || '').toLowerCase();
      const sid = subjMap.get(subjKey) || Number(req.body?.default_subject_id || 0);
      const qText = row.question || row.question_text || '';
      const a = row.option_a || row.a || '';
      const b = row.option_b || row.b || '';
      const c = row.option_c || row.c || '';
      const d = row.option_d || row.d || '';
      const ans = (row.correct_option || row.answer || row.correct || '').toUpperCase();
      const src = row.source_type === 'verified_past' ? 'verified_past' : 'original_practice';
      const diff = ['easy', 'medium', 'hard'].includes((row.difficulty || '').toLowerCase())
        ? row.difficulty.toLowerCase()
        : 'medium';

      if (!sid || !qText || !a || !b || !c || !d || !['A', 'B', 'C', 'D'].includes(ans)) {
        skipped += 1;
        continue;
      }

      insertQ.run(
        sid,
        row.topic || 'General',
        qText,
        a,
        b,
        c,
        d,
        ans,
        row.explanation || '',
        src,
        row.exam_year ? Number(row.exam_year) : null,
        diff,
        admin.id
      );
      imported += 1;
    }
  });

  tx();

  logAudit({
    actorId: admin.id,
    actorRole: 'admin',
    action: 'questions_bulk_imported',
    entityType: 'question',
    details: { file: req.file.originalname, imported, skipped },
    ipAddress: getClientIp(req),
  });

  res.json({ ok: true, imported, skipped, message: `Imported ${imported} question(s). Skipped ${skipped} invalid row(s).` });
});

// ---------- E. REFERRALS & FRAUD ALERTS ----------
adminRouter.get('/referrals', (_req, res) => {
  const referrals = db
    .prepare(
      `SELECT r.*,
        ref.full_name AS referrer_name, ref.email AS referrer_email,
        rd.full_name AS referred_name, rd.email AS referred_email, rd.account_status AS referred_status
       FROM referrals r
       JOIN users ref ON ref.id = r.referrer_id
       JOIN users rd ON rd.id = r.referred_student_id
       ORDER BY r.id DESC LIMIT 200`
    )
    .all();

  const fraudAlerts = db
    .prepare(
      `SELECT fa.*,
        u1.full_name AS student_name, u1.email AS student_email,
        u2.full_name AS related_name, u2.email AS related_email
       FROM fraud_alerts fa
       LEFT JOIN users u1 ON u1.id = fa.student_id
       LEFT JOIN users u2 ON u2.id = fa.related_student_id
       ORDER BY CASE fa.status WHEN 'open' THEN 0 WHEN 'investigating' THEN 1 ELSE 2 END, fa.id DESC`
    )
    .all();

  res.json({ referrals, fraudAlerts });
});

adminRouter.post('/referrals/:id/action', (req, res) => {
  const admin = req.authUser!;
  const referralId = Number(req.params.id);
  const action = String(req.body?.action || '');
  const ref = db.prepare(`SELECT * FROM referrals WHERE id = ?`).get(referralId) as any;
  if (!ref) {
    res.status(404).json({ error: 'Referral record not found.' });
    return;
  }

  const cfg = getConfigMap();
  const reward = Number(cfg.referral_reward_ngn || 500);

  if (action === 'approve_reward') {
    if (ref.reward_status === 'credited' || ref.reward_status === 'paid') {
      res.status(400).json({ error: 'Reward already issued for this referral. Duplicate rewards are blocked.' });
      return;
    }
    db.prepare(
      `UPDATE referrals SET status = 'rewarded', reward_status = 'credited', reward_amount_ngn = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(reward, referralId);
  } else if (action === 'block') {
    db.prepare(
      `UPDATE referrals SET status = 'blocked', reward_status = 'void', updated_at = datetime('now') WHERE id = ?`
    ).run(referralId);
  } else {
    res.status(400).json({ error: 'Invalid referral action.' });
    return;
  }

  logAudit({
    actorId: admin.id,
    actorRole: 'admin',
    action: `referral_${action}`,
    entityType: 'referral',
    entityId: referralId,
    ipAddress: getClientIp(req),
  });

  res.json({ ok: true });
});

adminRouter.post('/fraud-alerts/:id/resolve', (req, res) => {
  const admin = req.authUser!;
  const alertId = Number(req.params.id);
  const status = ['investigating', 'resolved', 'dismissed'].includes(req.body?.status) ? req.body.status : 'resolved';
  const notes = String(req.body?.resolution_notes || '').trim();

  db.prepare(
    `UPDATE fraud_alerts
     SET status = ?, resolution_notes = ?, resolved_at = CASE WHEN ? IN ('resolved', 'dismissed') THEN datetime('now') ELSE NULL END
     WHERE id = ?`
  ).run(status, notes, status, alertId);

  logAudit({
    actorId: admin.id,
    actorRole: 'admin',
    action: 'fraud_alert_updated',
    entityType: 'fraud_alert',
    entityId: alertId,
    details: { status, notes },
    ipAddress: getClientIp(req),
  });

  res.json({ ok: true });
});

// ---------- F. WITHDRAWAL MANAGEMENT ----------
adminRouter.get('/withdrawals', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT w.*, u.full_name AS student_name, u.email AS student_email, u.phone AS student_phone, u.registration_id
       FROM withdrawals w
       JOIN users u ON u.id = w.student_id
       ORDER BY CASE w.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, w.id DESC`
    )
    .all();
  res.json({ withdrawals: rows });
});

adminRouter.post('/withdrawals/:id/action', (req, res) => {
  const admin = req.authUser!;
  const wid = Number(req.params.id);
  const action = String(req.body?.action || '');
  const notes = String(req.body?.admin_notes || '').trim();
  const payRef = String(req.body?.payment_reference || '').trim();

  const row = db.prepare(`SELECT * FROM withdrawals WHERE id = ?`).get(wid) as any;
  if (!row) {
    res.status(404).json({ error: 'Withdrawal request not found.' });
    return;
  }

  let nextStatus = row.status;
  if (action === 'approve') nextStatus = 'approved';
  else if (action === 'reject') nextStatus = 'rejected';
  else if (action === 'mark_paid') {
    if (!payRef) {
      res.status(400).json({ error: 'Provide the transfer reference when marking a payout as paid.' });
      return;
    }
    nextStatus = 'paid';
  } else {
    res.status(400).json({ error: 'Invalid withdrawal action.' });
    return;
  }

  db.prepare(
    `UPDATE withdrawals
     SET status = ?, admin_notes = ?, payment_reference = ?, processed_by = ?, processed_at = datetime('now')
     WHERE id = ?`
  ).run(nextStatus, notes, payRef || row.payment_reference, admin.id, wid);

  logAudit({
    actorId: admin.id,
    actorRole: 'admin',
    action: `withdrawal_${action}`,
    entityType: 'withdrawal',
    entityId: wid,
    details: { payment_reference: payRef, notes },
    ipAddress: getClientIp(req),
  });

  res.json({ ok: true, status: nextStatus });
});

// ---------- G. EXAM & PLATFORM CONFIG ----------
adminRouter.get('/config', (_req, res) => {
  res.json({ config: getConfigMap() });
});

adminRouter.put('/config', (req, res) => {
  const admin = req.authUser!;
  const updates = req.body?.config ?? {};
  const allowedKeys = [
    'exam_duration_minutes',
    'english_question_count',
    'other_subject_question_count',
    'max_score_per_subject',
    'practice_question_limit',
    'registration_fee_ngn',
    'referral_reward_ngn',
    'min_withdrawal_ngn',
  ];

  const stmt = db.prepare(`UPDATE config SET value = ?, updated_at = datetime('now') WHERE key = ?`);
  const tx = db.transaction(() => {
    for (const k of allowedKeys) {
      if (updates[k] !== undefined) {
        const val = Math.floor(Number(updates[k]));
        if (Number.isFinite(val) && val > 0) {
          stmt.run(String(val), k);
        }
      }
    }
  });
  tx();

  logAudit({
    actorId: admin.id,
    actorRole: 'admin',
    action: 'config_updated',
    entityType: 'config',
    details: updates,
    ipAddress: getClientIp(req),
  });

  res.json({ ok: true, config: getConfigMap() });
});

// ---------- H. AUDIT LOGS & DATABASE BACKUP ----------
adminRouter.get('/audit-logs', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT a.*, u.full_name AS actor_name, u.email AS actor_email
       FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
       ORDER BY a.id DESC LIMIT 200`
    )
    .all();
  res.json({ logs: rows });
});

adminRouter.get('/backup', async (req, res) => {
  const admin = req.authUser!;
  const backupFile = path.resolve(DATA_DIR, `backup_${Date.now()}.sqlite`);
  if (!backupFile.startsWith(DATA_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid backup path.' });
    return;
  }

  try {
    await db.backup(backupFile);
    logAudit({
      actorId: admin.id,
      actorRole: 'admin',
      action: 'database_backup_downloaded',
      entityType: 'system',
      ipAddress: getClientIp(req),
    });
    res.download(backupFile, `muryar_gaskiya_backup_${new Date().toISOString().slice(0, 10)}.sqlite`, () => {
      try {
        if (fs.existsSync(backupFile)) fs.unlinkSync(backupFile);
      } catch {
        // ignore cleanup error
      }
    });
  } catch (err) {
    console.error('Backup failed:', err);
    res.status(500).json({ error: 'Failed to create database backup.' });
  }
});
