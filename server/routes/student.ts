import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { db, getConfigMap, logAudit } from '../db.ts';
import { UPLOAD_DIR } from '../config.ts';
import { safeFileName, sha256Buffer } from '../crypto.ts';
import { getClientIp, requireApprovedStudent, requireAuth, uploadLimiter } from '../middleware.ts';

export const studentRouter = Router();

const ALLOWED_RECEIPT_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'application/pdf': '.pdf',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_RECEIPT_MIMES[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, or PDF payment receipts (max 5 MB) are accepted.'));
    }
  },
});

// Helper to verify magic bytes for uploaded receipts
function verifyMagicBytes(buffer: Buffer, mime: string): boolean {
  if (buffer.length < 4) return false;
  if (mime === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mime === 'image/jpeg' || mime === 'image/jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mime === 'application/pdf') {
    return buffer.slice(0, 4).toString('ascii') === '%PDF';
  }
  return false;
}

// ---------- PAYMENT SUBMISSION (accessible to unpaid / rejected students) ----------

studentRouter.post('/payments/submit', requireAuth, uploadLimiter, upload.single('receipt'), (req, res) => {
  const user = req.authUser!;
  if (user.role !== 'student') {
    res.status(403).json({ error: 'Only student accounts can submit registration payments.' });
    return;
  }
  if (user.account_status === 'approved') {
    res.status(400).json({ error: 'Your account is already verified and active.' });
    return;
  }
  if (!req.file) {
    res.status(400).json({ error: 'Please upload your OPay payment receipt image or PDF.' });
    return;
  }
  if (!verifyMagicBytes(req.file.buffer, req.file.mimetype)) {
    res.status(400).json({ error: 'Uploaded file content does not match a valid JPG, PNG, or PDF document.' });
    return;
  }

  const cfg = getConfigMap();
  const requiredFee = Number(cfg.registration_fee_ngn || 2000);
  const amountNgn = Number(req.body?.amount_ngn || requiredFee);
  const senderName = String(req.body?.sender_name || '').trim();
  const txRef = String(req.body?.transaction_reference || '').trim().toUpperCase();
  const paymentDate = String(req.body?.payment_date || new Date().toISOString().slice(0, 10)).trim();

  if (senderName.length < 2) {
    res.status(400).json({ error: 'Please enter the sender account name used for the transfer.' });
    return;
  }
  if (txRef.length < 5 || txRef.length > 80) {
    res.status(400).json({ error: 'Please enter a valid OPay transaction reference or session ID.' });
    return;
  }
  if (!Number.isFinite(amountNgn) || amountNgn < requiredFee) {
    res.status(400).json({ error: `Registration fee must be at least ₦${requiredFee.toLocaleString()}.` });
    return;
  }

  const receiptSha = sha256Buffer(req.file.buffer);
  const ext = ALLOWED_RECEIPT_MIMES[req.file.mimetype] || '.jpg';
  const storedName = safeFileName(ext);
  const targetPath = path.resolve(UPLOAD_DIR, storedName);
  if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload destination.' });
    return;
  }

  fs.writeFileSync(targetPath, req.file.buffer);

  const dupRef = db
    .prepare(`SELECT id, student_id FROM payments WHERE UPPER(transaction_reference) = ?`)
    .get(txRef) as { id: number; student_id: number } | undefined;
  const dupHash = db
    .prepare(`SELECT id, student_id FROM payments WHERE receipt_sha256 = ?`)
    .get(receiptSha) as { id: number; student_id: number } | undefined;

  const ip = getClientIp(req);

  const submitTx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO payments (
          student_id, amount_ngn, sender_name, transaction_reference, payment_date,
          receipt_filename, receipt_original_name, receipt_mime, receipt_sha256, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_verification')`
      )
      .run(
        user.id,
        Math.round(amountNgn),
        senderName,
        txRef,
        paymentDate,
        storedName,
        req.file!.originalname.slice(0, 120),
        req.file!.mimetype,
        receiptSha
      );

    const paymentId = Number(info.lastInsertRowid);

    db.prepare(`UPDATE users SET account_status = 'pending_verification', updated_at = datetime('now') WHERE id = ?`).run(
      user.id
    );

    if (dupRef) {
      db.prepare(
        `INSERT INTO fraud_alerts (alert_type, severity, student_id, related_student_id, payment_id, description)
         VALUES ('duplicate_reference', 'high', ?, ?, ?, ?)`
      ).run(
        user.id,
        dupRef.student_id,
        paymentId,
        `Transaction reference ${txRef} was previously submitted (Payment #${dupRef.id}). Manual bank statement verification required.`
      );
    }

    if (dupHash) {
      db.prepare(
        `INSERT INTO fraud_alerts (alert_type, severity, student_id, related_student_id, payment_id, description)
         VALUES ('duplicate_receipt', 'high', ?, ?, ?, ?)`
      ).run(
        user.id,
        dupHash.student_id,
        paymentId,
        `Identical receipt file fingerprint detected (matches Payment #${dupHash.id}). Manual verification required.`
      );
    }

    logAudit({
      actorId: user.id,
      actorRole: 'student',
      action: 'payment_submitted',
      entityType: 'payment',
      entityId: paymentId,
      details: { amount_ngn: Math.round(amountNgn), txRef, duplicateRef: Boolean(dupRef), duplicateReceipt: Boolean(dupHash) },
      ipAddress: ip,
    });

    return paymentId;
  });

  const paymentId = submitTx();

  res.status(201).json({
    paymentId,
    status: 'pending_verification',
    message:
      'Your payment receipt has been submitted for administrator verification. Premium access unlocks only after the administrator confirms the transfer.',
  });
});

