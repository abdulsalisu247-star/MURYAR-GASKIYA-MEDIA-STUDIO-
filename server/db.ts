import Database from 'better-sqlite3';
import { DB_PATH, OFFICIAL_BUSINESS, ensureDirectories } from './config.ts';

ensureDirectories();

export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL UNIQUE,
      is_compulsory INTEGER NOT NULL DEFAULT 0,
      description TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 10
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL CHECK (role IN ('student', 'admin')),
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      intended_university TEXT NOT NULL DEFAULT '',
      intended_course TEXT NOT NULL DEFAULT '',
      subjects_json TEXT NOT NULL DEFAULT '[]',
      account_status TEXT NOT NULL DEFAULT 'unpaid'
        CHECK (account_status IN ('unpaid', 'payment_submitted', 'pending_verification', 'approved', 'rejected', 'suspended')),
      registration_id TEXT UNIQUE,
      referral_code TEXT UNIQUE,
      referred_by_code TEXT,
      device_fingerprint TEXT,
      ip_address TEXT,
      totp_secret_enc TEXT,
      totp_enabled INTEGER NOT NULL DEFAULT 0,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      role TEXT NOT NULL,
      totp_verified INTEGER NOT NULL DEFAULT 0,
      ip_address TEXT,
      user_agent TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      amount_ngn INTEGER NOT NULL,
      sender_name TEXT NOT NULL DEFAULT '',
      transaction_reference TEXT NOT NULL,
      payment_date TEXT NOT NULL,
      receipt_filename TEXT NOT NULL,
      receipt_original_name TEXT NOT NULL,
      receipt_mime TEXT NOT NULL,
      receipt_sha256 TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_verification'
        CHECK (status IN ('payment_submitted', 'pending_verification', 'approved', 'rejected')),
      admin_notes TEXT NOT NULL DEFAULT '',
      verified_by INTEGER,
      verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_payments_ref ON payments(transaction_reference);
    CREATE INDEX IF NOT EXISTS idx_payments_sha ON payments(receipt_sha256);
    CREATE INDEX IF NOT EXISTS idx_payments_student ON payments(student_id);

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_id INTEGER NOT NULL,
      topic TEXT NOT NULL DEFAULT 'General',
      question_text TEXT NOT NULL,
      option_a TEXT NOT NULL,
      option_b TEXT NOT NULL,
      option_c TEXT NOT NULL,
      option_d TEXT NOT NULL,
      correct_option TEXT NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
      explanation TEXT NOT NULL DEFAULT '',
      source_type TEXT NOT NULL DEFAULT 'original_practice'
        CHECK (source_type IN ('original_practice', 'verified_past')),
      exam_year INTEGER,
      difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_questions_subject ON questions(subject_id);
    CREATE INDEX IF NOT EXISTS idx_questions_topic ON questions(subject_id, topic);

    CREATE TABLE IF NOT EXISTS exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      exam_type TEXT NOT NULL CHECK (exam_type IN ('full_mock', 'subject_practice')),
      subject_ids_json TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      total_questions INTEGER NOT NULL,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL,
      submitted_at TEXT,
      status TEXT NOT NULL DEFAULT 'in_progress'
        CHECK (status IN ('in_progress', 'submitted', 'auto_submitted')),
      total_score REAL NOT NULL DEFAULT 0,
      max_score REAL NOT NULL DEFAULT 400,
      subject_scores_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_exams_student ON exams(student_id);

    CREATE TABLE IF NOT EXISTS exam_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      subject_id INTEGER NOT NULL,
      order_index INTEGER NOT NULL,
      selected_option TEXT CHECK (selected_option IN ('A', 'B', 'C', 'D') OR selected_option IS NULL),
      is_flagged INTEGER NOT NULL DEFAULT 0,
      is_correct INTEGER,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (exam_id, question_id),
      FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_exam_questions_exam ON exam_questions(exam_id, order_index);

    CREATE TABLE IF NOT EXISTS referrals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      referrer_id INTEGER NOT NULL,
      referred_student_id INTEGER NOT NULL UNIQUE,
      referral_code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'eligible', 'flagged', 'rewarded', 'blocked')),
      reward_amount_ngn INTEGER NOT NULL DEFAULT 0,
      reward_status TEXT NOT NULL DEFAULT 'unearned'
        CHECK (reward_status IN ('unearned', 'pending', 'credited', 'paid', 'void')),
      fraud_reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (referrer_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (referred_student_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_id);

    CREATE TABLE IF NOT EXISTS withdrawals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      amount_ngn INTEGER NOT NULL,
      bank_name TEXT NOT NULL,
      account_number TEXT NOT NULL,
      account_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected', 'paid')),
      admin_notes TEXT NOT NULL DEFAULT '',
      payment_reference TEXT NOT NULL DEFAULT '',
      processed_by INTEGER,
      processed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (processed_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS fraud_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alert_type TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high')),
      student_id INTEGER,
      related_student_id INTEGER,
      payment_id INTEGER,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'dismissed')),
      resolution_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (related_student_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER,
      actor_role TEXT NOT NULL DEFAULT 'system',
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details_json TEXT NOT NULL DEFAULT '{}',
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `);

  const defaultConfig: Record<string, string> = {
    exam_duration_minutes: '120',
    english_question_count: '60',
    other_subject_question_count: '40',
    max_score_per_subject: '100',
    practice_question_limit: '100',
    registration_fee_ngn: String(OFFICIAL_BUSINESS.registrationFeeNgn),
    referral_reward_ngn: String(OFFICIAL_BUSINESS.referralRewardNgn),
    min_withdrawal_ngn: String(OFFICIAL_BUSINESS.minWithdrawalNgn),
    business_name: OFFICIAL_BUSINESS.businessName,
    payment_method: OFFICIAL_BUSINESS.paymentMethod,
    account_number: OFFICIAL_BUSINESS.accountNumber,
    account_name: OFFICIAL_BUSINESS.accountName,
    whatsapp_number: OFFICIAL_BUSINESS.whatsappNumber,
    contact_email: OFFICIAL_BUSINESS.contactEmail,
  };

  const upsertConfig = db.prepare(
    `INSERT OR IGNORE INTO config (key, value) VALUES (?, ?)`
  );
  for (const [k, v] of Object.entries(defaultConfig)) {
    upsertConfig.run(k, v);
  }

  const subjects: Array<[string, string, number, string, number]> = [
    ['ENG', 'Use of English', 1, 'Comprehension, Lexis & Structure, Oral Forms, and Summary skills.', 1],
    ['MTH', 'Mathematics', 0, 'Number bases, Algebra, Geometry, Trigonometry, Calculus, and Statistics.', 2],
    ['BIO', 'Biology', 0, 'Cell biology, Genetics, Ecology, Anatomy, Physiology, and Evolution.', 3],
    ['CHM', 'Chemistry', 0, 'Atomic structure, Stoichiometry, Acids & Bases, Organic & Physical Chemistry.', 4],
    ['PHY', 'Physics', 0, 'Mechanics, Waves, Optics, Electricity, Magnetism, and Modern Physics.', 5],
    ['ECO', 'Economics', 0, 'Price theory, National income, Banking, International trade, and Development.', 6],
    ['GOV', 'Government', 0, 'Political systems, Nigerian federalism, Constitutions, and International orgs.', 7],
    ['LIT', 'Literature in English', 0, 'Literary appreciation, Drama, Prose, Poetry, and Figurative language.', 8],
    ['COM', 'Commerce', 0, 'Trade, Banking, Insurance, Transportation, and Business communication.', 9],
    ['ACC', 'Financial Accounting', 0, 'Double entry, Trial balance, Final accounts, and Partnerships.', 10],
    ['GEO', 'Geography', 0, 'Map reading, Physical geography, Human settlement, and Regional studies.', 11],
    ['AGR', 'Agricultural Science', 0, 'Soil science, Crop production, Animal husbandry, and Agricultural economics.', 12],
  ];

  const insertSubject = db.prepare(
    `INSERT OR IGNORE INTO subjects (code, name, is_compulsory, description, display_order) VALUES (?, ?, ?, ?, ?)`
  );
  for (const s of subjects) {
    insertSubject.run(...s);
  }
}

export function getConfigMap(): Record<string, string> {
  const rows = db.prepare(`SELECT key, value FROM config`).all() as Array<{ key: string; value: string }>;
  const map: Record<string, string> = {};
  for (const row of rows) map[row.key] = row.value;
  return map;
}

export function logAudit(params: {
  actorId?: number | null;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  try {
    db.prepare(
      `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details_json, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      params.actorId ?? null,
      params.actorRole ?? 'system',
      params.action,
      params.entityType,
      params.entityId != null ? String(params.entityId) : null,
      JSON.stringify(params.details ?? {}),
      params.ipAddress ?? null
    );
  } catch (err) {
    console.error('Audit log write failed:', err);
  }
}
