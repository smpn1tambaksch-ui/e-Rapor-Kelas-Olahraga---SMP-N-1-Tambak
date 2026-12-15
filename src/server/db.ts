import 'dotenv/config';
import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateFitnessInput } from '../shared/fitnessCalc.ts';
import type {
  FitnessComponent,
  FitnessRubricParam,
  FitnessRunRubricRow,
  UserRole,
} from '../shared/types.ts';
import { SEED_CABOR, SEED_STUDENTS, generateRunRubricRows } from './seedData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const PROJECT_ROOT = path.resolve(__dirname, '../..');
export const DATA_DIR = process.env.DATA_DIR?.trim()
  ? path.resolve(process.env.DATA_DIR.trim())
  : path.resolve(PROJECT_ROOT, 'data');
export const DB_PATH = path.join(DATA_DIR, 'erapor_kko.db');
export const BACKUPS_DIR = path.join(DATA_DIR, 'backups');

let dbInstance: Database.Database | null = null;
let freshDatabaseFlag = false;
let autoBackupTimer: ReturnType<typeof setInterval> | null = null;

export function isFreshDatabase(): boolean {
  return freshDatabaseFlag;
}

export function clearFreshDatabase(): void {
  freshDatabaseFlag = false;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function getDb(): Database.Database {
  if (!dbInstance) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    dbInstance = new Database(DB_PATH);
    dbInstance.pragma('journal_mode = WAL');
    dbInstance.pragma('foreign_keys = ON');
    ensureSchema(dbInstance);
    seedIfEmpty(dbInstance);
    console.log(`[DB] Database SQLite aktif: ${DB_PATH}`);
  }
  return dbInstance;
}

export function resetDbConnection(): void {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore close errors
    }
    dbInstance = null;
  }
}

function ensureSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS school_info (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      npsn TEXT NOT NULL DEFAULT '20302030',
      name TEXT NOT NULL DEFAULT 'SEKOLAH MENENGAH PERTAMA NEGERI 1 TAMBAK',
      address TEXT NOT NULL DEFAULT 'Jl. Watuagung, Kamulyan, Tambak, Banyumas 53196',
      district TEXT NOT NULL DEFAULT 'Tambak',
      regency TEXT NOT NULL DEFAULT 'Banyumas',
      province TEXT NOT NULL DEFAULT 'Jawa Tengah',
      postal_code TEXT NOT NULL DEFAULT '53196',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      website TEXT NOT NULL DEFAULT '',
      headmaster_name TEXT NOT NULL DEFAULT 'Sad Diana Puji Hartono, S.Pd., M.Si.',
      headmaster_nip TEXT NOT NULL DEFAULT '197307022000121003',
      logo_data TEXT,
      headmaster_sign_data TEXT,
      stamp_data TEXT,
      high_threshold REAL NOT NULL DEFAULT 85,
      low_threshold REAL NOT NULL DEFAULT 75,
      dummy_data_present INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS semesters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      semester_number TEXT NOT NULL DEFAULT '1',
      is_active INTEGER NOT NULL DEFAULT 0,
      report_date TEXT NOT NULL DEFAULT '18 Desember 2026',
      report_place TEXT NOT NULL DEFAULT 'Tambak',
      input_open INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      nip TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      roles_json TEXT NOT NULL DEFAULT '["pendamping"]',
      is_active INTEGER NOT NULL DEFAULT 1,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      photo_data TEXT,
      last_seen_at TEXT
    );

    CREATE TABLE IF NOT EXISTS classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      level TEXT NOT NULL,
      fase TEXT NOT NULL DEFAULT 'D',
      sort_order INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS class_wali_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(semester_id, class_id)
    );

    CREATE TABLE IF NOT EXISTS cabor (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS cabor_components (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cabor_id INTEGER NOT NULL REFERENCES cabor(id) ON DELETE CASCADE,
      code TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      weight REAL NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nis TEXT NOT NULL DEFAULT '',
      nisn TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL,
      gender TEXT NOT NULL CHECK (gender IN ('L', 'P')),
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
      cabor_id INTEGER REFERENCES cabor(id) ON DELETE SET NULL,
      address TEXT NOT NULL DEFAULT '',
      birth_place TEXT NOT NULL DEFAULT '',
      birth_date TEXT NOT NULL DEFAULT '',
      parent_name TEXT NOT NULL DEFAULT '',
      photo_data TEXT,
      is_dummy INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS pendamping_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      cabor_id INTEGER NOT NULL REFERENCES cabor(id) ON DELETE CASCADE,
      class_id INTEGER REFERENCES classes(id) ON DELETE CASCADE,
      student_ids_json TEXT
    );

    CREATE TABLE IF NOT EXISTS skill_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      cabor_id INTEGER NOT NULL REFERENCES cabor(id) ON DELETE CASCADE,
      component_id INTEGER NOT NULL REFERENCES cabor_components(id) ON DELETE CASCADE,
      score REAL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(semester_id, student_id, component_id)
    );

    CREATE TABLE IF NOT EXISTS skill_summaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      cabor_id INTEGER NOT NULL REFERENCES cabor(id) ON DELETE CASCADE,
      final_score REAL,
      description TEXT NOT NULL DEFAULT '',
      is_manual_description INTEGER NOT NULL DEFAULT 0,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(semester_id, student_id, cabor_id)
    );

    CREATE TABLE IF NOT EXISTS pjok_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      score REAL,
      description TEXT NOT NULL DEFAULT '',
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(semester_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS fitness_components (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      unit TEXT NOT NULL,
      input_type TEXT NOT NULL CHECK (input_type IN ('mmss', 'decimal', 'integer')),
      min_value REAL NOT NULL DEFAULT 0,
      max_value REAL NOT NULL DEFAULT 9999,
      sort_order INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS fitness_rubric_params (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      component_id INTEGER NOT NULL REFERENCES fitness_components(id) ON DELETE CASCADE,
      gender TEXT NOT NULL CHECK (gender IN ('L', 'P')),
      calc_mode TEXT NOT NULL CHECK (calc_mode IN ('table_run', 'formula_reps')),
      base_score REAL NOT NULL DEFAULT 80,
      min_score REAL NOT NULL DEFAULT 50,
      max_score REAL NOT NULL DEFAULT 100,
      ref_reps INTEGER NOT NULL DEFAULT 18,
      UNIQUE(component_id, gender)
    );

    CREATE TABLE IF NOT EXISTS fitness_run_rubrics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      component_id INTEGER NOT NULL REFERENCES fitness_components(id) ON DELETE CASCADE,
      gender TEXT NOT NULL CHECK (gender IN ('L', 'P')),
      score INTEGER NOT NULL,
      threshold_seconds REAL NOT NULL,
      UNIQUE(component_id, gender, score)
    );

    CREATE TABLE IF NOT EXISTS fitness_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      min_score REAL NOT NULL,
      max_score REAL NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1,
      color_hex TEXT NOT NULL DEFAULT '#16A34A'
    );

    CREATE TABLE IF NOT EXISTS fitness_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      component_id INTEGER NOT NULL REFERENCES fitness_components(id) ON DELETE CASCADE,
      raw_input TEXT NOT NULL DEFAULT '',
      numeric_value REAL,
      computed_score REAL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(semester_id, student_id, component_id)
    );

    CREATE TABLE IF NOT EXISTS homeroom_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      sick_days INTEGER NOT NULL DEFAULT 0,
      permission_days INTEGER NOT NULL DEFAULT 0,
      absent_days INTEGER NOT NULL DEFAULT 0,
      wali_note TEXT NOT NULL DEFAULT '',
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(semester_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      expires_at TEXT NOT NULL,
      last_active_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT ''
    );
  `);
}

function seedIfEmpty(db: Database.Database): void {
  const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const seededMeta = db.prepare(`SELECT value FROM app_meta WHERE key = 'seeded_at'`).get() as
    | { value: string }
    | undefined;

  if (userCount > 0) {
    if (!seededMeta) {
      db.prepare(`INSERT OR IGNORE INTO app_meta (key, value) VALUES ('seeded_at', datetime('now'))`).run();
    }
    freshDatabaseFlag = false;
    return;
  }

  if (seededMeta) {
    freshDatabaseFlag = false;
    return;
  }

  const insertAll = db.transaction(() => {
    // 1. School info
    db.prepare(`
      INSERT INTO school_info (id, npsn, name, address, district, regency, province, postal_code, headmaster_name, headmaster_nip, high_threshold, low_threshold, dummy_data_present)
      VALUES (1, '20302030', 'Sekolah Menengah Pertama Negeri 1 Tambak', 'Jl. Watuagung, Kamulyan, Tambak, Banyumas 53196', 'Tambak', 'Banyumas', 'Jawa Tengah', '53196', 'Sad Diana Puji Hartono, S.Pd., M.Si.', '197307022000121003', 85, 75, 1)
    `).run();

    // 2. Semesters
    const sem1 = db.prepare(`
      INSERT INTO semesters (code, label, academic_year, semester_number, is_active, report_date, report_place, input_open)
      VALUES ('20261', '2026/2027 Ganjil', '2026/2027', '1', 1, '18 Desember 2026', 'Tambak', 1)
    `).run();
    const semId = Number(sem1.lastInsertRowid);

    db.prepare(`
      INSERT INTO semesters (code, label, academic_year, semester_number, is_active, report_date, report_place, input_open)
      VALUES ('20262', '2026/2027 Genap', '2026/2027', '2', 0, '19 Juni 2027', 'Tambak', 1)
    `).run();

    // 3. Users
    const adminHash = hashPassword('administrator');
    const teacherHash = hashPassword('guru123');

    const insertUser = db.prepare(`
      INSERT INTO users (username, password_hash, full_name, nip, email, phone, roles_json, is_active, must_change_password)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);

    insertUser.run('administrator', adminHash, 'Administrator KKO', '', 'admin@smpn1tambak.sch.id', '', JSON.stringify(['admin']), 1);
    const uPjok = Number(insertUser.run('guru.olahraga', teacherHash, 'Roni Ardiansyah, S.Pd.', '198805142019031004', 'roni@smpn1tambak.sch.id', '081234567001', JSON.stringify(['guru_olahraga']), 0).lastInsertRowid);
    const uVoli = Number(insertUser.run('pendamping.voli', teacherHash, 'Budi Santoso, S.Pd.', '198601102014021001', '', '', JSON.stringify(['pendamping']), 0).lastInsertRowid);
    const uBola = Number(insertUser.run('pendamping.bola', teacherHash, 'Ahmad Fauzi, S.Or.', '199004222019031002', '', '', JSON.stringify(['pendamping']), 0).lastInsertRowid);
    const uSilat = Number(insertUser.run('pendamping.silat', teacherHash, 'Siti Aminah, S.Pd.', '199208152020122005', '', '', JSON.stringify(['pendamping']), 0).lastInsertRowid);
    const uBadminton = Number(insertUser.run('pendamping.badminton', teacherHash, 'Hendra Wijaya, S.Pd.', '198911032019031003', '', '', JSON.stringify(['pendamping']), 0).lastInsertRowid);
    const uKarate = Number(insertUser.run('pendamping.karate', teacherHash, 'Teguh Prakoso, S.Pd.', '199103272022211002', '', '', JSON.stringify(['pendamping']), 0).lastInsertRowid);
    const uWali7 = Number(insertUser.run('wali.kelas7', teacherHash, 'Lia Ngatiatul Munawaroh, S.Pd.', '199710172023212006', '', '', JSON.stringify(['wali_kelas']), 0).lastInsertRowid);
    const uWali8 = Number(insertUser.run('wali.kelas8', teacherHash, 'Dwi Wahyuni, S.Pd.', '198709122015022003', '', '', JSON.stringify(['wali_kelas']), 0).lastInsertRowid);

    // Unused variable guard
    void uPjok;

    // 4. Classes
    const insClass = db.prepare(`INSERT INTO classes (name, level, fase, sort_order) VALUES (?, ?, 'D', ?)`);
    const cls7Id = Number(insClass.run('Kelas 7 KKO', '7', 1).lastInsertRowid);
    const cls8Id = Number(insClass.run('Kelas 8 KKO', '8', 2).lastInsertRowid);

    db.prepare(`INSERT INTO class_wali_assignments (semester_id, class_id, user_id) VALUES (?, ?, ?)`).run(semId, cls7Id, uWali7);
    db.prepare(`INSERT INTO class_wali_assignments (semester_id, class_id, user_id) VALUES (?, ?, ?)`).run(semId, cls8Id, uWali8);

    // 5. Cabor + Components
    const insCabor = db.prepare(`INSERT INTO cabor (name, description, sort_order, is_active) VALUES (?, ?, ?, 1)`);
    const insComp = db.prepare(`INSERT INTO cabor_components (cabor_id, code, name, description, weight, sort_order) VALUES (?, ?, ?, ?, 1, ?)`);
    const caborMap = new Map<string, number>();

    SEED_CABOR.forEach((c, idx) => {
      const cId = Number(insCabor.run(c.name, c.description, idx + 1).lastInsertRowid);
      caborMap.set(c.name, cId);
      c.components.forEach((comp, cIdx) => {
        insComp.run(cId, comp.code, comp.name, comp.description, cIdx + 1);
      });
    });

    // Pendamping assignments
    const insPendamping = db.prepare(`INSERT INTO pendamping_assignments (semester_id, user_id, cabor_id, class_id, student_ids_json) VALUES (?, ?, ?, NULL, NULL)`);
    insPendamping.run(semId, uVoli, caborMap.get('Bola Voli')!);
    insPendamping.run(semId, uBola, caborMap.get('Sepak Bola')!);
    insPendamping.run(semId, uSilat, caborMap.get('Pencak Silat')!);
    insPendamping.run(semId, uBadminton, caborMap.get('Bulu Tangkis')!);
    insPendamping.run(semId, uKarate, caborMap.get('Karate')!);

    // 6. Fitness Components, Rubric Params, Run Rubrics, Categories
    const insFitComp = db.prepare(`
      INSERT INTO fitness_components (key, name, unit, input_type, min_value, max_value, sort_order, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);
    const fc600 = Number(insFitComp.run('lari_600m', 'Lari 600 m', 'menit:detik', 'mmss', 60, 600, 1).lastInsertRowid);
    const fc40 = Number(insFitComp.run('lari_40m', 'Lari 40 m', 'detik', 'decimal', 3, 30, 2).lastInsertRowid);
    const fcPush = Number(insFitComp.run('push_up', 'Push Up', 'kali', 'integer', 0, 200, 3).lastInsertRowid);
    const fcSit = Number(insFitComp.run('sit_up', 'Sit Up', 'kali', 'integer', 0, 200, 4).lastInsertRowid);
    const fcBack = Number(insFitComp.run('back_up', 'Back Up', 'kali', 'integer', 0, 200, 5).lastInsertRowid);

    const insParam = db.prepare(`
      INSERT INTO fitness_rubric_params (component_id, gender, calc_mode, base_score, min_score, max_score, ref_reps)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const gender of ['L', 'P'] as const) {
      insParam.run(fc600, gender, 'table_run', 80, 50, 100, 0);
      insParam.run(fc40, gender, 'table_run', 80, 50, 100, 0);
      const ref = gender === 'L' ? 18 : 14;
      insParam.run(fcPush, gender, 'formula_reps', 80, 50, 100, ref);
      insParam.run(fcSit, gender, 'formula_reps', 80, 50, 100, ref);
      insParam.run(fcBack, gender, 'formula_reps', 80, 50, 100, ref);
    }

    const insRunRow = db.prepare(`
      INSERT INTO fitness_run_rubrics (component_id, gender, score, threshold_seconds)
      VALUES (?, ?, ?, ?)
    `);
    for (const gender of ['L', 'P'] as const) {
      for (const r of generateRunRubricRows('lari_600m', gender)) {
        insRunRow.run(fc600, gender, r.score, r.threshold_seconds);
      }
      for (const r of generateRunRubricRows('lari_40m', gender)) {
        insRunRow.run(fc40, gender, r.score, r.threshold_seconds);
      }
    }

    const insCat = db.prepare(`INSERT INTO fitness_categories (name, min_score, max_score, sort_order, color_hex) VALUES (?, ?, ?, ?, ?)`);
    insCat.run('Kurang', 0, 69.99, 1, '#DC2626');
    insCat.run('Cukup', 70, 79.99, 2, '#D97706');
    insCat.run('Baik', 80, 89.99, 3, '#0284C7');
    insCat.run('Sangat Baik', 90, 100, 4, '#16A34A');

    // Load fitness metadata for evaluating initial fitness scores
    const fitComps = db.prepare(`SELECT * FROM fitness_components ORDER BY sort_order`).all() as FitnessComponent[];
    const fitParams = db.prepare(`SELECT * FROM fitness_rubric_params`).all() as FitnessRubricParam[];
    const fitRunRows = db.prepare(`SELECT * FROM fitness_run_rubrics`).all() as FitnessRunRubricRow[];
    const fitCompByKey = new Map(fitComps.map((c) => [c.key, c]));

    // 7. Students & initial fitness scores
    const insStudent = db.prepare(`
      INSERT INTO students (nis, nisn, name, gender, class_id, cabor_id, address, is_dummy, is_active)
      VALUES (?, ?, ?, ?, ?, ?, 'Tambak, Banyumas', 1, 1)
    `);
    const insFitScore = db.prepare(`
      INSERT INTO fitness_scores (semester_id, student_id, component_id, raw_input, numeric_value, computed_score, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    SEED_STUDENTS.forEach((s) => {
      const classId = s.classLevel === '7' ? cls7Id : cls8Id;
      const caborId = caborMap.get(s.caborName) ?? null;
      const stId = Number(insStudent.run('', '', s.name.trim(), s.gender, classId, caborId).lastInsertRowid);

      if (s.fitness) {
        const waliId = s.classLevel === '7' ? uWali7 : uWali8;
        const entries: Array<[string, string | undefined]> = [
          ['lari_600m', s.fitness.lari_600m],
          ['lari_40m', s.fitness.lari_40m],
          ['push_up', s.fitness.push_up],
          ['sit_up', s.fitness.sit_up],
          ['back_up', s.fitness.back_up],
        ];
        for (const [key, raw] of entries) {
          if (!raw) continue;
          const comp = fitCompByKey.get(key);
          if (!comp) continue;
          const evaluated = evaluateFitnessInput(raw, s.gender, comp, fitParams, fitRunRows);
          if (evaluated.valid && !evaluated.empty) {
            insFitScore.run(
              semId,
              stId,
              comp.id,
              evaluated.normalizedInput,
              evaluated.numericValue,
              evaluated.score,
              waliId
            );
          }
        }
      }
    });

    db.prepare(`INSERT OR IGNORE INTO app_meta (key, value) VALUES ('seeded_at', datetime('now'))`).run();
  });

  insertAll();
  freshDatabaseFlag = true;
}

export function formatBackupTimestamp(date = new Date(), withSeconds = false): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const base = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}`;
  return withSeconds ? `${base}${pad(date.getSeconds())}` : base;
}