studentRouter.get('/payments/mine', requireAuth, (req, res) => {
  const user = req.authUser!;
  const rows = db
    .prepare(
      `SELECT id, amount_ngn, sender_name, transaction_reference, payment_date,
        receipt_original_name, receipt_mime, status, admin_notes, verified_at, created_at
       FROM payments WHERE student_id = ? ORDER BY id DESC`
    )
    .all(user.id);
  res.json({ payments: rows });
});

// Protected receipt viewing route (strict owner or verified admin only)
studentRouter.get('/receipts/:paymentId', requireAuth, (req, res) => {
  const user = req.authUser!;
  if (user.role === 'admin' && user.totp_enabled === 1 && user.totp_verified !== 1) {
    res.status(403).json({ error: 'Two-factor verification required to inspect payment receipts.' });
    return;
  }
  const paymentId = Number(req.params.paymentId);
  if (!Number.isInteger(paymentId) || paymentId <= 0) {
    res.status(400).json({ error: 'Invalid payment ID.' });
    return;
  }
  const payment = db
    .prepare(`SELECT student_id, receipt_filename, receipt_mime, receipt_original_name FROM payments WHERE id = ?`)
    .get(paymentId) as
    | { student_id: number; receipt_filename: string; receipt_mime: string; receipt_original_name: string }
    | undefined;

  if (!payment) {
    res.status(404).json({ error: 'Receipt not found.' });
    return;
  }
  if (user.role !== 'admin' && payment.student_id !== user.id) {
    res.status(403).json({ error: 'You are not authorized to view this receipt.' });
    return;
  }

  const safePath = path.resolve(UPLOAD_DIR, path.basename(payment.receipt_filename));
  if (!safePath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(safePath)) {
    res.status(404).json({ error: 'Receipt file missing on server.' });
    return;
  }

  res.setHeader('Content-Type', payment.receipt_mime || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `inline; filename="${path.basename(payment.receipt_original_name).replace(/"/g, '')}"`);
  fs.createReadStream(safePath).pipe(res);
});

// Helper: auto-submit expired in-progress exams & calculate scores server-side
function finalizeExam(examId: number, autoSubmitted = false) {
  const exam = db.prepare(`SELECT * FROM exams WHERE id = ?`).get(examId) as any;
  if (!exam || exam.status !== 'in_progress') return exam;

  const rows = db
    .prepare(
      `SELECT eq.id, eq.subject_id, eq.selected_option, q.correct_option, s.name AS subject_name
       FROM exam_questions eq
       JOIN questions q ON q.id = eq.question_id
       JOIN subjects s ON s.id = eq.subject_id
       WHERE eq.exam_id = ?
       ORDER BY eq.order_index ASC`
    )
    .all(examId) as Array<{
    id: number;
    subject_id: number;
    selected_option: string | null;
    correct_option: string;
    subject_name: string;
  }>;

  const cfg = getConfigMap();
  const maxPerSubject = Number(cfg.max_score_per_subject || 100);

  const bySubject = new Map<
    number,
    { subject_id: number; subject_name: string; total: number; answered: number; correct: number }
  >();

  const updateRow = db.prepare(`UPDATE exam_questions SET is_correct = ? WHERE id = ?`);

  const tx = db.transaction(() => {
    for (const r of rows) {
      const correctFlag = r.selected_option && r.selected_option === r.correct_option ? 1 : 0;
      updateRow.run(correctFlag, r.id);

      let entry = bySubject.get(r.subject_id);
      if (!entry) {
        entry = { subject_id: r.subject_id, subject_name: r.subject_name, total: 0, answered: 0, correct: 0 };
        bySubject.set(r.subject_id, entry);
      }
      entry.total += 1;
      if (r.selected_option) entry.answered += 1;
      entry.correct += correctFlag;
    }

    const subjectScores = Array.from(bySubject.values()).map((s) => {
      const score = s.total > 0 ? Math.round((s.correct / s.total) * maxPerSubject) : 0;
      return {
        ...s,
        score,
        max_score: maxPerSubject,
        percentage: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
      };
    });

    const totalScore = subjectScores.reduce((acc, s) => acc + s.score, 0);
    const maxScore = subjectScores.length * maxPerSubject;

    db.prepare(
      `UPDATE exams
       SET status = ?, submitted_at = datetime('now'), total_score = ?, max_score = ?, subject_scores_json = ?
       WHERE id = ?`
    ).run(autoSubmitted ? 'auto_submitted' : 'submitted', totalScore, maxScore, JSON.stringify(subjectScores), examId);
  });

  tx();
  return db.prepare(`SELECT * FROM exams WHERE id = ?`).get(examId);
}

