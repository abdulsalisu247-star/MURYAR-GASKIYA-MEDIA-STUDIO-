import { db } from '../db.ts';
import { hashPassword } from '../crypto.ts';
import { buildEnglishQuestions, buildLiteratureQuestions, type SeedQuestion } from './englishAndLit.ts';
import { buildBiologyQuestions, buildChemistryQuestions, buildPhysicsQuestions } from './sciences.ts';
import { buildMathematicsQuestions, buildEconomicsQuestions, buildGovernmentQuestions } from './mathAndSocial.ts';

export function seedAllData() {
  const existingCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM questions`).get() as { cnt: number }).cnt;

  if (existingCount === 0) {
    const subjectRows = db.prepare(`SELECT id, name FROM subjects`).all() as Array<{ id: number; name: string }>;
    const subjectIdByName = new Map<string, number>(subjectRows.map((s) => [s.name, s.id]));

    const banks: Array<[string, SeedQuestion[]]> = [
      ['Use of English', buildEnglishQuestions()],
      ['Mathematics', buildMathematicsQuestions()],
      ['Biology', buildBiologyQuestions()],
      ['Chemistry', buildChemistryQuestions()],
      ['Physics', buildPhysicsQuestions()],
      ['Economics', buildEconomicsQuestions()],
      ['Government', buildGovernmentQuestions()],
      ['Literature in English', buildLiteratureQuestions()],
    ];

    const insertQ = db.prepare(`
      INSERT INTO questions (
        subject_id, topic, question_text,
        option_a, option_b, option_c, option_d,
        correct_option, explanation, source_type, difficulty
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'original_practice', ?)
    `);

    const seedTx = db.transaction(() => {
      for (const [subjectName, questions] of banks) {
        const sid = subjectIdByName.get(subjectName);
        if (!sid) continue;
        for (const q of questions) {
          insertQ.run(
            sid,
            q.topic,
            q.question_text,
            q.option_a,
            q.option_b,
            q.option_c,
            q.option_d,
            q.correct_option,
            q.explanation,
            q.difficulty
          );
        }
      }
    });

    seedTx();
    console.log('Seeded 800 original practice questions across 8 JAMB subjects.');
  }

  // Optional env-configured initial admin bootstrap (never hardcoded in code)
  const envEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const envPass = process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim();
  if (envEmail && envPass && envPass.length >= 8) {
    const existingAdmin = db.prepare(`SELECT id FROM users WHERE role = 'admin' AND email = ?`).get(envEmail) as { id: number } | undefined;
    if (!existingAdmin) {
      db.prepare(`
        INSERT INTO users (role, full_name, email, phone, password_hash, account_status)
        VALUES ('admin', ?, ?, ?, ?, 'approved')
      `).run('Platform Administrator', envEmail, '07065903330', hashPassword(envPass));
      console.log(`Initialized administrator account from environment config: ${envEmail}`);
    } else {
      // Env config overrides saved admin password hash if configured
      db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
        hashPassword(envPass),
        existingAdmin.id
      );
    }
  }
}