export async function runAutoBackup(): Promise<string> {
  const db = getDb();
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }
  db.pragma('wal_checkpoint(TRUNCATE)');

  const filename = `erapor_kko_${formatBackupTimestamp(new Date())}.db`;
  const targetPath = path.resolve(BACKUPS_DIR, filename);
  if (!targetPath.startsWith(BACKUPS_DIR + path.sep)) {
    throw new Error('Lokasi file backup tidak valid.');
  }

  await db.backup(targetPath);

  const autoBackups = fs
    .readdirSync(BACKUPS_DIR)
    .filter((name) => /^erapor_kko_\d{8}_\d{4}\.db$/.test(name))
    .map((name) => {
      const fullPath = path.join(BACKUPS_DIR, name);
      const stat = fs.statSync(fullPath);
      return { name, fullPath, mtimeMs: stat.mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));

  for (const oldFile of autoBackups.slice(14)) {
    try {
      fs.unlinkSync(oldFile.fullPath);
    } catch {
      // ignore unlink error on locked file
    }
  }

  return targetPath;
}

export function startAutoBackupScheduler(): void {
  if (autoBackupTimer) return;
  const sixHoursMs = 6 * 60 * 60 * 1000;
  autoBackupTimer = setInterval(() => {
    void runAutoBackup().catch((err) => {
      console.error('[Backup] Auto-backup berkala gagal:', err);
    });
  }, sixHoursMs);
  autoBackupTimer.unref();
}