// ---------- PREMIUM STUDENT ENDPOINTS (requireApprovedStudent) ----------

studentRouter.get('/student/dashboard', requireApprovedStudent, (req, res) => {
  const user = req.authUser!;
  const cfg = getConfigMap();

  // Check if any in-progress exam expired
  const activeExams = db
    .prepare(`SELECT id, expires_at FROM exams WHERE student_id = ? AND status = 'in_progress'`)
    .all(user.id) as Array<{ id: number; expires_at: string }>;
  for (const ae of activeExams) {
    if (new Date(ae.expires_at).getTime() <= Date.now()) {
      finalizeExam(ae.id, true);
    }
  }

  const submittedExams = db
    .prepare(
      `SELECT id, exam_type, total_questions, total_score, max_score, subject_scores_json, submitted_at, status
       FROM exams WHERE student_id = ? AND status != 'in_progress' ORDER BY id DESC LIMIT 20`
    )
    .all(user.id) as any[];

  const fullMocks = submittedExams.filter((e) => e.exam_type === 'full_mock');
  const bestMockScore = fullMocks.length > 0 ? Math.max(...fullMocks.map((e) => Number(e.total_score))) : 0;
  const avgMockScore =
    fullMocks.length > 0
      ? Math.round(fullMocks.reduce((a, b) => a + Number(b.total_score), 0) / fullMocks.length)
      : 0;

  // Subject accuracy rollup across all completed attempts
  const subjectAgg = new Map<string, { subject_name: string; correct: number; total: number; attempts: number }>();
  for (const ex of submittedExams) {
    try {
      const scores = JSON.parse(ex.subject_scores_json || '[]') as Array<{
        subject_name: string;
        correct: number;
        total: number;
      }>;
      for (const s of scores) {
        const cur = subjectAgg.get(s.subject_name) || {
          subject_name: s.subject_name,
          correct: 0,
          total: 0,
          attempts: 0,
        };
        cur.correct += s.correct;
        cur.total += s.total;
        cur.attempts += 1;
        subjectAgg.set(s.subject_name, cur);
      }
    } catch {
      // ignore malformed
    }
  }

  const inProgressExam = db
    .prepare(
      `SELECT id, exam_type, total_questions, duration_minutes, started_at, expires_at
       FROM exams WHERE student_id = ? AND status = 'in_progress' ORDER BY id DESC LIMIT 1`
    )
    .get(user.id);

  const referralStats = db
    .prepare(
      `SELECT
        COUNT(*) AS total_referrals,
        SUM(CASE WHEN status IN ('eligible', 'rewarded') THEN 1 ELSE 0 END) AS eligible_referrals,
        SUM(CASE WHEN reward_status IN ('credited', 'paid') THEN reward_amount_ngn ELSE 0 END) AS total_earned
       FROM referrals WHERE referrer_id = ?`
    )
    .get(user.id) as { total_referrals: number; eligible_referrals: number; total_earned: number };

  const withdrawn = db
    .prepare(
      `SELECT COALESCE(SUM(amount_ngn), 0) AS sum_withdrawn
       FROM withdrawals WHERE student_id = ? AND status IN ('pending', 'approved', 'paid')`
    )
    .get(user.id) as { sum_withdrawn: number };

  let studentSubjects: string[] = [];
  try {
    studentSubjects = JSON.parse(user.subjects_json || '[]');
  } catch {
    studentSubjects = [];
  }

  const subjectBankRows = db
    .prepare(
      `SELECT s.id, s.code, s.name, s.description, s.is_compulsory,
        COUNT(q.id) AS total_questions,
        SUM(CASE WHEN q.source_type = 'verified_past' THEN 1 ELSE 0 END) AS verified_past_count
       FROM subjects s
       LEFT JOIN questions q ON q.subject_id = s.id
       GROUP BY s.id
       ORDER BY s.display_order ASC`
    )
    .all() as Array<{ id: number; code: string; name: string; description: string; is_compulsory: number; total_questions: number; verified_past_count: number }>;

  res.json({
    summary: {
      totalExams: submittedExams.length,
      fullMockCount: fullMocks.length,
      bestMockScore,
      avgMockScore,
      referralCount: referralStats.total_referrals || 0,
      availableReferralBalance: Math.max(0, (referralStats.total_earned || 0) - (withdrawn.sum_withdrawn || 0)),
    },
    examConfig: {
      durationMinutes: Number(cfg.exam_duration_minutes || 120),
      englishQuestionCount: Number(cfg.english_question_count || 60),
      otherSubjectQuestionCount: Number(cfg.other_subject_question_count || 40),
      maxScorePerSubject: Number(cfg.max_score_per_subject || 100),
      totalQuestions:
        Number(cfg.english_question_count || 60) + Number(cfg.other_subject_question_count || 40) * 3,
      maxTotalScore: Number(cfg.max_score_per_subject || 100) * 4,
    },
    inProgressExam: inProgressExam || null,
    selectedSubjects: subjectBankRows.filter((s) => studentSubjects.includes(s.name)),
    allSubjects: subjectBankRows.filter((s) => s.total_questions > 0),
    subjectPerformance: Array.from(subjectAgg.values()).map((s) => ({
      ...s,
      accuracy: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
    })),
    recentExams: submittedExams.slice(0, 6).map((e) => ({
      ...e,
      subject_scores: JSON.parse(e.subject_scores_json || '[]'),
    })),
  });
});