export function purgeExpiredSessions(db = getDb()): number {
  const info = db.prepare(`DELETE FROM sessions WHERE datetime(expires_at) <= datetime('now')`).run();
  return info.changes;
}

export function recalculateAllFitnessScores(db: Database.Database, semesterId?: number): void {
  const fitComps = db.prepare(`SELECT * FROM fitness_components WHERE is_active = 1`).all() as FitnessComponent[];
  const fitParams = db.prepare(`SELECT * FROM fitness_rubric_params`).all() as FitnessRubricParam[];
  const fitRunRows = db.prepare(`SELECT * FROM fitness_run_rubrics`).all() as FitnessRunRubricRow[];
  const compMap = new Map(fitComps.map((c) => [c.id, c]));

  const rows = semesterId
    ? (db.prepare(`
        SELECT fs.id, fs.raw_input, fs.component_id, s.gender
        FROM fitness_scores fs
        JOIN students s ON s.id = fs.student_id
        WHERE fs.semester_id = ?
      `).all(semesterId) as Array<{ id: number; raw_input: string; component_id: number; gender: 'L' | 'P' }>)
    : (db.prepare(`
        SELECT fs.id, fs.raw_input, fs.component_id, s.gender
        FROM fitness_scores fs
        JOIN students s ON s.id = fs.student_id
      `).all() as Array<{ id: number; raw_input: string; component_id: number; gender: 'L' | 'P' }>);

  const upd = db.prepare(`UPDATE fitness_scores SET numeric_value = ?, computed_score = ? WHERE id = ?`);
  const tx = db.transaction(() => {
    for (const row of rows) {
      const comp = compMap.get(row.component_id);
      if (!comp) continue;
      const ev = evaluateFitnessInput(row.raw_input, row.gender, comp, fitParams, fitRunRows);
      if (ev.valid && !ev.empty) {
        upd.run(ev.numericValue, ev.score, row.id);
      }
    }
  });
  tx();
}

export function parseRoles(rolesJson: string): UserRole[] {
  try {
    const arr = JSON.parse(rolesJson);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}