// Update selected UTME subjects (English always compulsory)
studentRouter.put('/student/subjects', requireApprovedStudent, (req, res) => {
  const user = req.authUser!;
  let subjects: string[] = Array.isArray(req.body?.subjects)
    ? req.body.subjects.map((s: unknown) => String(s).trim()).filter(Boolean)
    : [];
  if (!subjects.includes('Use of English')) {
    subjects = ['Use of English', ...subjects];
  }
  subjects = Array.from(new Set(subjects));
  if (subjects.length !== 4) {
    res.status(400).json({ error: 'Choose Use of English plus 3 additional subjects (4 subjects total).' });
    return;
  }

  const rows = db
    .prepare(
      `SELECT s.name, COUNT(q.id) AS cnt
       FROM subjects s
       LEFT JOIN questions q ON q.subject_id = s.id
       WHERE s.name IN (${subjects.map(() => '?').join(',')})
       GROUP BY s.id`
    )
    .all(...subjects) as Array<{ name: string; cnt: number }>;

  if (rows.length !== 4) {
    res.status(400).json({ error: 'One or more subjects are invalid.' });
    return;
  }

  db.prepare(`UPDATE users SET subjects_json = ?, updated_at = datetime('now') WHERE id = ?`).run(
    JSON.stringify(subjects),
    user.id
  );
  res.json({ ok: true, subjects });
});

// Start a full 180-question UTME mock OR single-subject 100-question practice
studentRouter.post('/exams/start', requireApprovedStudent, (req, res) => {
  const user = req.authUser!;
  const cfg = getConfigMap();
  const examType = req.body?.exam_type === 'subject_practice' ? 'subject_practice' : 'full_mock';
  const durationMinutes =
    examType === 'full_mock' ? Number(cfg.exam_duration_minutes || 120) : Number(req.body?.duration_minutes || 60);
  const englishCount = Number(cfg.english_question_count || 60);
  const otherCount = Number(cfg.other_subject_question_count || 40);
  const maxPerSubject = Number(cfg.max_score_per_subject || 100);
  const practiceLimit = Number(cfg.practice_question_limit || 100);

  let chosenSubjectRows: Array<{ id: number; name: string; is_compulsory: number }> = [];

  if (examType === 'subject_practice') {
    const subjectId = Number(req.body?.subject_id);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      res.status(400).json({ error: 'Please select a valid subject to practice.' });
      return;
    }
    const row = db
      .prepare(`SELECT id, name, is_compulsory FROM subjects WHERE id = ?`)
      .get(subjectId) as { id: number; name: string; is_compulsory: number } | undefined;
    if (!row) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }
    chosenSubjectRows = [row];
  } else {
    let subjectNames: string[] = [];
    if (Array.isArray(req.body?.subjects) && req.body.subjects.length === 4) {
      subjectNames = req.body.subjects.map((s: unknown) => String(s).trim());
    } else {
      try {
        subjectNames = JSON.parse(user.subjects_json || '[]');
      } catch {
        subjectNames = [];
      }
    }
    if (!subjectNames.includes('Use of English') || subjectNames.length !== 4) {
      res.status(400).json({
        error: 'A full UTME mock requires Use of English plus 3 additional subjects.',
      });
      return;
    }
    chosenSubjectRows = db
      .prepare(
        `SELECT id, name, is_compulsory FROM subjects
         WHERE name IN (${subjectNames.map(() => '?').join(',')})
         ORDER BY is_compulsory DESC, display_order ASC`
      )
      .all(...subjectNames) as typeof chosenSubjectRows;

    if (chosenSubjectRows.length !== 4) {
      res.status(400).json({ error: 'One or more selected subjects do not exist.' });
      return;
    }
  }

  // Validate question availability before creating exam
  const selectedQuestionPairs: Array<{ question_id: number; subject_id: number }> = [];

  for (const subj of chosenSubjectRows) {
    const needed =
      examType === 'subject_practice'
        ? practiceLimit
        : subj.is_compulsory === 1
          ? englishCount
          : otherCount;

    const qRows = db
      .prepare(`SELECT id FROM questions WHERE subject_id = ? ORDER BY RANDOM() LIMIT ?`)
      .all(subj.id, needed) as Array<{ id: number }>;

    if (examType === 'full_mock' && qRows.length < needed) {
      res.status(400).json({
        error: `${subj.name} currently has ${qRows.length} questions in the bank, but ${needed} are required for a full mock. Please pick a subject with a full 100-question bank or contact the administrator.`,
      });
      return;
    }
    if (examType === 'subject_practice' && qRows.length === 0) {
      res.status(400).json({ error: `${subj.name} has no questions available yet.` });
      return;
    }
    for (const q of qRows) {
      selectedQuestionPairs.push({ question_id: q.id, subject_id: subj.id });
    }
  }

  const startedAt = new Date();
  const expiresAt = new Date(startedAt.getTime() + durationMinutes * 60 * 1000);

  const createTx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO exams (
          student_id, exam_type, subject_ids_json, duration_minutes,
          total_questions, started_at, expires_at, status, max_score
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'in_progress', ?)`
      )
      .run(
        user.id,
        examType,
        JSON.stringify(chosenSubjectRows.map((s) => s.id)),
        durationMinutes,
        selectedQuestionPairs.length,
        startedAt.toISOString(),
        expiresAt.toISOString(),
        chosenSubjectRows.length * maxPerSubject
      );

    const examId = Number(info.lastInsertRowid);
    const insertEq = db.prepare(
      `INSERT INTO exam_questions (exam_id, question_id, subject_id, order_index) VALUES (?, ?, ?, ?)`
    );
    selectedQuestionPairs.forEach((pair, idx) => {
      insertEq.run(examId, pair.question_id, pair.subject_id, idx);
    });

    logAudit({
      actorId: user.id,
      actorRole: 'student',
      action: 'exam_started',
      entityType: 'exam',
      entityId: examId,
      details: { exam_type: examType, total_questions: selectedQuestionPairs.length, duration_minutes: durationMinutes },
      ipAddress: getClientIp(req),
    });

    return examId;
  });

  const examId = createTx();
  res.status(201).json({ examId, totalQuestions: selectedQuestionPairs.length, durationMinutes });
});

// List student examination history
studentRouter.get('/exams', requireApprovedStudent, (req, res) => {
  const user = req.authUser!;
  const rows = db
    .prepare(
      `SELECT id, exam_type, duration_minutes, total_questions, started_at, expires_at,
        submitted_at, status, total_score, max_score, subject_scores_json
       FROM exams WHERE student_id = ? ORDER BY id DESC LIMIT 100`
    )
    .all(user.id) as any[];

  res.json({
    exams: rows.map((r) => ({
      ...r,
      subject_scores: JSON.parse(r.subject_scores_json || '[]'),
    })),
  });
});

// Get single exam (strips correct_option & explanation while in progress!)
studentRouter.get('/exams/:examId', requireApprovedStudent, (req, res) => {
  const user = req.authUser!;
  const examId = Number(req.params.examId);
  if (!Number.isInteger(examId) || examId <= 0) {
    res.status(400).json({ error: 'Invalid exam ID.' });
    return;
  }

  let exam = db.prepare(`SELECT * FROM exams WHERE id = ? AND student_id = ?`).get(examId, user.id) as any;
  if (!exam) {
    res.status(404).json({ error: 'Examination not found.' });
    return;
  }

  if (exam.status === 'in_progress' && new Date(exam.expires_at).getTime() <= Date.now()) {
    exam = finalizeExam(examId, true);
  }

  const isCompleted = exam.status !== 'in_progress';
  const questions = db
    .prepare(
      `SELECT
        eq.order_index, eq.selected_option, eq.is_flagged, eq.is_correct,
        q.id AS question_id, q.topic, q.question_text,
        q.option_a, q.option_b, q.option_c, q.option_d,
        q.source_type, q.exam_year, q.difficulty,
        ${isCompleted ? 'q.correct_option, q.explanation,' : ''}
        s.id AS subject_id, s.name AS subject_name, s.code AS subject_code
       FROM exam_questions eq
       JOIN questions q ON q.id = eq.question_id
       JOIN subjects s ON s.id = eq.subject_id
       WHERE eq.exam_id = ?
       ORDER BY eq.order_index ASC`
    )
    .all(examId);

  res.json({
    exam: {
      id: exam.id,
      exam_type: exam.exam_type,
      duration_minutes: exam.duration_minutes,
      total_questions: exam.total_questions,
      started_at: exam.started_at,
      expires_at: exam.expires_at,
      submitted_at: exam.submitted_at,
      status: exam.status,
      total_score: exam.total_score,
      max_score: exam.max_score,
      subject_scores: JSON.parse(exam.subject_scores_json || '[]'),
      server_now: new Date().toISOString(),
    },
    questions,
  });
});

// Autosave a single answer or flag
studentRouter.put('/exams/:examId/answer', requireApprovedStudent, (req, res) => {
  const user = req.authUser!;
  const examId = Number(req.params.examId);
  const questionId = Number(req.body?.question_id);
  const selected = req.body?.selected_option;
  const isFlagged = req.body?.is_flagged;

  const exam = db.prepare(`SELECT id, status, expires_at FROM exams WHERE id = ? AND student_id = ?`).get(examId, user.id) as
    | { id: number; status: string; expires_at: string }
    | undefined;
  if (!exam) {
    res.status(404).json({ error: 'Examination not found.' });
    return;
  }
  if (exam.status !== 'in_progress') {
    res.status(409).json({ error: 'This examination has already been submitted.', status: exam.status });
    return;
  }
  if (new Date(exam.expires_at).getTime() <= Date.now()) {
    finalizeExam(examId, true);
    res.status(409).json({ error: 'Time has expired. Your examination has been submitted automatically.', status: 'auto_submitted' });
    return;
  }

  const validOpt = selected === null || ['A', 'B', 'C', 'D'].includes(selected) ? selected : undefined;
  if (validOpt !== undefined) {
    db.prepare(
      `UPDATE exam_questions SET selected_option = ?, updated_at = datetime('now') WHERE exam_id = ? AND question_id = ?`
    ).run(validOpt, examId, questionId);
  }
  if (typeof isFlagged === 'boolean') {
    db.prepare(
      `UPDATE exam_questions SET is_flagged = ?, updated_at = datetime('now') WHERE exam_id = ? AND question_id = ?`
    ).run(isFlagged ? 1 : 0, examId, questionId);
  }

  res.json({ ok: true, saved_at: new Date().toISOString() });
});

// Batch sync offline-queued answers
studentRouter.put('/exams/:examId/answers-batch', requireApprovedStudent, (req, res) => {
  const user = req.authUser!;
  const examId = Number(req.params.examId);
  const updates = Array.isArray(req.body?.updates) ? req.body.updates : [];

  const exam = db.prepare(`SELECT id, status, expires_at FROM exams WHERE id = ? AND student_id = ?`).get(examId, user.id) as
    | { id: number; status: string; expires_at: string }
    | undefined;
  if (!exam || exam.status !== 'in_progress') {
    res.status(409).json({ error: 'Examination is no longer active.' });
    return;
  }

  const updateOpt = db.prepare(
    `UPDATE exam_questions SET selected_option = ?, updated_at = datetime('now') WHERE exam_id = ? AND question_id = ?`
  );
  const updateFlag = db.prepare(
    `UPDATE exam_questions SET is_flagged = ?, updated_at = datetime('now') WHERE exam_id = ? AND question_id = ?`
  );

  const tx = db.transaction(() => {
    for (const u of updates.slice(0, 200)) {
      const qid = Number(u?.question_id);
      if (!Number.isInteger(qid) || qid <= 0) continue;
      if (u.selected_option === null || ['A', 'B', 'C', 'D'].includes(u.selected_option)) {
        updateOpt.run(u.selected_option, examId, qid);
      }
      if (typeof u.is_flagged === 'boolean') {
        updateFlag.run(u.is_flagged ? 1 : 0, examId, qid);
      }
    }
  });
  tx();

  res.json({ ok: true, syncedCount: updates.length });
});

// Submit examination and calculate official server-side marks
studentRouter.post('/exams/:examId/submit', requireApprovedStudent, (req, res) => {
  const user = req.authUser!;
  const examId = Number(req.params.examId);
  const exam = db.prepare(`SELECT id, status FROM exams WHERE id = ? AND student_id = ?`).get(examId, user.id) as
    | { id: number; status: string }
    | undefined;
  if (!exam) {
    res.status(404).json({ error: 'Examination not found.' });
    return;
  }

  const finalized = exam.status === 'in_progress' ? finalizeExam(examId, false) : db.prepare(`SELECT * FROM exams WHERE id = ?`).get(examId);

  logAudit({
    actorId: user.id,
    actorRole: 'student',
    action: 'exam_submitted',
    entityType: 'exam',
    entityId: examId,
    details: { total_score: (finalized as any).total_score, max_score: (finalized as any).max_score },
    ipAddress: getClientIp(req),
  });

  res.json({
    exam: {
      ...(finalized as any),
      subject_scores: JSON.parse((finalized as any).subject_scores_json || '[]'),
    },
  });
});

// ---------- REFERRALS & WITHDRAWALS (Approved Students Only) ----------

studentRouter.get('/referrals/mine', requireApprovedStudent, (req, res) => {
  const user = req.authUser!;
  const cfg = getConfigMap();
  const minWithdrawal = Number(cfg.min_withdrawal_ngn || 1000);
  const rewardPerRef = Number(cfg.referral_reward_ngn || 500);

  const referrals = db
    .prepare(
      `SELECT r.id, r.referral_code, r.status, r.reward_amount_ngn, r.reward_status, r.created_at,
        u.full_name AS referred_name, u.account_status AS referred_status
       FROM referrals r
       JOIN users u ON u.id = r.referred_student_id
       WHERE r.referrer_id = ?
       ORDER BY r.id DESC`
    )
    .all(user.id) as any[];

  const withdrawals = db
    .prepare(
      `SELECT id, amount_ngn, bank_name, account_number, account_name, status, admin_notes, payment_reference, processed_at, created_at
       FROM withdrawals WHERE student_id = ? ORDER BY id DESC`
    )
    .all(user.id) as any[];

  const totalEarned = referrals
    .filter((r) => r.reward_status === 'credited' || r.reward_status === 'paid')
    .reduce((acc, r) => acc + Number(r.reward_amount_ngn || 0), 0);

  const totalReserved = withdrawals
    .filter((w) => w.status === 'pending' || w.status === 'approved' || w.status === 'paid')
    .reduce((acc, w) => acc + Number(w.amount_ngn || 0), 0);

  const availableBalance = Math.max(0, totalEarned - totalReserved);

  res.json({
    referralCode: user.referral_code,
    rewardPerReferralNgn: rewardPerRef,
    minWithdrawalNgn: minWithdrawal,
    totalEarned,
    totalWithdrawnOrPending: totalReserved,
    availableBalance,
    referrals,
    withdrawals,
  });
});

studentRouter.post('/withdrawals', requireApprovedStudent, (req, res) => {
  const user = req.authUser!;
  const cfg = getConfigMap();
  const minWithdrawal = Number(cfg.min_withdrawal_ngn || 1000);
  const amountNgn = Math.floor(Number(req.body?.amount_ngn || 0));
  const bankName = String(req.body?.bank_name || '').trim();
  const accountNumber = String(req.body?.account_number || '').trim().replace(/\s+/g, '');
  const accountName = String(req.body?.account_name || '').trim();

  if (!Number.isFinite(amountNgn) || amountNgn < minWithdrawal) {
    res.status(400).json({ error: `Minimum withdrawal request is ₦${minWithdrawal.toLocaleString()}.` });
    return;
  }
  if (bankName.length < 2 || accountName.length < 2 || !/^\d{10}$/.test(accountNumber)) {
    res.status(400).json({ error: 'Please provide a valid bank name, 10-digit account number, and account name.' });
    return;
  }

  const tx = db.transaction(() => {
    const earned = (
      db
        .prepare(
          `SELECT COALESCE(SUM(reward_amount_ngn), 0) AS total
           FROM referrals WHERE referrer_id = ? AND reward_status IN ('credited', 'paid')`
        )
        .get(user.id) as { total: number }
    ).total;
    const reserved = (
      db
        .prepare(
          `SELECT COALESCE(SUM(amount_ngn), 0) AS total
           FROM withdrawals WHERE student_id = ? AND status IN ('pending', 'approved', 'paid')`
        )
        .get(user.id) as { total: number }
    ).total;
    const available = earned - reserved;

    if (amountNgn > available) {
      throw new Error(`Insufficient eligible referral balance. Available: ₦${Math.max(0, available).toLocaleString()}.`);
    }

    const info = db
      .prepare(
        `INSERT INTO withdrawals (student_id, amount_ngn, bank_name, account_number, account_name, status)
         VALUES (?, ?, ?, ?, ?, 'pending')`
      )
      .run(user.id, amountNgn, bankName, accountNumber, accountName);

    const wid = Number(info.lastInsertRowid);
    logAudit({
      actorId: user.id,
      actorRole: 'student',
      action: 'withdrawal_requested',
      entityType: 'withdrawal',
      entityId: wid,
      details: { amount_ngn: amountNgn, bank_name: bankName },
      ipAddress: getClientIp(req),
    });
    return wid;
  });

  try {
    const withdrawalId = tx();
    res.status(201).json({ withdrawalId, message: 'Withdrawal request submitted for administrator review.' });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Unable to process withdrawal request.' });
  }
});

// Premium Learning Resources (approved students only)
studentRouter.get('/resources', requireApprovedStudent, (_req, res) => {
  res.json({
    resources: [
      {
        id: 'res-cbt-strategy',
        category: 'Exam Strategy',
        title: 'Mastering the 120-Minute UTME Clock',
        summary: 'Allocate 40 minutes to Use of English (60 questions) and 26 minutes each to your three core subjects, reserving 2 minutes for flagged review.',
        highlights: [
          'Answer every confident question first and flag calculations for a second pass.',
          'Never leave questions blank — there is no negative marking in JAMB UTME.',
          'Practice full 180-question timed simulations weekly to build exam stamina.',
        ],
      },
      {
        id: 'res-english-focus',
        category: 'Use of English',
        title: 'High-Yield Comprehension, Lexis & Oral Checklist',
        summary: 'Use of English accounts for 25% of your 400-mark score (60 questions). Consistent practice delivers the fastest score gains.',
        highlights: [
          'Read comprehension questions before scanning the passage to locate key paragraphs.',
          'Review concord rules (neither/nor, parenthetical phrases, subjunctive "were").',
          'Drill minimal pairs, primary stress placement, and silent consonants daily.',
        ],
      },
      {
        id: 'res-science-math',
        category: 'STEM Foundations',
        title: 'Formula & Concept Sheet for Sciences & Mathematics',
        summary: 'Prioritise core laws and unit conversions before tackling multi-step quantitative problems.',
        highlights: [
          'Physics: F=ma, KE=½mv², v=fλ, V=IR, P=I²R, and mirror/lens sign conventions.',
          'Chemistry: Boyle/Charles laws, mole concept (n=m/M, C=n/V), pH=−log[H⁺], redox oxidation states.',
          'Mathematics: Quadratic factorisation, AP/GP nth term, differentiation power rule, trig identities.',
        ],
      },
      {
        id: 'res-humanities',
        category: 'Arts & Social Sciences',
        title: 'Key Themes for Government, Economics & Literature',
        summary: 'Connect definitions and Nigerian constitutional milestones to real-world institutions.',
        highlights: [
          'Government: 1914 amalgamation, Clifford (1922) to 1999 Constitutions, ECOWAS/AU/UN organs.',
          'Economics: Elasticity formulas, PPC shifts, CBN monetary policy instruments, inflation types.',
          'Literature: Distinguish irony, paradox, oxymoron, synecdoche, metonymy, and poetic metre.',
        ],
      },
    ],
  });
});
