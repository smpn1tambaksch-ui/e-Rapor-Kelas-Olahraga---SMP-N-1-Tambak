import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import express from 'express';
import ExcelJS from 'exceljs';
import multer from 'multer';
import {
  buildSkillDescription,
  evaluateFitnessInput,
  getFitnessCategory,
} from '../shared/fitnessCalc.ts';
import type {
  AuthUser,
  CaborComponent,
  FitnessCategory,
  FitnessComponent,
  FitnessRubricParam,
  FitnessRunRubricRow,
  Semester,
  Student,
  UserRole,
} from '../shared/types.ts';
import {
  BACKUPS_DIR,
  DB_PATH,
  clearFreshDatabase,
  formatBackupTimestamp,
  getDb,
  hashPassword,
  isFreshDatabase,
  parseRoles,
  purgeExpiredSessions,
  recalculateAllFitnessScores,
  resetDbConnection,
  verifyPassword,
} from './db.ts';
import {
  generateFitnessTemplateWorkbook,
  generateMonitoringIncompleteWorkbook,
  generateSkillTemplateWorkbook,
  generateStudentsWorkbook,
  generateTeachersWorkbook,
  getCellText,
  isCellFormula,
} from './excel.ts';

interface AuthedRequest extends Request {
  auth?: {
    token: string;
    user: AuthUser;
    semester: Semester;
  };
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

function hasAnyRole(user: AuthUser, allowed: UserRole[]): boolean {
  return user.roles.some((r) => allowed.includes(r));
}

function getActiveSemester(db: ReturnType<typeof getDb>): Semester {
  const active = db.prepare(`SELECT * FROM semesters WHERE is_active = 1 LIMIT 1`).get() as Semester | undefined;
  if (active) return active;
  return db.prepare(`SELECT * FROM semesters ORDER BY id DESC LIMIT 1`).get() as Semester;
}

function authMiddleware(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) {
    res.status(401).json({ error: 'Sesi login tidak ditemukan. Silakan masuk kembali.' });
    return;
  }
  const token = match[1].trim();
  const db = getDb();
  const session = db
    .prepare(`SELECT * FROM sessions WHERE token = ? AND datetime(expires_at) > datetime('now')`)
    .get(token) as { token: string; user_id: number; semester_id: number } | undefined;

  if (!session) {
    res.status(401).json({ error: 'Sesi telah berakhir. Silakan login ulang.' });
    return;
  }

  const userRow = db
    .prepare(`SELECT * FROM users WHERE id = ? AND is_active = 1`)
    .get(session.user_id) as
    | {
        id: number;
        username: string;
        full_name: string;
        nip: string;
        email: string;
        phone: string;
        roles_json: string;
        must_change_password: number;
        photo_data: string | null;
      }
    | undefined;

  if (!userRow) {
    res.status(401).json({ error: 'Akun pengguna tidak aktif atau tidak ditemukan.' });
    return;
  }

  const semester =
    (db.prepare(`SELECT * FROM semesters WHERE id = ?`).get(session.semester_id) as Semester | undefined) ||
    getActiveSemester(db);

  db.prepare(
    `UPDATE sessions SET last_active_at = CURRENT_TIMESTAMP, expires_at = datetime('now', '+7 days') WHERE token = ?`
  ).run(token);
  db.prepare(`UPDATE users SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ?`).run(userRow.id);

  const authUser: AuthUser = {
    id: userRow.id,
    username: userRow.username,
    full_name: userRow.full_name,
    nip: userRow.nip,
    email: userRow.email,
    phone: userRow.phone,
    roles: parseRoles(userRow.roles_json),
    must_change_password: Boolean(userRow.must_change_password),
    photo_data: userRow.photo_data,
  };

  if (
    authUser.must_change_password &&
    !req.path.startsWith('/auth/change-password') &&
    !req.path.startsWith('/auth/logout') &&
    !req.path.startsWith('/auth/me')
  ) {
    res.status(403).json({
      error: 'Anda wajib mengganti password bawaan terlebih dahulu.',
      must_change_password: true,
    });
    return;
  }

  req.auth = { token, user: authUser, semester };
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth || !hasAnyRole(req.auth.user, roles)) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk fitur ini.' });
      return;
    }
    next();
  };
}

function normalizeNameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

type PendampingAssignmentLite = {
  cabor_id: number;
  class_id: number | null;
  student_ids_json: string | null;
};

function getAllowedSkillContext(db: ReturnType<typeof getDb>, user: AuthUser, semesterId: number) {
  const allCabors = db.prepare(`SELECT * FROM cabor WHERE is_active = 1 ORDER BY sort_order, id`).all() as Array<{
    id: number;
    name: string;
  }>;
  const allClasses = db.prepare(`SELECT * FROM classes ORDER BY sort_order, id`).all() as Array<{
    id: number;
    name: string;
    level: string;
  }>;

  if (hasAnyRole(user, ['admin', 'guru_olahraga'])) {
    return { cabors: allCabors, classes: allClasses, assignments: null };
  }

  const assigns = db
    .prepare(`SELECT * FROM pendamping_assignments WHERE semester_id = ? AND user_id = ?`)
    .all(semesterId, user.id) as Array<{
    cabor_id: number;
    class_id: number | null;
    student_ids_json: string | null;
  }>;

  const allowedCaborIds = new Set(assigns.map((a) => a.cabor_id));
  const cabors = allCabors.filter((c) => allowedCaborIds.has(c.id));
  return { cabors, classes: allClasses, assignments: assigns };
}

function filterStudentsByAssignment<T extends { id: number; class_id: number }>(
  students: T[],
  caborId: number,
  assignments: PendampingAssignmentLite[] | null
): T[] {
  if (!assignments) return students;
  const relevant = assignments.filter((a) => a.cabor_id === caborId);
  if (relevant.length === 0) return [];
  if (relevant.some((a) => !a.class_id && !a.student_ids_json)) {
    return students;
  }
  const allowedIds = new Set<number>();
  const allowedClassIds = new Set<number>();
  for (const a of relevant) {
    if (a.student_ids_json) {
      try {
        const parsed = JSON.parse(a.student_ids_json) as number[];
        parsed.forEach((id) => allowedIds.add(id));
      } catch {
        // ignore
      }
    } else if (a.class_id) {
      allowedClassIds.add(a.class_id);
    }
  }
  return students.filter((s) => allowedIds.has(s.id) || allowedClassIds.has(s.class_id));
}

function computeMonitoringData(db: ReturnType<typeof getDb>, semesterId: number, user: AuthUser) {
  const school = db.prepare(`SELECT * FROM school_info WHERE id = 1`).get() as {
    high_threshold: number;
    low_threshold: number;
  };
  void school;

  const totalUsers = (db.prepare(`SELECT COUNT(*) as c FROM users WHERE is_active = 1`).get() as { c: number }).c;
  const onlineUsers = (
    db
      .prepare(
        `SELECT COUNT(DISTINCT user_id) as c FROM sessions WHERE datetime(last_active_at) >= datetime('now', '-30 minutes')`
      )
      .get() as { c: number }
  ).c;
  const pendampingCount = (
    db
      .prepare(`SELECT COUNT(DISTINCT user_id) as c FROM pendamping_assignments WHERE semester_id = ?`)
      .get(semesterId) as { c: number }
  ).c;
  const studentCount = (db.prepare(`SELECT COUNT(*) as c FROM students WHERE is_active = 1`).get() as { c: number }).c;
  const classCount = (db.prepare(`SELECT COUNT(*) as c FROM classes`).get() as { c: number }).c;
  const caborCount = (db.prepare(`SELECT COUNT(*) as c FROM cabor WHERE is_active = 1`).get() as { c: number }).c;
  const componentCount = (db.prepare(`SELECT COUNT(*) as c FROM cabor_components`).get() as { c: number }).c;

  const monitoringRows: Array<{
    no: number;
    activity: string;
    category: string;
    filled: number;
    total: number;
    percent: number;
    status: 'Sudah dikerjakan' | 'Belum dikerjakan';
  }> = [];

  const incompleteDetails: Array<{
    teacher_name: string;
    role_label: string;
    target_label: string;
    filled: number;
    total: number;
    percent: number;
  }> = [];

  let rowNo = 1;

  // 1. Progress per Cabor & Pendamping
  const cabors = db.prepare(`SELECT * FROM cabor WHERE is_active = 1 ORDER BY sort_order, id`).all() as Array<{
    id: number;
    name: string;
  }>;

  const allAssignments = db
    .prepare(
      `SELECT pa.*, u.full_name as user_name, c.name as class_name
       FROM pendamping_assignments pa
       JOIN users u ON u.id = pa.user_id
       LEFT JOIN classes c ON c.id = pa.class_id
       WHERE pa.semester_id = ?`
    )
    .all(semesterId) as Array<{
    id: number;
    user_id: number;
    user_name: string;
    cabor_id: number;
    class_id: number | null;
    class_name: string | null;
    student_ids_json: string | null;
  }>;

  const userIsPendampingOnly =
    hasAnyRole(user, ['pendamping']) && !hasAnyRole(user, ['admin', 'guru_olahraga']);

  for (const cb of cabors) {
    const cbAssigns = allAssignments.filter((a) => a.cabor_id === cb.id);
    if (userIsPendampingOnly && !cbAssigns.some((a) => a.user_id === user.id)) {
      continue;
    }

    const totalSt = (
      db.prepare(`SELECT COUNT(*) as c FROM students WHERE is_active = 1 AND cabor_id = ?`).get(cb.id) as { c: number }
    ).c;

    const filledSt = (
      db
        .prepare(
          `SELECT COUNT(DISTINCT ss.student_id) as c
           FROM skill_summaries ss
           JOIN students s ON s.id = ss.student_id
           WHERE ss.semester_id = ? AND ss.cabor_id = ? AND ss.final_score IS NOT NULL AND s.is_active = 1`
        )
        .get(semesterId, cb.id) as { c: number }
    ).c;

    const pct = totalSt > 0 ? Math.round((filledSt / totalSt) * 1000) / 10 : 0;
    const teacherNames = cbAssigns.map((a) => a.user_name).join(', ') || 'Belum ditugaskan';

    monitoringRows.push({
      no: rowNo++,
      activity: `Input Nilai Keterampilan ${cb.name} (${teacherNames})`,
      category: 'Keterampilan Cabor',
      filled: filledSt,
      total: totalSt,
      percent: pct,
      status: filledSt > 0 && filledSt >= totalSt ? 'Sudah dikerjakan' : 'Belum dikerjakan',
    });

    if (cbAssigns.length === 0) {
      incompleteDetails.push({
        teacher_name: 'Belum Ditugaskan',
        role_label: 'Pendamping Cabor',
        target_label: cb.name,
        filled: filledSt,
        total: totalSt,
        percent: pct,
      });
    } else {
      for (const assign of cbAssigns) {
        let targetStudents: Array<{ id: number }> = [];
        if (assign.student_ids_json) {
          try {
            const ids = JSON.parse(assign.student_ids_json) as number[];
            if (Array.isArray(ids) && ids.length > 0) {
              targetStudents = db
                .prepare(
                  `SELECT id FROM students WHERE is_active = 1 AND cabor_id = ? AND id IN (${ids.map(() => '?').join(',')})`
                )
                .all(cb.id, ...ids) as Array<{ id: number }>;
            }
          } catch {
            targetStudents = [];
          }
        } else if (assign.class_id) {
          targetStudents = db
            .prepare(`SELECT id FROM students WHERE is_active = 1 AND cabor_id = ? AND class_id = ?`)
            .all(cb.id, assign.class_id) as Array<{ id: number }>;
        } else {
          targetStudents = db
            .prepare(`SELECT id FROM students WHERE is_active = 1 AND cabor_id = ?`)
            .all(cb.id) as Array<{ id: number }>;
        }

        const tTotal = targetStudents.length;
        let tFilled = 0;
        if (tTotal > 0) {
          tFilled = (
            db
              .prepare(
                `SELECT COUNT(DISTINCT student_id) as c FROM skill_summaries
                 WHERE semester_id = ? AND cabor_id = ? AND final_score IS NOT NULL
                 AND student_id IN (${targetStudents.map(() => '?').join(',')})`
              )
              .get(semesterId, cb.id, ...targetStudents.map((s) => s.id)) as { c: number }
          ).c;
        }
        const tPct = tTotal > 0 ? Math.round((tFilled / tTotal) * 1000) / 10 : 0;
        incompleteDetails.push({
          teacher_name: assign.user_name,
          role_label: 'Pendamping Cabor',
          target_label: assign.class_name ? `${cb.name} (${assign.class_name})` : cb.name,
          filled: tFilled,
          total: tTotal,
          percent: tPct,
        });
      }
    }
  }

  // 1b. Progress Kehadiran Latihan & Catatan per Cabor & Pendamping
  for (const cb of cabors) {
    const cbAssigns = allAssignments.filter((a) => a.cabor_id === cb.id);
    if (userIsPendampingOnly && !cbAssigns.some((a) => a.user_id === user.id)) {
      continue;
    }

    const totalSt = (
      db.prepare(`SELECT COUNT(*) as c FROM students WHERE is_active = 1 AND cabor_id = ?`).get(cb.id) as { c: number }
    ).c;

    const attFilledSt = (
      db
        .prepare(
          `SELECT COUNT(DISTINCT hr.student_id) as c
           FROM homeroom_records hr
           JOIN students s ON s.id = hr.student_id
           WHERE hr.semester_id = ? AND s.cabor_id = ? AND s.is_active = 1`
        )
        .get(semesterId, cb.id) as { c: number }
    ).c;

    const attPct = totalSt > 0 ? Math.round((attFilledSt / totalSt) * 1000) / 10 : 0;
    const teacherNames = cbAssigns.map((a) => a.user_name).join(', ') || 'Belum ditugaskan';

    monitoringRows.push({
      no: rowNo++,
      activity: `Input Kehadiran Latihan & Catatan ${cb.name} (${teacherNames})`,
      category: 'Kelengkapan Pendamping Cabor',
      filled: attFilledSt,
      total: totalSt,
      percent: attPct,
      status: attFilledSt > 0 && attFilledSt >= totalSt ? 'Sudah dikerjakan' : 'Belum dikerjakan',
    });

    if (cbAssigns.length === 0) {
      incompleteDetails.push({
        teacher_name: 'Belum Ditugaskan',
        role_label: 'Pendamping Cabor (Kehadiran Latihan & Catatan)',
        target_label: cb.name,
        filled: attFilledSt,
        total: totalSt,
        percent: attPct,
      });
    } else {
      const rawCaborStudents = db
        .prepare(`SELECT id, class_id FROM students WHERE is_active = 1 AND cabor_id = ?`)
        .all(cb.id) as Array<{ id: number; class_id: number }>;

      for (const assign of cbAssigns) {
        const targetStudents = filterStudentsByAssignment(rawCaborStudents, cb.id, [assign]);
        const tTotal = targetStudents.length;
        let tFilled = 0;
        if (tTotal > 0) {
          tFilled = (
            db
              .prepare(
                `SELECT COUNT(DISTINCT student_id) as c FROM homeroom_records
                 WHERE semester_id = ?
                 AND student_id IN (${targetStudents.map(() => '?').join(',')})`
              )
              .get(semesterId, ...targetStudents.map((s) => s.id)) as { c: number }
          ).c;
        }
        const tPct = tTotal > 0 ? Math.round((tFilled / tTotal) * 1000) / 10 : 0;
        incompleteDetails.push({
          teacher_name: assign.user_name,
          role_label: 'Pendamping Cabor (Kehadiran Latihan & Catatan)',
          target_label: assign.class_name ? `${cb.name} (${assign.class_name})` : cb.name,
          filled: tFilled,
          total: tTotal,
          percent: tPct,
        });
      }
    }
  }

  // 2. Progress Kebugaran per Kelas / Wali Kelas
  const classes = db
    .prepare(
      `SELECT c.*, u.id as wali_id, u.full_name as wali_name
       FROM classes c
       LEFT JOIN class_wali_assignments cwa ON cwa.class_id = c.id AND cwa.semester_id = ?
       LEFT JOIN users u ON u.id = cwa.user_id
       ORDER BY c.sort_order, c.id`
    )
    .all(semesterId) as Array<{ id: number; name: string; wali_id: number | null; wali_name: string | null }>;

  const activeFitComps = (
    db.prepare(`SELECT COUNT(*) as c FROM fitness_components WHERE is_active = 1`).get() as { c: number }
  ).c;

  for (const cls of classes) {
    if (
      userIsPendampingOnly &&
      !hasAnyRole(user, ['wali_kelas'])
    ) {
      continue;
    }
    if (
      hasAnyRole(user, ['wali_kelas']) &&
      !hasAnyRole(user, ['admin', 'guru_olahraga']) &&
      cls.wali_id !== user.id
    ) {
      continue;
    }

    const totalClsSt = (
      db.prepare(`SELECT COUNT(*) as c FROM students WHERE is_active = 1 AND class_id = ?`).get(cls.id) as { c: number }
    ).c;

    // Fitness filled: students who have at least 1 fitness score
    const fitFilled = (
      db
        .prepare(
          `SELECT COUNT(DISTINCT fs.student_id) as c
           FROM fitness_scores fs
           JOIN students s ON s.id = fs.student_id
           WHERE fs.semester_id = ? AND s.class_id = ? AND s.is_active = 1 AND fs.computed_score IS NOT NULL`
        )
        .get(semesterId, cls.id) as { c: number }
    ).c;

    const fitPct = totalClsSt > 0 ? Math.round((fitFilled / totalClsSt) * 1000) / 10 : 0;
    const waliLabel = cls.wali_name || 'Belum ada wali kelas';

    monitoringRows.push({
      no: rowNo++,
      activity: `Input Nilai Kebugaran ${cls.name} (${waliLabel})`,
      category: 'Kebugaran Jasmani',
      filled: fitFilled,
      total: totalClsSt,
      percent: fitPct,
      status: fitFilled > 0 && fitFilled >= totalClsSt ? 'Sudah dikerjakan' : 'Belum dikerjakan',
    });

    incompleteDetails.push({
      teacher_name: waliLabel,
      role_label: 'Wali Kelas (Kebugaran)',
      target_label: cls.name,
      filled: fitFilled,
      total: totalClsSt,
      percent: fitPct,
    });
  }

  // 3. Kelengkapan data siswa (NISN & NIS)
  if (hasAnyRole(user, ['admin', 'guru_olahraga', 'wali_kelas'])) {
    const completeSt = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM students WHERE is_active = 1 AND TRIM(nisn) != '' AND TRIM(nis) != ''`
        )
        .get() as { c: number }
    ).c;
    const stPct = studentCount > 0 ? Math.round((completeSt / studentCount) * 1000) / 10 : 0;
    monitoringRows.push({
      no: rowNo++,
      activity: 'Kelengkapan Data Induk Siswa (NIS & NISN)',
      category: 'Data Referensi',
      filled: completeSt,
      total: studentCount,
      percent: stPct,
      status: studentCount > 0 && completeSt >= studentCount ? 'Sudah dikerjakan' : 'Belum dikerjakan',
    });
  }

  void activeFitComps;

  return {
    counts: {
      users: totalUsers,
      online: Math.max(1, onlineUsers),
      pendamping: pendampingCount,
      students: studentCount,
      classes: classCount,
      cabor: caborCount,
      components: componentCount,
    },
    monitoringRows,
    incompleteDetails,
  };
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  // ---------------- PUBLIC ROUTES ----------------
  router.get('/public/init', (_req, res) => {
    const db = getDb();
    const school = db.prepare(`SELECT name, npsn, address FROM school_info WHERE id = 1`).get();
    const semesters = db.prepare(`SELECT * FROM semesters ORDER BY is_active DESC, code DESC`).all();
    res.json({ school, semesters });
  });

  router.post('/auth/login', (req, res) => {
    const { username, password, semesterId } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    const db = getDb();
    const userRow = db
      .prepare(`SELECT * FROM users WHERE LOWER(username) = LOWER(?) AND is_active = 1`)
      .get(username.trim()) as
      | {
          id: number;
          username: string;
          password_hash: string;
          full_name: string;
          nip: string;
          email: string;
          phone: string;
          roles_json: string;
          must_change_password: number;
          photo_data: string | null;
        }
      | undefined;

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Username atau password salah.' });
      return;
    }

    const semester =
      (semesterId
        ? (db.prepare(`SELECT * FROM semesters WHERE id = ?`).get(Number(semesterId)) as Semester | undefined)
        : undefined) || getActiveSemester(db);

    if (!semester) {
      res.status(400).json({ error: 'Semester tidak ditemukan.' });
      return;
    }

    purgeExpiredSessions(db);

    const token = crypto.randomBytes(32).toString('hex');
    db.prepare(
      `INSERT INTO sessions (token, user_id, semester_id, expires_at) VALUES (?, ?, ?, datetime('now', '+7 days'))`
    ).run(token, userRow.id, semester.id);

    db.prepare(`UPDATE users SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ?`).run(userRow.id);

    const school = db.prepare(`SELECT * FROM school_info WHERE id = 1`).get();

    const user: AuthUser = {
      id: userRow.id,
      username: userRow.username,
      full_name: userRow.full_name,
      nip: userRow.nip,
      email: userRow.email,
      phone: userRow.phone,
      roles: parseRoles(userRow.roles_json),
      must_change_password: Boolean(userRow.must_change_password),
      photo_data: userRow.photo_data,
    };

    res.json({ token, user, semester, school, freshDatabase: isFreshDatabase() });
  });

  // ---------------- AUTHENTICATED ROUTES ----------------
  router.use(authMiddleware);

  router.post('/auth/logout', (req: AuthedRequest, res) => {
    const db = getDb();
    db.prepare(`DELETE FROM sessions WHERE token = ?`).run(req.auth!.token);
    res.json({ ok: true });
  });

  router.get('/auth/me', (req: AuthedRequest, res) => {
    const db = getDb();
    const school = db.prepare(`SELECT * FROM school_info WHERE id = 1`).get();
    const semesters = db.prepare(`SELECT * FROM semesters ORDER BY is_active DESC, code DESC`).all();
    res.json({
      user: req.auth!.user,
      semester: req.auth!.semester,
      school,
      semesters,
      freshDatabase: isFreshDatabase(),
    });
  });

  router.post('/admin/dismiss-fresh-banner', requireRole('admin'), (_req, res) => {
    clearFreshDatabase();
    res.json({ ok: true });
  });

  router.post('/auth/change-password', (req: AuthedRequest, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
      return;
    }
    const db = getDb();
    const row = db.prepare(`SELECT password_hash FROM users WHERE id = ?`).get(req.auth!.user.id) as {
      password_hash: string;
    };
    if (!req.auth!.user.must_change_password) {
      if (typeof currentPassword !== 'string' || !verifyPassword(currentPassword, row.password_hash)) {
        res.status(400).json({ error: 'Password saat ini tidak sesuai.' });
        return;
      }
    } else if (typeof currentPassword === 'string' && currentPassword.length > 0) {
      if (!verifyPassword(currentPassword, row.password_hash)) {
        res.status(400).json({ error: 'Password lama tidak sesuai.' });
        return;
      }
    }
    if (newPassword === 'administrator' && req.auth!.user.username === 'administrator') {
      res.status(400).json({ error: 'Gunakan password baru yang berbeda dari password bawaan.' });
      return;
    }

    const newHash = hashPassword(newPassword);
    db.prepare(`UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?`).run(
      newHash,
      req.auth!.user.id
    );
    res.json({ ok: true });
  });

  router.post('/auth/switch-semester', (req: AuthedRequest, res) => {
    const { semesterId } = req.body ?? {};
    const db = getDb();
    const sem = db.prepare(`SELECT * FROM semesters WHERE id = ?`).get(Number(semesterId)) as Semester | undefined;
    if (!sem) {
      res.status(404).json({ error: 'Semester tidak ditemukan.' });
      return;
    }
    db.prepare(`UPDATE sessions SET semester_id = ? WHERE token = ?`).run(sem.id, req.auth!.token);
    res.json({ semester: sem });
  });

  router.put('/profile', (req: AuthedRequest, res) => {
    const { full_name, nip, email, phone, photo_data } = req.body ?? {};
    if (typeof full_name !== 'string' || !full_name.trim()) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi.' });
      return;
    }
    const db = getDb();
    db.prepare(
      `UPDATE users SET full_name = ?, nip = ?, email = ?, phone = ?, photo_data = COALESCE(?, photo_data) WHERE id = ?`
    ).run(
      full_name.trim(),
      typeof nip === 'string' ? nip.trim() : '',
      typeof email === 'string' ? email.trim() : '',
      typeof phone === 'string' ? phone.trim() : '',
      typeof photo_data === 'string' ? photo_data : null,
      req.auth!.user.id
    );
    res.json({ ok: true });
  });

  // ---------------- DASHBOARD & MONITORING ----------------
  router.get('/dashboard', (req: AuthedRequest, res) => {
    const db = getDb();
    const data = computeMonitoringData(db, req.auth!.semester.id, req.auth!.user);
    res.json(data);
  });

  router.get('/monitoring/export', async (req: AuthedRequest, res) => {
    const db = getDb();
    const data = computeMonitoringData(db, req.auth!.semester.id, req.auth!.user);
    const buf = await generateMonitoringIncompleteWorkbook(req.auth!.semester.label, data.incompleteDetails);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="Monitoring_Progres_${req.auth!.semester.code}.xlsx"`);
    res.send(buf);
  });

  router.post('/admin/toggle-input', requireRole('admin'), (req: AuthedRequest, res) => {
    const db = getDb();
    const sem = req.auth!.semester;
    const nextState = sem.input_open ? 0 : 1;
    db.prepare(`UPDATE semesters SET input_open = ? WHERE id = ?`).run(nextState, sem.id);
    const updated = db.prepare(`SELECT * FROM semesters WHERE id = ?`).get(sem.id) as Semester;
    res.json({ semester: updated });
  });

  // ---------------- SCHOOL INFO ----------------
  router.get('/school', (_req, res) => {
    const db = getDb();
    res.json(db.prepare(`SELECT * FROM school_info WHERE id = 1`).get());
  });

  router.put('/school', requireRole('admin'), (req, res) => {
    const b = req.body ?? {};
    const db = getDb();
    db.prepare(
      `UPDATE school_info SET
        npsn = COALESCE(?, npsn),
        name = COALESCE(?, name),
        address = COALESCE(?, address),
        district = COALESCE(?, district),
        regency = COALESCE(?, regency),
        province = COALESCE(?, province),
        postal_code = COALESCE(?, postal_code),
        phone = COALESCE(?, phone),
        email = COALESCE(?, email),
        website = COALESCE(?, website),
        headmaster_name = COALESCE(?, headmaster_name),
        headmaster_nip = COALESCE(?, headmaster_nip),
        logo_data = CASE WHEN ? IS NOT NULL THEN ? ELSE logo_data END,
        headmaster_sign_data = CASE WHEN ? IS NOT NULL THEN ? ELSE headmaster_sign_data END,
        stamp_data = CASE WHEN ? IS NOT NULL THEN ? ELSE stamp_data END,
        high_threshold = COALESCE(?, high_threshold),
        low_threshold = COALESCE(?, low_threshold)
      WHERE id = 1`
    ).run(
      b.npsn ?? null,
      b.name ?? null,
      b.address ?? null,
      b.district ?? null,
      b.regency ?? null,
      b.province ?? null,
      b.postal_code ?? null,
      b.phone ?? null,
      b.email ?? null,
      b.website ?? null,
      b.headmaster_name ?? null,
      b.headmaster_nip ?? null,
      b.logo_data !== undefined ? b.logo_data : null,
      b.logo_data !== undefined ? b.logo_data : null,
      b.headmaster_sign_data !== undefined ? b.headmaster_sign_data : null,
      b.headmaster_sign_data !== undefined ? b.headmaster_sign_data : null,
      b.stamp_data !== undefined ? b.stamp_data : null,
      b.stamp_data !== undefined ? b.stamp_data : null,
      b.high_threshold !== undefined ? Number(b.high_threshold) : null,
      b.low_threshold !== undefined ? Number(b.low_threshold) : null
    );
    res.json(db.prepare(`SELECT * FROM school_info WHERE id = 1`).get());
  });

  // ---------------- SEMESTERS ----------------
  router.get('/semesters', (_req, res) => {
    const db = getDb();
    res.json(db.prepare(`SELECT * FROM semesters ORDER BY code DESC`).all());
  });

  router.post('/semesters', requireRole('admin'), (req, res) => {
    const { code, label, academic_year, semester_number, report_date, report_place, copyFromSemesterId } =
      req.body ?? {};
    if (!code || !label || !academic_year) {
      res.status(400).json({ error: 'Kode, label, dan tahun ajaran wajib diisi.' });
      return;
    }
    const db = getDb();
    try {
      const tx = db.transaction(() => {
        const info = db
          .prepare(
            `INSERT INTO semesters (code, label, academic_year, semester_number, is_active, report_date, report_place, input_open)
             VALUES (?, ?, ?, ?, 0, ?, ?, 1)`
          )
          .run(
            String(code).trim(),
            String(label).trim(),
            String(academic_year).trim(),
            String(semester_number || '1'),
            String(report_date || ''),
            String(report_place || 'Tambak')
          );
        const newId = Number(info.lastInsertRowid);
        if (copyFromSemesterId) {
          const srcId = Number(copyFromSemesterId);
          db.prepare(
            `INSERT INTO class_wali_assignments (semester_id, class_id, user_id)
             SELECT ?, class_id, user_id FROM class_wali_assignments WHERE semester_id = ?`
          ).run(newId, srcId);
          db.prepare(
            `INSERT INTO pendamping_assignments (semester_id, user_id, cabor_id, class_id, student_ids_json)
             SELECT ?, user_id, cabor_id, class_id, student_ids_json FROM pendamping_assignments WHERE semester_id = ?`
          ).run(newId, srcId);
        }
        return db.prepare(`SELECT * FROM semesters WHERE id = ?`).get(newId);
      });
      res.json(tx());
    } catch (err) {
      res.status(400).json({ error: `Gagal menambah semester: ${(err as Error).message}` });
    }
  });

  router.put('/semesters/:id', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const { label, academic_year, semester_number, report_date, report_place, input_open } = req.body ?? {};
    const db = getDb();
    db.prepare(
      `UPDATE semesters SET
        label = COALESCE(?, label),
        academic_year = COALESCE(?, academic_year),
        semester_number = COALESCE(?, semester_number),
        report_date = COALESCE(?, report_date),
        report_place = COALESCE(?, report_place),
        input_open = COALESCE(?, input_open)
      WHERE id = ?`
    ).run(
      label ?? null,
      academic_year ?? null,
      semester_number ?? null,
      report_date ?? null,
      report_place ?? null,
      input_open !== undefined ? (input_open ? 1 : 0) : null,
      id
    );
    res.json(db.prepare(`SELECT * FROM semesters WHERE id = ?`).get(id));
  });

  router.post('/semesters/:id/activate', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const db = getDb();
    const tx = db.transaction(() => {
      db.prepare(`UPDATE semesters SET is_active = 0`).run();
      db.prepare(`UPDATE semesters SET is_active = 1 WHERE id = ?`).run(id);
    });
    tx();
    res.json(db.prepare(`SELECT * FROM semesters WHERE id = ?`).get(id));
  });

  router.post('/semesters/copy-reference', requireRole('admin'), (req, res) => {
    const { sourceSemesterId, targetSemesterId } = req.body ?? {};
    const db = getDb();
    const src = Number(sourceSemesterId);
    const tgt = Number(targetSemesterId);
    if (!src || !tgt || src === tgt) {
      res.status(400).json({ error: 'Pilih semester sumber dan semester tujuan yang berbeda.' });
      return;
    }
    const tx = db.transaction(() => {
      db.prepare(`DELETE FROM class_wali_assignments WHERE semester_id = ?`).run(tgt);
      db.prepare(
        `INSERT INTO class_wali_assignments (semester_id, class_id, user_id)
         SELECT ?, class_id, user_id FROM class_wali_assignments WHERE semester_id = ?`
      ).run(tgt, src);

      db.prepare(`DELETE FROM pendamping_assignments WHERE semester_id = ?`).run(tgt);
      db.prepare(
        `INSERT INTO pendamping_assignments (semester_id, user_id, cabor_id, class_id, student_ids_json)
         SELECT ?, user_id, cabor_id, class_id, student_ids_json FROM pendamping_assignments WHERE semester_id = ?`
      ).run(tgt, src);
    });
    tx();
    res.json({ ok: true, message: 'Penugasan guru pendamping dan wali kelas berhasil disalin ke semester tujuan.' });
  });

  // ---------------- USERS ----------------
  router.get('/users', requireRole('admin'), (_req, res) => {
    const db = getDb();
    const rows = db
      .prepare(`SELECT id, username, full_name, nip, email, phone, roles_json, is_active, must_change_password, last_seen_at FROM users ORDER BY id`)
      .all() as Array<{
      id: number;
      username: string;
      full_name: string;
      nip: string;
      email: string;
      phone: string;
      roles_json: string;
      is_active: number;
      must_change_password: number;
      last_seen_at: string | null;
    }>;
    res.json(
      rows.map((r) => ({
        ...r,
        roles: parseRoles(r.roles_json),
      }))
    );
  });

  router.post('/users', requireRole('admin'), (req, res) => {
    const { username, password, full_name, nip, email, phone, roles } = req.body ?? {};
    if (!username || !password || !full_name || !Array.isArray(roles) || roles.length === 0) {
      res.status(400).json({ error: 'Username, password, nama lengkap, dan minimal satu peran wajib diisi.' });
      return;
    }
    if (String(password).length < 6) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }
    const db = getDb();
    try {
      const info = db
        .prepare(
          `INSERT INTO users (username, password_hash, full_name, nip, email, phone, roles_json, is_active, must_change_password)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0)`
        )
        .run(
          String(username).trim(),
          hashPassword(String(password)),
          String(full_name).trim(),
          String(nip || '').trim(),
          String(email || '').trim(),
          String(phone || '').trim(),
          JSON.stringify(roles)
        );
      res.json({ id: Number(info.lastInsertRowid) });
    } catch (err) {
      res.status(400).json({ error: `Gagal menambah pengguna: ${(err as Error).message}` });
    }
  });

  router.put('/users/:id', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const { full_name, nip, email, phone, roles, is_active, password } = req.body ?? {};
    const db = getDb();
    const existing = db.prepare(`SELECT id, username FROM users WHERE id = ?`).get(id) as
      | { id: number; username: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }
    if (password !== undefined && password !== null && String(password) !== '') {
      if (typeof password !== 'string' || password.length < 6) {
        res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
        return;
      }
    }
    if (Array.isArray(roles) && roles.length === 0) {
      res.status(400).json({ error: 'Pengguna harus memiliki minimal satu peran.' });
      return;
    }
    if (full_name !== undefined && (!full_name || !String(full_name).trim())) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi.' });
      return;
    }

    try {
      const tx = db.transaction(() => {
        if (typeof password === 'string' && password.length >= 6) {
          db.prepare(`UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?`).run(
            hashPassword(password),
            id
          );
        }
        db.prepare(
          `UPDATE users SET
            full_name = COALESCE(?, full_name),
            nip = COALESCE(?, nip),
            email = COALESCE(?, email),
            phone = COALESCE(?, phone),
            roles_json = COALESCE(?, roles_json),
            is_active = COALESCE(?, is_active)
          WHERE id = ?`
        ).run(
          typeof full_name === 'string' ? full_name.trim() : null,
          typeof nip === 'string' ? nip.trim() : null,
          typeof email === 'string' ? email.trim() : null,
          typeof phone === 'string' ? phone.trim() : null,
          Array.isArray(roles) ? JSON.stringify(roles) : null,
          is_active !== undefined ? (is_active ? 1 : 0) : null,
          id
        );
      });
      tx();
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: `Gagal memperbarui pengguna: ${(err as Error).message}` });
    }
  });

  router.delete('/users/:id', requireRole('admin'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (id === req.auth!.user.id) {
      res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang login.' });
      return;
    }
    const db = getDb();
    db.prepare(`DELETE FROM users WHERE id = ?`).run(id);
    res.json({ ok: true });
  });

  router.get('/users/export', requireRole('admin'), async (_req, res) => {
    const db = getDb();
    const rows = db.prepare(`SELECT username, full_name, nip, email, phone, roles_json FROM users ORDER BY id`).all() as Array<{
      username: string;
      full_name: string;
      nip: string;
      email: string;
      phone: string;
      roles_json: string;
    }>;
    const buf = await generateTeachersWorkbook(rows.map((r) => ({ ...r, roles: parseRoles(r.roles_json) })));
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="Data_Guru_KKO.xlsx"');
    res.send(buf);
  });

  router.post('/users/import', requireRole('admin'), upload.single('file'), async (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'File Excel wajib diunggah.' });
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(req.file.buffer as unknown as ArrayBuffer);
      const ws = wb.worksheets[0];
      if (!ws) {
        res.status(400).json({ error: 'Worksheet tidak ditemukan.' });
        return;
      }
      const db = getDb();
      let inserted = 0;
      let updated = 0;
      const errors: string[] = [];

      const upsert = db.transaction(() => {
        for (let r = 4; r <= ws.rowCount; r++) {
          const row = ws.getRow(r);
          const username = getCellText(row.getCell(2));
          const fullName = getCellText(row.getCell(3));
          if (!username && !fullName) continue;
          if (!username || !fullName) {
            errors.push(`Baris ${r}: Username dan Nama Lengkap wajib diisi.`);
            continue;
          }
          const nip = getCellText(row.getCell(4));
          const email = getCellText(row.getCell(5));
          const phone = getCellText(row.getCell(6));
          const rolesStr = getCellText(row.getCell(7));
          const validRoles: UserRole[] = ['admin', 'guru_olahraga', 'pendamping', 'wali_kelas'];
          const parsedRoles = rolesStr
            .split(',')
            .map((s) => s.trim().toLowerCase() as UserRole)
            .filter((s) => validRoles.includes(s));
          const roles = parsedRoles.length > 0 ? parsedRoles : (['pendamping'] as UserRole[]);

          const existing = db.prepare(`SELECT id FROM users WHERE LOWER(username) = LOWER(?)`).get(username) as
            | { id: number }
            | undefined;
          if (existing) {
            db.prepare(`UPDATE users SET full_name = ?, nip = ?, email = ?, phone = ?, roles_json = ? WHERE id = ?`).run(
              fullName,
              nip,
              email,
              phone,
              JSON.stringify(roles),
              existing.id
            );
            updated++;
          } else {
            db.prepare(
              `INSERT INTO users (username, password_hash, full_name, nip, email, phone, roles_json, is_active, must_change_password)
               VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0)`
            ).run(username, hashPassword('guru123'), fullName, nip, email, phone, JSON.stringify(roles));
            inserted++;
          }
        }
      });
      upsert();
      res.json({ ok: true, inserted, updated, errors });
    } catch (err) {
      res.status(400).json({ error: `Gagal membaca file Excel: ${(err as Error).message}` });
    }
  });

  // ---------------- CLASSES ----------------
  router.get('/classes', (req: AuthedRequest, res) => {
    const db = getDb();
    const semId = req.auth!.semester.id;
    const rows = db
      .prepare(
        `SELECT c.*, cwa.user_id as wali_user_id, u.full_name as wali_name, u.nip as wali_nip,
          (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id AND s.is_active = 1) as student_count
         FROM classes c
         LEFT JOIN class_wali_assignments cwa ON cwa.class_id = c.id AND cwa.semester_id = ?
         LEFT JOIN users u ON u.id = cwa.user_id
         ORDER BY c.sort_order, c.id`
      )
      .all(semId);
    res.json(rows);
  });

  router.post('/classes', requireRole('admin'), (req: AuthedRequest, res) => {
    const { name, level, fase, sort_order, wali_user_id } = req.body ?? {};
    if (!name || !level) {
      res.status(400).json({ error: 'Nama kelas dan tingkat wajib diisi.' });
      return;
    }
    const db = getDb();
    try {
      const info = db
        .prepare(`INSERT INTO classes (name, level, fase, sort_order) VALUES (?, ?, ?, ?)`)
        .run(String(name).trim(), String(level).trim(), String(fase || 'D').trim(), Number(sort_order || 1));
      const classId = Number(info.lastInsertRowid);
      if (wali_user_id) {
        db.prepare(
          `INSERT INTO class_wali_assignments (semester_id, class_id, user_id) VALUES (?, ?, ?)
           ON CONFLICT(semester_id, class_id) DO UPDATE SET user_id = excluded.user_id`
        ).run(req.auth!.semester.id, classId, Number(wali_user_id));
      }
      res.json({ id: classId });
    } catch (err) {
      res.status(400).json({ error: `Gagal menambah kelas: ${(err as Error).message}` });
    }
  });

  router.put('/classes/:id', requireRole('admin'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const { name, level, fase, sort_order, wali_user_id } = req.body ?? {};
    const db = getDb();
    try {
      const tx = db.transaction(() => {
        db.prepare(
          `UPDATE classes SET
            name = COALESCE(?, name),
            level = COALESCE(?, level),
            fase = COALESCE(?, fase),
            sort_order = COALESCE(?, sort_order)
          WHERE id = ?`
        ).run(
          typeof name === 'string' ? name.trim() : null,
          typeof level === 'string' ? level.trim() : null,
          typeof fase === 'string' ? fase.trim() : null,
          sort_order !== undefined ? Number(sort_order) : null,
          id
        );

        if (wali_user_id !== undefined) {
          if (wali_user_id) {
            db.prepare(
              `INSERT INTO class_wali_assignments (semester_id, class_id, user_id) VALUES (?, ?, ?)
               ON CONFLICT(semester_id, class_id) DO UPDATE SET user_id = excluded.user_id`
            ).run(req.auth!.semester.id, id, Number(wali_user_id));
          } else {
            db.prepare(`DELETE FROM class_wali_assignments WHERE semester_id = ? AND class_id = ?`).run(
              req.auth!.semester.id,
              id
            );
          }
        }
      });
      tx();
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: `Gagal memperbarui kelas: ${(err as Error).message}` });
    }
  });

  router.delete('/classes/:id', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const db = getDb();
    try {
      db.prepare(`DELETE FROM classes WHERE id = ?`).run(id);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: `Kelas tidak dapat dihapus karena masih memiliki siswa: ${(err as Error).message}` });
    }
  });

  // ---------------- CABOR & COMPONENTS ----------------
  router.get('/cabor', (_req, res) => {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT cb.*,
          (SELECT COUNT(*) FROM cabor_components cc WHERE cc.cabor_id = cb.id) as component_count,
          (SELECT COUNT(*) FROM students s WHERE s.cabor_id = cb.id AND s.is_active = 1) as student_count
         FROM cabor cb
         ORDER BY cb.sort_order, cb.id`
      )
      .all();
    res.json(rows);
  });

  router.post('/cabor', requireRole('admin'), (req, res) => {
    const { name, description, sort_order } = req.body ?? {};
    if (!name) {
      res.status(400).json({ error: 'Nama cabang olahraga wajib diisi.' });
      return;
    }
    const db = getDb();
    try {
      const info = db
        .prepare(`INSERT INTO cabor (name, description, sort_order, is_active) VALUES (?, ?, ?, 1)`)
        .run(String(name).trim(), String(description || '').trim(), Number(sort_order || 1));
      res.json({ id: Number(info.lastInsertRowid) });
    } catch (err) {
      res.status(400).json({ error: `Gagal menambah cabor: ${(err as Error).message}` });
    }
  });

  router.put('/cabor/:id', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const { name, description, sort_order, is_active } = req.body ?? {};
    const db = getDb();
    db.prepare(
      `UPDATE cabor SET
        name = COALESCE(?, name),
        description = COALESCE(?, description),
        sort_order = COALESCE(?, sort_order),
        is_active = COALESCE(?, is_active)
      WHERE id = ?`
    ).run(
      name ?? null,
      description ?? null,
      sort_order !== undefined ? Number(sort_order) : null,
      is_active !== undefined ? (is_active ? 1 : 0) : null,
      id
    );
    res.json({ ok: true });
  });

  router.delete('/cabor/:id', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const db = getDb();
    db.prepare(`DELETE FROM cabor WHERE id = ?`).run(id);
    res.json({ ok: true });
  });

  router.get('/cabor/:id/components', (req, res) => {
    const db = getDb();
    const rows = db
      .prepare(`SELECT * FROM cabor_components WHERE cabor_id = ? ORDER BY sort_order, id`)
      .all(Number(req.params.id));
    res.json(rows);
  });

  router.post('/cabor/:id/components', requireRole('admin'), (req, res) => {
    const caborId = Number(req.params.id);
    const { code, name, description, weight, sort_order } = req.body ?? {};
    if (!name) {
      res.status(400).json({ error: 'Nama komponen penilaian wajib diisi.' });
      return;
    }
    const db = getDb();
    const maxOrder = (
      db.prepare(`SELECT COALESCE(MAX(sort_order), 0) as m FROM cabor_components WHERE cabor_id = ?`).get(caborId) as {
        m: number;
      }
    ).m;
    const info = db
      .prepare(
        `INSERT INTO cabor_components (cabor_id, code, name, description, weight, sort_order)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        caborId,
        String(code || '').trim(),
        String(name).trim(),
        String(description || '').trim(),
        Number(weight || 1),
        Number(sort_order || maxOrder + 1)
      );
    res.json({ id: Number(info.lastInsertRowid) });
  });

  router.put('/components/:id', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const { code, name, description, weight, sort_order } = req.body ?? {};
    const db = getDb();
    db.prepare(
      `UPDATE cabor_components SET
        code = COALESCE(?, code),
        name = COALESCE(?, name),
        description = COALESCE(?, description),
        weight = COALESCE(?, weight),
        sort_order = COALESCE(?, sort_order)
      WHERE id = ?`
    ).run(
      code ?? null,
      name ?? null,
      description ?? null,
      weight !== undefined ? Number(weight) : null,
      sort_order !== undefined ? Number(sort_order) : null,
      id
    );
    res.json({ ok: true });
  });

  router.delete('/components/:id', requireRole('admin'), (req, res) => {
    const db = getDb();
    db.prepare(`DELETE FROM cabor_components WHERE id = ?`).run(Number(req.params.id));
    res.json({ ok: true });
  });

  // ---------------- STUDENTS ----------------
  router.get('/students', (req, res) => {
    const db = getDb();
    const { classId, caborId, q } = req.query;
    const conditions: string[] = ['s.is_active = 1'];
    const params: unknown[] = [];
    if (classId) {
      conditions.push('s.class_id = ?');
      params.push(Number(classId));
    }
    if (caborId) {
      conditions.push('s.cabor_id = ?');
      params.push(Number(caborId));
    }
    if (typeof q === 'string' && q.trim()) {
      conditions.push('(LOWER(s.name) LIKE ? OR s.nisn LIKE ? OR s.nis LIKE ?)');
      const like = `%${q.trim().toLowerCase()}%`;
      params.push(like, like, like);
    }

    const rows = db
      .prepare(
        `SELECT s.*, c.name as class_name, c.level as class_level, c.fase as fase, cb.name as cabor_name
         FROM students s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN cabor cb ON cb.id = s.cabor_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY c.sort_order, s.name`
      )
      .all(...params);
    res.json(rows);
  });

  router.post('/students', requireRole('admin'), (req, res) => {
    const b = req.body ?? {};
    if (!b.name || !b.gender || !b.class_id) {
      res.status(400).json({ error: 'Nama siswa, jenis kelamin (L/P), dan kelas wajib diisi.' });
      return;
    }
    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO students (nis, nisn, name, gender, class_id, cabor_id, address, birth_place, birth_date, parent_name, photo_data, is_dummy, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1)`
      )
      .run(
        String(b.nis || '').trim(),
        String(b.nisn || '').trim(),
        String(b.name).trim(),
        b.gender === 'P' ? 'P' : 'L',
        Number(b.class_id),
        b.cabor_id ? Number(b.cabor_id) : null,
        String(b.address || '').trim(),
        String(b.birth_place || '').trim(),
        String(b.birth_date || '').trim(),
        String(b.parent_name || '').trim(),
        typeof b.photo_data === 'string' ? b.photo_data : null
      );
    res.json({ id: Number(info.lastInsertRowid) });
  });

  router.put('/students/:id', requireRole('admin', 'wali_kelas'), (req, res) => {
    const id = Number(req.params.id);
    const b = req.body ?? {};
    const db = getDb();
    db.prepare(
      `UPDATE students SET
        nis = COALESCE(?, nis),
        nisn = COALESCE(?, nisn),
        name = COALESCE(?, name),
        gender = COALESCE(?, gender),
        class_id = COALESCE(?, class_id),
        cabor_id = CASE WHEN ? THEN ? ELSE cabor_id END,
        address = COALESCE(?, address),
        birth_place = COALESCE(?, birth_place),
        birth_date = COALESCE(?, birth_date),
        parent_name = COALESCE(?, parent_name),
        photo_data = CASE WHEN ? IS NOT NULL THEN ? ELSE photo_data END
      WHERE id = ?`
    ).run(
      b.nis ?? null,
      b.nisn ?? null,
      b.name !== undefined ? String(b.name).trim() : null,
      b.gender ?? null,
      b.class_id !== undefined ? Number(b.class_id) : null,
      b.cabor_id !== undefined ? 1 : 0,
      b.cabor_id ? Number(b.cabor_id) : null,
      b.address ?? null,
      b.birth_place ?? null,
      b.birth_date ?? null,
      b.parent_name ?? null,
      b.photo_data !== undefined ? b.photo_data : null,
      b.photo_data !== undefined ? b.photo_data : null,
      id
    );
    res.json({ ok: true });
  });

  router.delete('/students/:id', requireRole('admin'), (req, res) => {
    const db = getDb();
    db.prepare(`DELETE FROM students WHERE id = ?`).run(Number(req.params.id));
    res.json({ ok: true });
  });

  router.post('/students/clear-dummy', requireRole('admin'), (_req, res) => {
    const db = getDb();
    const tx = db.transaction(() => {
      const info = db.prepare(`DELETE FROM students WHERE is_dummy = 1`).run();
      db.prepare(`UPDATE school_info SET dummy_data_present = 0 WHERE id = 1`).run();
      return info.changes;
    });
    const deleted = tx();
    res.json({ ok: true, deleted });
  });

  router.get('/students/export', async (_req, res) => {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT s.*, c.name as class_name, cb.name as cabor_name
         FROM students s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN cabor cb ON cb.id = s.cabor_id
         WHERE s.is_active = 1
         ORDER BY c.sort_order, s.name`
      )
      .all() as Student[];
    const buf = await generateStudentsWorkbook(rows);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="Data_Siswa_KKO.xlsx"');
    res.send(buf);
  });

  router.post('/students/import', requireRole('admin'), upload.single('file'), async (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'File Excel wajib diunggah.' });
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(req.file.buffer as unknown as ArrayBuffer);
      const ws = wb.worksheets[0];
      if (!ws) {
        res.status(400).json({ error: 'Worksheet tidak ditemukan.' });
        return;
      }
      const db = getDb();
      const classes = db.prepare(`SELECT * FROM classes`).all() as Array<{ id: number; name: string; level: string }>;
      const cabors = db.prepare(`SELECT * FROM cabor`).all() as Array<{ id: number; name: string }>;
      const existingStudents = db.prepare(`SELECT id, name, nisn FROM students WHERE is_active = 1`).all() as Array<{
        id: number;
        name: string;
        nisn: string;
      }>;

      const byNisn = new Map<string, number>();
      const byName = new Map<string, number[]>();
      for (const st of existingStudents) {
        if (st.nisn.trim()) byNisn.set(st.nisn.trim(), st.id);
        const k = normalizeNameKey(st.name);
        const arr = byName.get(k) || [];
        arr.push(st.id);
        byName.set(k, arr);
      }

      // Detect header row (row 1..6)
      let startRow = 5;
      let colNis = 2;
      let colNisn = 3;
      let colName = 4;
      let colGender = 5;
      let colClass = 6;
      let colCabor = 7;
      let colAddress = 8;
      let colParent = 9;

      for (let r = 1; r <= Math.min(8, ws.rowCount); r++) {
        const row = ws.getRow(r);
        const texts: string[] = [];
        for (let c = 1; c <= 12; c++) {
          texts.push(getCellText(row.getCell(c)).toUpperCase());
        }
        const nameIdx = texts.findIndex((t) => t.includes('NAMA SISWA') || t === 'NAMA');
        if (nameIdx >= 0) {
          startRow = r + 1;
          colName = nameIdx + 1;
          const nisIdx = texts.findIndex((t) => t === 'NIS');
          const nisnIdx = texts.findIndex((t) => t === 'NISN');
          const lpIdx = texts.findIndex((t) => t === 'L/P' || t.includes('KELAMIN') || t === 'JK');
          const clsIdx = texts.findIndex((t) => t.includes('KELAS'));
          const cbIdx = texts.findIndex((t) => t.includes('CABOR'));
          const addrIdx = texts.findIndex((t) => t.includes('ALAMAT'));
          const parIdx = texts.findIndex((t) => t.includes('ORANG TUA') || t.includes('ORTU'));
          if (nisIdx >= 0) colNis = nisIdx + 1;
          if (nisnIdx >= 0) colNisn = nisnIdx + 1;
          if (lpIdx >= 0) colGender = lpIdx + 1;
          if (clsIdx >= 0) colClass = clsIdx + 1;
          if (cbIdx >= 0) colCabor = cbIdx + 1;
          if (addrIdx >= 0) colAddress = addrIdx + 1;
          if (parIdx >= 0) colParent = parIdx + 1;
          break;
        }
      }

      let inserted = 0;
      let updated = 0;
      const warnings: string[] = [];

      const tx = db.transaction(() => {
        for (let r = startRow; r <= ws.rowCount; r++) {
          const row = ws.getRow(r);
          const name = getCellText(row.getCell(colName));
          if (!name) continue;

          const nis = getCellText(row.getCell(colNis));
          const nisn = getCellText(row.getCell(colNisn));
          const genderRaw = getCellText(row.getCell(colGender)).toUpperCase();
          const gender: 'L' | 'P' = genderRaw === 'P' || genderRaw.startsWith('PEREMPUAN') ? 'P' : 'L';
          const classRaw = getCellText(row.getCell(colClass));
          const caborRaw = getCellText(row.getCell(colCabor));
          const address = getCellText(row.getCell(colAddress));
          const parentName = getCellText(row.getCell(colParent));

          const matchedClass =
            classes.find(
              (c) =>
                normalizeNameKey(c.name) === normalizeNameKey(classRaw) ||
                c.level === classRaw.trim() ||
                normalizeNameKey(c.name).includes(normalizeNameKey(classRaw))
            ) || classes[0];

          const matchedCabor = caborRaw
            ? cabors.find((cb) => normalizeNameKey(cb.name) === normalizeNameKey(caborRaw))
            : undefined;

          if (caborRaw && !matchedCabor) {
            warnings.push(`Baris ${r} (${name}): Cabor "${caborRaw}" tidak ditemukan.`);
          }

          let targetId: number | undefined;
          if (nisn && byNisn.has(nisn)) {
            targetId = byNisn.get(nisn);
          } else {
            const matches = byName.get(normalizeNameKey(name)) || [];
            if (matches.length === 1) {
              targetId = matches[0];
            } else if (matches.length > 1) {
              warnings.push(`Baris ${r} (${name}): Nama ganda ditemukan di database, dilewati (lengkapi NISN terlebih dahulu).`);
              continue;
            }
          }

          if (targetId) {
            db.prepare(
              `UPDATE students SET
                nis = CASE WHEN ? != '' THEN ? ELSE nis END,
                nisn = CASE WHEN ? != '' THEN ? ELSE nisn END,
                name = ?,
                gender = CASE WHEN ? != '' THEN ? ELSE gender END,
                class_id = CASE WHEN ? != '' THEN ? ELSE class_id END,
                cabor_id = COALESCE(?, cabor_id),
                address = CASE WHEN ? != '' THEN ? ELSE address END,
                parent_name = CASE WHEN ? != '' THEN ? ELSE parent_name END,
                is_dummy = 0
              WHERE id = ?`
            ).run(
              nis,
              nis,
              nisn,
              nisn,
              name,
              genderRaw,
              gender,
              classRaw,
              matchedClass.id,
              matchedCabor ? matchedCabor.id : null,
              address,
              address,
              parentName,
              parentName,
              targetId
            );
            updated++;
          } else {
            db.prepare(
              `INSERT INTO students (nis, nisn, name, gender, class_id, cabor_id, address, parent_name, is_dummy, is_active)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1)`
            ).run(
              nis,
              nisn,
              name,
              gender,
              matchedClass.id,
              matchedCabor ? matchedCabor.id : null,
              address,
              parentName
            );
            inserted++;
          }
        }
      });
      tx();
      res.json({ ok: true, inserted, updated, warnings });
    } catch (err) {
      res.status(400).json({ error: `Gagal mengimpor data siswa: ${(err as Error).message}` });
    }
  });

  // ---------------- PENDAMPING ASSIGNMENTS ----------------
  router.get('/assignments', (req: AuthedRequest, res) => {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT pa.*, u.full_name as user_name, cb.name as cabor_name, c.name as class_name
         FROM pendamping_assignments pa
         JOIN users u ON u.id = pa.user_id
         JOIN cabor cb ON cb.id = pa.cabor_id
         LEFT JOIN classes c ON c.id = pa.class_id
         WHERE pa.semester_id = ?
         ORDER BY cb.sort_order, u.full_name`
      )
      .all(req.auth!.semester.id) as Array<{
      id: number;
      semester_id: number;
      user_id: number;
      user_name: string;
      cabor_id: number;
      cabor_name: string;
      class_id: number | null;
      class_name: string | null;
      student_ids_json: string | null;
    }>;

    res.json(
      rows.map((r) => ({
        ...r,
        student_ids: r.student_ids_json ? JSON.parse(r.student_ids_json) : null,
      }))
    );
  });

  router.post('/assignments', requireRole('admin'), (req: AuthedRequest, res) => {
    const { user_id, cabor_id, class_id, student_ids } = req.body ?? {};
    if (!user_id || !cabor_id) {
      res.status(400).json({ error: 'Guru pendamping dan cabang olahraga wajib dipilih.' });
      return;
    }
    const db = getDb();
    const semId = req.auth!.semester.id;
    const uid = Number(user_id);
    const cid = Number(cabor_id);
    const clId = class_id ? Number(class_id) : null;
    const stJson = Array.isArray(student_ids) && student_ids.length > 0 ? JSON.stringify(student_ids) : null;

    if (!stJson) {
      const dup = db
        .prepare(
          `SELECT id FROM pendamping_assignments
           WHERE semester_id = ? AND user_id = ? AND cabor_id = ? AND COALESCE(class_id, 0) = COALESCE(?, 0) AND student_ids_json IS NULL`
        )
        .get(semId, uid, cid, clId) as { id: number } | undefined;
      if (dup) {
        res.status(400).json({ error: 'Penugasan guru pendamping yang sama sudah ada.' });
        return;
      }
    }

    const info = db
      .prepare(
        `INSERT INTO pendamping_assignments (semester_id, user_id, cabor_id, class_id, student_ids_json)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(semId, uid, cid, clId, stJson);
    res.json({ id: Number(info.lastInsertRowid) });
  });

  router.delete('/assignments/:id', requireRole('admin'), (req, res) => {
    const db = getDb();
    db.prepare(`DELETE FROM pendamping_assignments WHERE id = ?`).run(Number(req.params.id));
    res.json({ ok: true });
  });

  // ---------------- FITNESS COMPONENTS & RUBRICS ----------------
  router.get('/fitness/config', (_req, res) => {
    const db = getDb();
    const components = db.prepare(`SELECT * FROM fitness_components ORDER BY sort_order, id`).all();
    const params = db.prepare(`SELECT * FROM fitness_rubric_params ORDER BY component_id, gender`).all();
    const runRubrics = db
      .prepare(`SELECT * FROM fitness_run_rubrics ORDER BY component_id, gender, score DESC`)
      .all();
    const categories = db.prepare(`SELECT * FROM fitness_categories ORDER BY sort_order, min_score`).all();
    res.json({ components, params, runRubrics, categories });
  });

  router.post('/fitness/components', requireRole('admin'), (req, res) => {
    const { key, name, unit, input_type, min_value, max_value, sort_order } = req.body ?? {};
    if (!name || !unit || !input_type) {
      res.status(400).json({ error: 'Nama komponen, satuan, dan tipe input wajib diisi.' });
      return;
    }
    const db = getDb();
    const cleanKey =
      (key && String(key).trim()) ||
      String(name)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_') +
        '_' +
        Date.now();
    const maxSort = (db.prepare(`SELECT COALESCE(MAX(sort_order), 0) as m FROM fitness_components`).get() as { m: number }).m;

    const tx = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO fitness_components (key, name, unit, input_type, min_value, max_value, sort_order, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
        )
        .run(
          cleanKey,
          String(name).trim(),
          String(unit).trim(),
          input_type,
          Number(min_value ?? 0),
          Number(max_value ?? 999),
          Number(sort_order ?? maxSort + 1)
        );
      const compId = Number(info.lastInsertRowid);
      const calcMode = input_type === 'integer' ? 'formula_reps' : 'table_run';
      db.prepare(
        `INSERT INTO fitness_rubric_params (component_id, gender, calc_mode, base_score, min_score, max_score, ref_reps)
         VALUES (?, 'L', ?, 80, 50, 100, 18), (?, 'P', ?, 80, 50, 100, 14)`
      ).run(compId, calcMode, compId, calcMode);

      if (calcMode === 'table_run') {
        const insRow = db.prepare(
          `INSERT INTO fitness_run_rubrics (component_id, gender, score, threshold_seconds) VALUES (?, ?, ?, ?)`
        );
        for (const gender of ['L', 'P'] as const) {
          for (let score = 100; score >= 50; score--) {
            insRow.run(compId, gender, score, 5 + (100 - score) * 0.2);
          }
        }
      }
      return compId;
    });

    try {
      res.json({ id: tx() });
    } catch (err) {
      res.status(400).json({ error: `Gagal menambah komponen kebugaran: ${(err as Error).message}` });
    }
  });

  router.put('/fitness/components/:id', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const { name, unit, input_type, min_value, max_value, sort_order, is_active } = req.body ?? {};
    const db = getDb();
    db.prepare(
      `UPDATE fitness_components SET
        name = COALESCE(?, name),
        unit = COALESCE(?, unit),
        input_type = COALESCE(?, input_type),
        min_value = COALESCE(?, min_value),
        max_value = COALESCE(?, max_value),
        sort_order = COALESCE(?, sort_order),
        is_active = COALESCE(?, is_active)
      WHERE id = ?`
    ).run(
      name ?? null,
      unit ?? null,
      input_type ?? null,
      min_value !== undefined ? Number(min_value) : null,
      max_value !== undefined ? Number(max_value) : null,
      sort_order !== undefined ? Number(sort_order) : null,
      is_active !== undefined ? (is_active ? 1 : 0) : null,
      id
    );
    res.json({ ok: true });
  });

  router.delete('/fitness/components/:id', requireRole('admin'), (req, res) => {
    const db = getDb();
    db.prepare(`DELETE FROM fitness_components WHERE id = ?`).run(Number(req.params.id));
    res.json({ ok: true });
  });

  router.put('/fitness/rubric-params/:id', requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    const { base_score, min_score, max_score, ref_reps } = req.body ?? {};
    const db = getDb();
    db.prepare(
      `UPDATE fitness_rubric_params SET
        base_score = COALESCE(?, base_score),
        min_score = COALESCE(?, min_score),
        max_score = COALESCE(?, max_score),
        ref_reps = COALESCE(?, ref_reps)
      WHERE id = ?`
    ).run(
      base_score !== undefined ? Number(base_score) : null,
      min_score !== undefined ? Number(min_score) : null,
      max_score !== undefined ? Number(max_score) : null,
      ref_reps !== undefined ? Number(ref_reps) : null,
      id
    );
    recalculateAllFitnessScores(db);
    res.json({ ok: true });
  });

  router.put('/fitness/run-rubrics', requireRole('admin'), (req, res) => {
    const { rows } = req.body ?? {};
    if (!Array.isArray(rows)) {
      res.status(400).json({ error: 'Format rows rubrik tidak valid.' });
      return;
    }
    const db = getDb();
    const upd = db.prepare(`UPDATE fitness_run_rubrics SET threshold_seconds = ? WHERE id = ?`);
    const tx = db.transaction(() => {
      for (const r of rows) {
        if (r.id && Number.isFinite(Number(r.threshold_seconds))) {
          upd.run(Number(r.threshold_seconds), Number(r.id));
        }
      }
    });
    tx();
    recalculateAllFitnessScores(db);
    res.json({ ok: true });
  });

  router.put('/fitness/categories', requireRole('admin'), (req, res) => {
    const { categories } = req.body ?? {};
    if (!Array.isArray(categories) || categories.length === 0) {
      res.status(400).json({ error: 'Daftar kategori kebugaran tidak boleh kosong.' });
      return;
    }
    const db = getDb();
    const tx = db.transaction(() => {
      db.prepare(`DELETE FROM fitness_categories`).run();
      const ins = db.prepare(
        `INSERT INTO fitness_categories (name, min_score, max_score, sort_order, color_hex) VALUES (?, ?, ?, ?, ?)`
      );
      categories.forEach((c, idx) => {
        ins.run(
          String(c.name).trim(),
          Number(c.min_score),
          Number(c.max_score),
          Number(c.sort_order ?? idx + 1),
          String(c.color_hex || '#16A34A')
        );
      });
    });
    tx();
    res.json({ ok: true });
  });

  // ---------------- SKILL INPUT (PENDAMPING / GURU OLAHRAGA / ADMIN) ----------------
  router.get('/skills/context', (req: AuthedRequest, res) => {
    const db = getDb();
    const ctx = getAllowedSkillContext(db, req.auth!.user, req.auth!.semester.id);
    res.json(ctx);
  });

  router.get('/skills/scores', (req: AuthedRequest, res) => {
    const caborId = Number(req.query.caborId);
    const classId = req.query.classId ? Number(req.query.classId) : null;
    if (!caborId) {
      res.status(400).json({ error: 'Pilih cabang olahraga terlebih dahulu.' });
      return;
    }
    const db = getDb();
    const ctx = getAllowedSkillContext(db, req.auth!.user, req.auth!.semester.id);
    if (!ctx.cabors.some((c) => c.id === caborId)) {
      res.status(403).json({ error: 'Anda tidak ditugaskan pada cabang olahraga ini.' });
      return;
    }

    const school = db.prepare(`SELECT high_threshold, low_threshold FROM school_info WHERE id = 1`).get() as {
      high_threshold: number;
      low_threshold: number;
    };

    const components = db
      .prepare(`SELECT * FROM cabor_components WHERE cabor_id = ? ORDER BY sort_order, id`)
      .all(caborId) as CaborComponent[];

    const stSql = classId
      ? `SELECT s.*, c.name as class_name FROM students s JOIN classes c ON c.id = s.class_id
         WHERE s.is_active = 1 AND s.cabor_id = ? AND s.class_id = ? ORDER BY c.sort_order, s.name`
      : `SELECT s.*, c.name as class_name FROM students s JOIN classes c ON c.id = s.class_id
         WHERE s.is_active = 1 AND s.cabor_id = ? ORDER BY c.sort_order, s.name`;
    const rawStudents = (classId
      ? db.prepare(stSql).all(caborId, classId)
      : db.prepare(stSql).all(caborId)) as Student[];
    const students = filterStudentsByAssignment(rawStudents, caborId, ctx.assignments);

    const semId = req.auth!.semester.id;
    const scoreRows = db
      .prepare(`SELECT student_id, component_id, score FROM skill_scores WHERE semester_id = ? AND cabor_id = ?`)
      .all(semId, caborId) as Array<{ student_id: number; component_id: number; score: number | null }>;

    const summaryRows = db
      .prepare(
        `SELECT student_id, final_score, description, is_manual_description
         FROM skill_summaries WHERE semester_id = ? AND cabor_id = ?`
      )
      .all(semId, caborId) as Array<{
      student_id: number;
      final_score: number | null;
      description: string;
      is_manual_description: number;
    }>;

    const scoreMap: Record<number, Record<number, number | null>> = {};
    for (const r of scoreRows) {
      if (!scoreMap[r.student_id]) scoreMap[r.student_id] = {};
      scoreMap[r.student_id][r.component_id] = r.score;
    }

    const summaryMap: Record<number, { final_score: number | null; description: string; is_manual_description: boolean }> = {};
    for (const s of summaryRows) {
      summaryMap[s.student_id] = {
        final_score: s.final_score,
        description: s.description,
        is_manual_description: Boolean(s.is_manual_description),
      };
    }

    res.json({
      components,
      students,
      scores: scoreMap,
      summaries: summaryMap,
      thresholds: school,
      input_open: Boolean(req.auth!.semester.input_open) || hasAnyRole(req.auth!.user, ['admin']),
    });
  });

  router.post('/skills/scores', requireRole('admin', 'pendamping', 'guru_olahraga'), (req: AuthedRequest, res) => {
    const sem = req.auth!.semester;
    const isAdmin = hasAnyRole(req.auth!.user, ['admin']);
    if (!sem.input_open && !isAdmin) {
      res.status(403).json({ error: 'Input nilai sedang ditutup oleh Administrator.' });
      return;
    }

    const { caborId, entries } = req.body ?? {};
    if (!caborId || !Array.isArray(entries)) {
      res.status(400).json({ error: 'Data nilai keterampilan tidak valid.' });
      return;
    }

    const db = getDb();
    const ctx = getAllowedSkillContext(db, req.auth!.user, sem.id);
    if (!ctx.cabors.some((c) => c.id === Number(caborId))) {
      res.status(403).json({ error: 'Anda tidak berhak mengisi nilai untuk cabor ini.' });
      return;
    }

    const school = db.prepare(`SELECT high_threshold, low_threshold FROM school_info WHERE id = 1`).get() as {
      high_threshold: number;
      low_threshold: number;
    };
    const components = db
      .prepare(`SELECT * FROM cabor_components WHERE cabor_id = ? ORDER BY sort_order, id`)
      .all(Number(caborId)) as CaborComponent[];
    const compMap = new Map(components.map((c) => [c.id, c]));

    const upsertScore = db.prepare(`
      INSERT INTO skill_scores (semester_id, student_id, cabor_id, component_id, score, updated_by, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(semester_id, student_id, component_id) DO UPDATE SET
        score = excluded.score,
        updated_by = excluded.updated_by,
        updated_at = CURRENT_TIMESTAMP
    `);

    const upsertSummary = db.prepare(`
      INSERT INTO skill_summaries (semester_id, student_id, cabor_id, final_score, description, is_manual_description, updated_by, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(semester_id, student_id, cabor_id) DO UPDATE SET
        final_score = excluded.final_score,
        description = excluded.description,
        is_manual_description = excluded.is_manual_description,
        updated_by = excluded.updated_by,
        updated_at = CURRENT_TIMESTAMP
    `);

    const tx = db.transaction(() => {
      for (const entry of entries) {
        const studentId = Number(entry.studentId);
        const scoresObj = (entry.scores || {}) as Record<string, number | string | null>;
        const weightedItems: Array<{ name: string; score: number | null; weight: number }> = [];

        for (const comp of components) {
          const rawVal = scoresObj[String(comp.id)];
          let parsedScore: number | null = null;
          if (rawVal !== null && rawVal !== undefined && String(rawVal).trim() !== '') {
            const strVal = String(rawVal).trim();
            if (strVal.startsWith('=')) {
              throw new Error('Nilai tidak boleh berupa formula/rumus.');
            }
            const num = Number(strVal.replace(',', '.'));
            if (!Number.isFinite(num) || num < 0 || num > 100) {
              throw new Error(`Nilai "${comp.name}" harus di antara 0 dan 100.`);
            }
            parsedScore = Math.round(num * 10) / 10;
          }
          upsertScore.run(sem.id, studentId, Number(caborId), comp.id, parsedScore, req.auth!.user.id);
          weightedItems.push({ name: comp.name, score: parsedScore, weight: comp.weight || 1 });
        }

        const validItems = weightedItems.filter((w) => w.score !== null) as Array<{
          name: string;
          score: number;
          weight: number;
        }>;
        let finalScore: number | null = null;
        if (validItems.length > 0) {
          const totalWeight = validItems.reduce((acc, w) => acc + w.weight, 0);
          const sumWeighted = validItems.reduce((acc, w) => acc + w.score * w.weight, 0);
          finalScore = Math.round((sumWeighted / (totalWeight || 1)) * 10) / 10;
        }

        const isManual = Boolean(entry.isManualDescription);
        const autoDesc = buildSkillDescription(
          weightedItems.map((w) => ({ name: w.name, score: w.score })),
          school.high_threshold,
          school.low_threshold
        );
        const finalDesc =
          isManual && typeof entry.description === 'string' && entry.description.trim()
            ? entry.description.trim()
            : autoDesc;

        upsertSummary.run(
          sem.id,
          studentId,
          Number(caborId),
          finalScore,
          finalDesc,
          isManual ? 1 : 0,
          req.auth!.user.id
        );
      }
    });

    try {
      void compMap;
      tx();
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.get('/skills/template', async (req: AuthedRequest, res) => {
    const caborId = Number(req.query.caborId);
    const classId = req.query.classId ? Number(req.query.classId) : null;
    if (!caborId) {
      res.status(400).json({ error: 'Pilih cabor terlebih dahulu.' });
      return;
    }
    const db = getDb();
    const ctx = getAllowedSkillContext(db, req.auth!.user, req.auth!.semester.id);
    if (!ctx.cabors.some((c) => c.id === caborId)) {
      res.status(403).json({ error: 'Tidak memiliki akses ke cabor ini.' });
      return;
    }
    const cabor = db.prepare(`SELECT * FROM cabor WHERE id = ?`).get(caborId) as { id: number; name: string };
    const cls = classId
      ? (db.prepare(`SELECT * FROM classes WHERE id = ?`).get(classId) as { id: number; name: string })
      : { id: 0, name: 'Semua Kelas' };
    const components = db
      .prepare(`SELECT * FROM cabor_components WHERE cabor_id = ? ORDER BY sort_order, id`)
      .all(caborId) as CaborComponent[];
    const stSql = classId
      ? `SELECT s.*, c.name as class_name FROM students s JOIN classes c ON c.id = s.class_id
         WHERE s.is_active = 1 AND s.cabor_id = ? AND s.class_id = ? ORDER BY c.sort_order, s.name`
      : `SELECT s.*, c.name as class_name FROM students s JOIN classes c ON c.id = s.class_id
         WHERE s.is_active = 1 AND s.cabor_id = ? ORDER BY c.sort_order, s.name`;
    const rawStudents = (classId
      ? db.prepare(stSql).all(caborId, classId)
      : db.prepare(stSql).all(caborId)) as Student[];
    const students = filterStudentsByAssignment(rawStudents, caborId, ctx.assignments);

    const existingRows = db
      .prepare(`SELECT student_id, component_id, score FROM skill_scores WHERE semester_id = ? AND cabor_id = ?`)
      .all(req.auth!.semester.id, caborId) as Array<{ student_id: number; component_id: number; score: number | null }>;
    const existingMap = new Map<string, number | null>();
    existingRows.forEach((r) => existingMap.set(`${r.student_id}:${r.component_id}`, r.score));

    const buf = await generateSkillTemplateWorkbook({
      caborName: cabor.name,
      className: cls.name,
      students,
      components,
      existingScores: existingMap,
    });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Format_Nilai_${cabor.name.replace(/\s+/g, '_')}_${cls.name.replace(/\s+/g, '_')}.xlsx"`
    );
    res.send(buf);
  });

  router.post(
    '/skills/import',
    requireRole('admin', 'pendamping', 'guru_olahraga'),
    upload.single('file'),
    async (req: AuthedRequest, res) => {
      const sem = req.auth!.semester;
      const isAdmin = hasAnyRole(req.auth!.user, ['admin']);
      if (!sem.input_open && !isAdmin) {
        res.status(403).json({ error: 'Input nilai sedang ditutup oleh Administrator.' });
        return;
      }
      const caborId = Number(req.body?.caborId);
      const classId = req.body?.classId ? Number(req.body.classId) : null;
      if (!caborId || !req.file) {
        res.status(400).json({ error: 'Cabor dan file Excel wajib dipilih.' });
        return;
      }

      const db = getDb();
      const ctx = getAllowedSkillContext(db, req.auth!.user, sem.id);
      if (!ctx.cabors.some((c) => c.id === caborId)) {
        res.status(403).json({ error: 'Anda tidak ditugaskan pada cabor ini.' });
        return;
      }

      try {
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(req.file.buffer as unknown as ArrayBuffer);
        const ws = wb.worksheets[0];
        if (!ws) {
          res.status(400).json({ error: 'Worksheet tidak ditemukan dalam file.' });
          return;
        }

        const components = db
          .prepare(`SELECT * FROM cabor_components WHERE cabor_id = ? ORDER BY sort_order, id`)
          .all(caborId) as CaborComponent[];

        const stSql = classId
          ? `SELECT s.*, c.name as class_name FROM students s JOIN classes c ON c.id = s.class_id
             WHERE s.is_active = 1 AND s.cabor_id = ? AND s.class_id = ?`
          : `SELECT s.*, c.name as class_name FROM students s JOIN classes c ON c.id = s.class_id
             WHERE s.is_active = 1 AND s.cabor_id = ?`;
        const rawStudents = (classId
          ? db.prepare(stSql).all(caborId, classId)
          : db.prepare(stSql).all(caborId)) as Student[];
        const students = filterStudentsByAssignment(rawStudents, caborId, ctx.assignments);

        const byNisn = new Map<string, Student>();
        const byName = new Map<string, Student[]>();
        for (const st of students) {
          if (st.nisn.trim()) byNisn.set(st.nisn.trim(), st);
          const k = normalizeNameKey(st.name);
          const arr = byName.get(k) || [];
          arr.push(st);
          byName.set(k, arr);
        }

        // Map component columns from row 5 (COMP:id) or fallback to positional order from col 4
        const compColMap: Array<{ col: number; comp: CaborComponent }> = [];
        const tagRow = ws.getRow(5);
        let foundTag = false;
        for (let col = 4; col <= ws.columnCount; col++) {
          const tag = getCellText(tagRow.getCell(col));
          const m = /^COMP:(\d+)$/.exec(tag);
          if (m) {
            foundTag = true;
            const compId = Number(m[1]);
            const comp = components.find((c) => c.id === compId);
            if (comp) compColMap.push({ col, comp });
          }
        }
        const dataStartRow = foundTag ? 6 : 5;
        if (!foundTag) {
          components.forEach((comp, idx) => {
            compColMap.push({ col: 4 + idx, comp });
          });
        }

        const school = db.prepare(`SELECT high_threshold, low_threshold FROM school_info WHERE id = 1`).get() as {
          high_threshold: number;
          low_threshold: number;
        };

        const failedRows: Array<{ row: number; student: string; reason: string }> = [];
        const validPayloads: Array<{
          studentId: number;
          scores: Array<{ comp: CaborComponent; score: number | null }>;
        }> = [];

        for (let r = dataStartRow; r <= ws.rowCount; r++) {
          const row = ws.getRow(r);
          const nisn = getCellText(row.getCell(2));
          const name = getCellText(row.getCell(3));
          if (!nisn && !name) continue;

          // Match student
          let matchedStudent: Student | undefined;
          if (nisn) {
            matchedStudent = byNisn.get(nisn);
            if (!matchedStudent) {
              failedRows.push({ row: r, student: name || nisn, reason: `NISN "${nisn}" tidak cocok dengan siswa di kelas/cabor ini.` });
              continue;
            }
          } else {
            const matches = byName.get(normalizeNameKey(name)) || [];
            if (matches.length === 0) {
              failedRows.push({ row: r, student: name, reason: `Nama siswa "${name}" tidak ditemukan di kelas/cabor ini.` });
              continue;
            }
            if (matches.length > 1) {
              failedRows.push({ row: r, student: name, reason: `Nama "${name}" ganda. Isi NISN untuk membedakan.` });
              continue;
            }
            matchedStudent = matches[0];
          }

          let rowError: string | null = null;
          const rowScores: Array<{ comp: CaborComponent; score: number | null }> = [];

          for (const { col, comp } of compColMap) {
            const cell = row.getCell(col);
            if (isCellFormula(cell)) {
              rowError = `Kolom "${comp.name}" mengandung formula/rumus (=). Data dengan formula ditolak.`;
              break;
            }
            const rawStr = getCellText(cell);
            if (!rawStr) {
              rowScores.push({ comp, score: null });
              continue;
            }
            const num = Number(rawStr.replace(',', '.'));
            if (!Number.isFinite(num) || num < 0 || num > 100) {
              rowError = `Kolom "${comp.name}" bernilai "${rawStr}" di luar rentang 0-100.`;
              break;
            }
            rowScores.push({ comp, score: Math.round(num * 10) / 10 });
          }

          if (rowError) {
            failedRows.push({ row: r, student: matchedStudent.name, reason: rowError });
            continue;
          }

          validPayloads.push({ studentId: matchedStudent.id, scores: rowScores });
        }

        const upsertScore = db.prepare(`
          INSERT INTO skill_scores (semester_id, student_id, cabor_id, component_id, score, updated_by, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(semester_id, student_id, component_id) DO UPDATE SET
            score = excluded.score,
            updated_by = excluded.updated_by,
            updated_at = CURRENT_TIMESTAMP
        `);
        const upsertSummary = db.prepare(`
          INSERT INTO skill_summaries (semester_id, student_id, cabor_id, final_score, description, is_manual_description, updated_by, updated_at)
          VALUES (?, ?, ?, ?, ?, 0, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(semester_id, student_id, cabor_id) DO UPDATE SET
            final_score = excluded.final_score,
            description = CASE WHEN skill_summaries.is_manual_description = 1 THEN skill_summaries.description ELSE excluded.description END,
            updated_by = excluded.updated_by,
            updated_at = CURRENT_TIMESTAMP
        `);

        const tx = db.transaction(() => {
          for (const item of validPayloads) {
            for (const sc of item.scores) {
              upsertScore.run(sem.id, item.studentId, caborId, sc.comp.id, sc.score, req.auth!.user.id);
            }
            const valid = item.scores.filter((s) => s.score !== null) as Array<{
              comp: CaborComponent;
              score: number;
            }>;
            let finalScore: number | null = null;
            if (valid.length > 0) {
              const totalW = valid.reduce((a, b) => a + (b.comp.weight || 1), 0);
              const sumW = valid.reduce((a, b) => a + b.score * (b.comp.weight || 1), 0);
              finalScore = Math.round((sumW / (totalW || 1)) * 10) / 10;
            }
            const desc = buildSkillDescription(
              item.scores.map((s) => ({ name: s.comp.name, score: s.score })),
              school.high_threshold,
              school.low_threshold
            );
            upsertSummary.run(sem.id, item.studentId, caborId, finalScore, desc, req.auth!.user.id);
          }
        });
        tx();

        res.json({
          ok: true,
          importedCount: validPayloads.length,
          failedCount: failedRows.length,
          failedRows,
        });
      } catch (err) {
        res.status(400).json({ error: `Gagal mengimpor file Excel: ${(err as Error).message}` });
      }
    }
  );

  router.get('/skills/saved', (req: AuthedRequest, res) => {
    const db = getDb();
    const semId = req.auth!.semester.id;
    const ctx = getAllowedSkillContext(db, req.auth!.user, semId);
    const allowedCaborIds = ctx.cabors.map((c) => c.id);
    if (allowedCaborIds.length === 0) {
      res.json([]);
      return;
    }

    const rows = db
      .prepare(
        `SELECT ss.student_id, s.name as student_name, s.nisn, s.gender, c.name as class_name,
                cb.id as cabor_id, cb.name as cabor_name, ss.final_score, ss.description, ss.updated_at
         FROM skill_summaries ss
         JOIN students s ON s.id = ss.student_id
         JOIN classes c ON c.id = s.class_id
         JOIN cabor cb ON cb.id = ss.cabor_id
         WHERE ss.semester_id = ? AND ss.cabor_id IN (${allowedCaborIds.map(() => '?').join(',')})
         ORDER BY cb.sort_order, c.sort_order, s.name`
      )
      .all(semId, ...allowedCaborIds);
    res.json(rows);
  });

  // ---------------- PJOK SCORES (GURU OLAHRAGA) ----------------
  router.get('/pjok/scores', requireRole('admin', 'guru_olahraga'), (req: AuthedRequest, res) => {
    const db = getDb();
    const classId = req.query.classId ? Number(req.query.classId) : null;
    const semId = req.auth!.semester.id;
    const sql = classId
      ? `SELECT s.id as student_id, s.name as student_name, s.nisn, s.gender, c.name as class_name, cb.name as cabor_name,
                ps.score, ps.description
         FROM students s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN cabor cb ON cb.id = s.cabor_id
         LEFT JOIN pjok_scores ps ON ps.student_id = s.id AND ps.semester_id = ?
         WHERE s.is_active = 1 AND s.class_id = ?
         ORDER BY c.sort_order, s.name`
      : `SELECT s.id as student_id, s.name as student_name, s.nisn, s.gender, c.name as class_name, cb.name as cabor_name,
                ps.score, ps.description
         FROM students s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN cabor cb ON cb.id = s.cabor_id
         LEFT JOIN pjok_scores ps ON ps.student_id = s.id AND ps.semester_id = ?
         WHERE s.is_active = 1
         ORDER BY c.sort_order, s.name`;
    const rows = classId ? db.prepare(sql).all(semId, classId) : db.prepare(sql).all(semId);
    res.json(rows);
  });

  router.post('/pjok/scores', requireRole('admin', 'guru_olahraga'), (req: AuthedRequest, res) => {
    const sem = req.auth!.semester;
    if (!sem.input_open && !hasAnyRole(req.auth!.user, ['admin'])) {
      res.status(403).json({ error: 'Input nilai sedang ditutup oleh Administrator.' });
      return;
    }
    const { entries } = req.body ?? {};
    if (!Array.isArray(entries)) {
      res.status(400).json({ error: 'Data tidak valid.' });
      return;
    }
    const db = getDb();
    const upsert = db.prepare(`
      INSERT INTO pjok_scores (semester_id, student_id, score, description, updated_by, updated_at)
      VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(semester_id, student_id) DO UPDATE SET
        score = excluded.score,
        description = excluded.description,
        updated_by = excluded.updated_by,
        updated_at = CURRENT_TIMESTAMP
    `);
    const tx = db.transaction(() => {
      for (const e of entries) {
        let score: number | null = null;
        if (e.score !== null && e.score !== undefined && String(e.score).trim() !== '') {
          const num = Number(String(e.score).replace(',', '.'));
          if (!Number.isFinite(num) || num < 0 || num > 100) {
            throw new Error('Nilai PJOK harus antara 0 sampai 100.');
          }
          score = Math.round(num * 10) / 10;
        }
        upsert.run(sem.id, Number(e.student_id), score, String(e.description || '').trim(), req.auth!.user.id);
      }
    });
    try {
      tx();
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // ---------------- HOMEROOM & FITNESS (WALI KELAS / GURU OLAHRAGA / ADMIN) ----------------
  function getAllowedHomeroomClasses(db: ReturnType<typeof getDb>, user: AuthUser, semesterId: number) {
    const allClasses = db
      .prepare(
        `SELECT c.*, cwa.user_id as wali_user_id, u.full_name as wali_name, u.nip as wali_nip
         FROM classes c
         LEFT JOIN class_wali_assignments cwa ON cwa.class_id = c.id AND cwa.semester_id = ?
         LEFT JOIN users u ON u.id = cwa.user_id
         ORDER BY c.sort_order, c.id`
      )
      .all(semesterId) as Array<{
      id: number;
      name: string;
      level: string;
      fase: string;
      wali_user_id: number | null;
      wali_name: string | null;
      wali_nip: string | null;
    }>;

    if (hasAnyRole(user, ['admin', 'guru_olahraga'])) {
      return allClasses;
    }
    return allClasses.filter((c) => c.wali_user_id === user.id);
  }

  router.get('/homeroom/context', (req: AuthedRequest, res) => {
    const db = getDb();
    const classes = getAllowedHomeroomClasses(db, req.auth!.user, req.auth!.semester.id);
    res.json({ classes });
  });

  router.get('/fitness/scores', (req: AuthedRequest, res) => {
    const classId = Number(req.query.classId);
    const gender = req.query.gender === 'P' ? 'P' : req.query.gender === 'L' ? 'L' : null;
    const db = getDb();
    const semId = req.auth!.semester.id;
    const allowedClasses = getAllowedHomeroomClasses(db, req.auth!.user, semId);
    if (!classId || !allowedClasses.some((c) => c.id === classId)) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke kelas ini.' });
      return;
    }

    const components = db
      .prepare(`SELECT * FROM fitness_components WHERE is_active = 1 ORDER BY sort_order, id`)
      .all() as FitnessComponent[];
    const params = db.prepare(`SELECT * FROM fitness_rubric_params`).all() as FitnessRubricParam[];
    const runRubrics = db
      .prepare(`SELECT * FROM fitness_run_rubrics ORDER BY component_id, gender, score DESC`)
      .all() as FitnessRunRubricRow[];
    const categories = db.prepare(`SELECT * FROM fitness_categories ORDER BY sort_order, min_score`).all() as FitnessCategory[];

    const stSql = gender
      ? `SELECT * FROM students WHERE is_active = 1 AND class_id = ? AND gender = ? ORDER BY name`
      : `SELECT * FROM students WHERE is_active = 1 AND class_id = ? ORDER BY gender, name`;
    const students = (gender ? db.prepare(stSql).all(classId, gender) : db.prepare(stSql).all(classId)) as Student[];

    const rawScores = db
      .prepare(
        `SELECT fs.student_id, fs.component_id, fs.raw_input, fs.numeric_value, fs.computed_score
         FROM fitness_scores fs
         JOIN students s ON s.id = fs.student_id
         WHERE fs.semester_id = ? AND s.class_id = ?`
      )
      .all(semId, classId) as Array<{
      student_id: number;
      component_id: number;
      raw_input: string;
      numeric_value: number | null;
      computed_score: number | null;
    }>;

    const scoreMap: Record<number, Record<number, { raw_input: string; numeric_value: number | null; computed_score: number | null }>> = {};
    for (const r of rawScores) {
      if (!scoreMap[r.student_id]) scoreMap[r.student_id] = {};
      scoreMap[r.student_id][r.component_id] = {
        raw_input: r.raw_input,
        numeric_value: r.numeric_value,
        computed_score: r.computed_score,
      };
    }

    res.json({
      components,
      params,
      runRubrics,
      categories,
      students,
      scores: scoreMap,
      input_open: Boolean(req.auth!.semester.input_open) || hasAnyRole(req.auth!.user, ['admin']),
    });
  });

  router.post('/fitness/scores', requireRole('admin', 'wali_kelas', 'guru_olahraga'), (req: AuthedRequest, res) => {
    const sem = req.auth!.semester;
    const isAdmin = hasAnyRole(req.auth!.user, ['admin']);
    if (!sem.input_open && !isAdmin) {
      res.status(403).json({ error: 'Input nilai sedang ditutup oleh Administrator.' });
      return;
    }

    const { classId, entries } = req.body ?? {};
    const db = getDb();
    const allowedClasses = getAllowedHomeroomClasses(db, req.auth!.user, sem.id);
    if (!classId || !allowedClasses.some((c) => c.id === Number(classId))) {
      res.status(403).json({ error: 'Anda tidak memiliki akses untuk kelas ini.' });
      return;
    }
    if (!Array.isArray(entries)) {
      res.status(400).json({ error: 'Data input kebugaran tidak valid.' });
      return;
    }

    const components = db
      .prepare(`SELECT * FROM fitness_components WHERE is_active = 1 ORDER BY sort_order, id`)
      .all() as FitnessComponent[];
    const params = db.prepare(`SELECT * FROM fitness_rubric_params`).all() as FitnessRubricParam[];
    const runRubrics = db
      .prepare(`SELECT * FROM fitness_run_rubrics ORDER BY component_id, gender, score DESC`)
      .all() as FitnessRunRubricRow[];

    const upsert = db.prepare(`
      INSERT INTO fitness_scores (semester_id, student_id, component_id, raw_input, numeric_value, computed_score, updated_by, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(semester_id, student_id, component_id) DO UPDATE SET
        raw_input = excluded.raw_input,
        numeric_value = excluded.numeric_value,
        computed_score = excluded.computed_score,
        updated_by = excluded.updated_by,
        updated_at = CURRENT_TIMESTAMP
    `);
    const delEmpty = db.prepare(
      `DELETE FROM fitness_scores WHERE semester_id = ? AND student_id = ? AND component_id = ?`
    );

    const tx = db.transaction(() => {
      for (const entry of entries) {
        const studentId = Number(entry.studentId);
        const st = db.prepare(`SELECT id, gender FROM students WHERE id = ? AND class_id = ?`).get(studentId, Number(classId)) as
          | { id: number; gender: 'L' | 'P' }
          | undefined;
        if (!st) continue;

        const valuesObj = (entry.values || {}) as Record<string, string>;
        for (const comp of components) {
          const raw = valuesObj[String(comp.id)];
          if (raw === undefined) continue;
          const strVal = String(raw).trim();
          if (strVal.startsWith('=')) {
            throw new Error(`Input "${comp.name}" tidak boleh berupa formula/rumus.`);
          }
          const ev = evaluateFitnessInput(strVal, st.gender, comp, params, runRubrics);
          if (ev.empty) {
            delEmpty.run(sem.id, studentId, comp.id);
          } else if (!ev.valid) {
            throw new Error(`Input "${comp.name}" tidak valid (${ev.error}): "${strVal}".`);
          } else {
            upsert.run(
              sem.id,
              studentId,
              comp.id,
              ev.normalizedInput,
              ev.numericValue,
              ev.score,
              req.auth!.user.id
            );
          }
        }
      }
    });

    try {
      tx();
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.get('/fitness/template', async (req: AuthedRequest, res) => {
    const classId = Number(req.query.classId);
    const gender = req.query.gender === 'P' ? 'P' : req.query.gender === 'L' ? 'L' : null;
    const isExport = req.query.export === '1';

    const db = getDb();
    const semId = req.auth!.semester.id;
    const allowedClasses = getAllowedHomeroomClasses(db, req.auth!.user, semId);
    const cls = allowedClasses.find((c) => c.id === classId);
    if (!cls) {
      res.status(403).json({ error: 'Tidak memiliki akses ke kelas ini.' });
      return;
    }

    const components = db
      .prepare(`SELECT * FROM fitness_components WHERE is_active = 1 ORDER BY sort_order, id`)
      .all() as FitnessComponent[];
    const students = (
      gender
        ? db.prepare(`SELECT * FROM students WHERE is_active = 1 AND class_id = ? AND gender = ? ORDER BY name`).all(classId, gender)
        : db.prepare(`SELECT * FROM students WHERE is_active = 1 AND class_id = ? ORDER BY gender, name`).all(classId)
    ) as Student[];

    const existingRows = db
      .prepare(
        `SELECT fs.student_id, fs.component_id, fs.raw_input, fs.numeric_value, fs.computed_score
         FROM fitness_scores fs JOIN students s ON s.id = fs.student_id
         WHERE fs.semester_id = ? AND s.class_id = ?`
      )
      .all(semId, classId) as Array<{
      student_id: number;
      component_id: number;
      raw_input: string;
      numeric_value: number | null;
      computed_score: number | null;
    }>;

    const rawMap = new Map<string, string>();
    const scoreMap = new Map<string, { numeric: number | null; score: number | null }>();
    const avgMap = new Map<number, number | null>();

    for (const r of existingRows) {
      rawMap.set(`${r.student_id}:${r.component_id}`, r.raw_input);
      scoreMap.set(`${r.student_id}:${r.component_id}`, { numeric: r.numeric_value, score: r.computed_score });
    }
    for (const st of students) {
      const vals = components
        .map((c) => scoreMap.get(`${st.id}:${c.id}`)?.score)
        .filter((v): v is number => v !== null && v !== undefined);
      avgMap.set(st.id, vals.length > 0 ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null);
    }

    const genderLabel = gender === 'L' ? 'PUTRA' : gender === 'P' ? 'PUTRI' : 'PUTRA & PUTRI';
    const buf = await generateFitnessTemplateWorkbook({
      className: cls.name,
      genderLabel,
      students,
      components,
      existingRaw: rawMap,
      includeScores: isExport ? scoreMap : undefined,
      avgScores: isExport ? avgMap : undefined,
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${isExport ? 'Export' : 'Format'}_Kebugaran_${cls.name.replace(/\s+/g, '_')}.xlsx"`
    );
    res.send(buf);
  });

  router.post(
    '/fitness/import',
    requireRole('admin', 'wali_kelas', 'guru_olahraga'),
    upload.single('file'),
    async (req: AuthedRequest, res) => {
      const sem = req.auth!.semester;
      if (!sem.input_open && !hasAnyRole(req.auth!.user, ['admin'])) {
        res.status(403).json({ error: 'Input nilai sedang ditutup oleh Administrator.' });
        return;
      }
      const classId = Number(req.body?.classId);
      const db = getDb();
      const allowedClasses = getAllowedHomeroomClasses(db, req.auth!.user, sem.id);
      if (!classId || !allowedClasses.some((c) => c.id === classId) || !req.file) {
        res.status(400).json({ error: 'Kelas dan file Excel wajib dipilih.' });
        return;
      }

      try {
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(req.file.buffer as unknown as ArrayBuffer);
        const ws = wb.worksheets[0];
        if (!ws) {
          res.status(400).json({ error: 'Worksheet tidak ditemukan.' });
          return;
        }

        const components = db
          .prepare(`SELECT * FROM fitness_components WHERE is_active = 1 ORDER BY sort_order, id`)
          .all() as FitnessComponent[];
        const params = db.prepare(`SELECT * FROM fitness_rubric_params`).all() as FitnessRubricParam[];
        const runRubrics = db
          .prepare(`SELECT * FROM fitness_run_rubrics ORDER BY component_id, gender, score DESC`)
          .all() as FitnessRunRubricRow[];

        const students = db
          .prepare(`SELECT * FROM students WHERE is_active = 1 AND class_id = ?`)
          .all(classId) as Student[];

        const byNisn = new Map<string, Student>();
        const byName = new Map<string, Student[]>();
        for (const st of students) {
          if (st.nisn.trim()) byNisn.set(st.nisn.trim(), st);
          const k = normalizeNameKey(st.name);
          const arr = byName.get(k) || [];
          arr.push(st);
          byName.set(k, arr);
        }

        const fitColMap: Array<{ col: number; comp: FitnessComponent }> = [];
        const tagRow = ws.getRow(5);
        let foundTag = false;
        for (let col = 5; col <= ws.columnCount; col++) {
          const tag = getCellText(tagRow.getCell(col));
          const m = /^FIT:(\d+)$/.exec(tag);
          if (m) {
            foundTag = true;
            const comp = components.find((c) => c.id === Number(m[1]));
            if (comp) fitColMap.push({ col, comp });
          }
        }
        const dataStartRow = foundTag ? 6 : 5;
        if (!foundTag) {
          components.forEach((comp, idx) => fitColMap.push({ col: 5 + idx, comp }));
        }

        const failedRows: Array<{ row: number; student: string; reason: string }> = [];
        const validOps: Array<{
          studentId: number;
          compId: number;
          empty: boolean;
          normalizedInput: string;
          numericValue: number | null;
          score: number | null;
        }> = [];
        let importedStudents = 0;

        for (let r = dataStartRow; r <= ws.rowCount; r++) {
          const row = ws.getRow(r);
          const nisn = getCellText(row.getCell(2));
          const name = getCellText(row.getCell(3));
          if (!nisn && !name) continue;

          let st: Student | undefined;
          if (nisn) {
            st = byNisn.get(nisn);
            if (!st) {
              failedRows.push({ row: r, student: name || nisn, reason: `NISN "${nisn}" tidak ditemukan di kelas ini.` });
              continue;
            }
          } else {
            const matches = byName.get(normalizeNameKey(name)) || [];
            if (matches.length === 0) {
              failedRows.push({ row: r, student: name, reason: `Nama "${name}" tidak ditemukan di kelas ini.` });
              continue;
            }
            if (matches.length > 1) {
              failedRows.push({ row: r, student: name, reason: `Nama "${name}" ganda.` });
              continue;
            }
            st = matches[0];
          }

          let rowErr: string | null = null;
          const rowItems: typeof validOps = [];

          for (const { col, comp } of fitColMap) {
            const cell = row.getCell(col);
            if (isCellFormula(cell)) {
              rowErr = `Kolom "${comp.name}" mengandung formula/rumus (=). Ditolak.`;
              break;
            }
            const raw = getCellText(cell);
            const ev = evaluateFitnessInput(raw, st.gender, comp, params, runRubrics);
            if (!ev.empty && !ev.valid) {
              rowErr = `Kolom "${comp.name}" (${raw}): ${ev.error}`;
              break;
            }
            rowItems.push({
              studentId: st.id,
              compId: comp.id,
              empty: ev.empty,
              normalizedInput: ev.normalizedInput,
              numericValue: ev.numericValue,
              score: ev.score,
            });
          }

          if (rowErr) {
            failedRows.push({ row: r, student: st.name, reason: rowErr });
          } else {
            validOps.push(...rowItems);
            importedStudents++;
          }
        }

        const upsert = db.prepare(`
          INSERT INTO fitness_scores (semester_id, student_id, component_id, raw_input, numeric_value, computed_score, updated_by, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(semester_id, student_id, component_id) DO UPDATE SET
            raw_input = excluded.raw_input,
            numeric_value = excluded.numeric_value,
            computed_score = excluded.computed_score,
            updated_by = excluded.updated_by,
            updated_at = CURRENT_TIMESTAMP
        `);
        const delEmpty = db.prepare(
          `DELETE FROM fitness_scores WHERE semester_id = ? AND student_id = ? AND component_id = ?`
        );

        const tx = db.transaction(() => {
          for (const op of validOps) {
            if (op.empty) {
              delEmpty.run(sem.id, op.studentId, op.compId);
            } else {
              upsert.run(
                sem.id,
                op.studentId,
                op.compId,
                op.normalizedInput,
                op.numericValue,
                op.score,
                req.auth!.user.id
              );
            }
          }
        });
        tx();

        res.json({
          ok: true,
          importedCount: importedStudents,
          failedCount: failedRows.length,
          failedRows,
        });
      } catch (err) {
        res.status(400).json({ error: `Gagal mengimpor file kebugaran: ${(err as Error).message}` });
      }
    }
  );

  // ---------------- KEHADIRAN LATIHAN & CATATAN PENDAMPING CABOR ----------------
  router.get(
    '/homeroom/records/context',
    requireRole('admin', 'guru_olahraga', 'pendamping'),
    (req: AuthedRequest, res) => {
      const db = getDb();
      const ctx = getAllowedSkillContext(db, req.auth!.user, req.auth!.semester.id);
      res.json({ cabors: ctx.cabors, classes: ctx.classes });
    }
  );

  router.get(
    '/homeroom/records',
    requireRole('admin', 'guru_olahraga', 'pendamping'),
    (req: AuthedRequest, res) => {
      const caborId = Number(req.query.caborId);
      const classId = req.query.classId ? Number(req.query.classId) : null;
      if (!caborId) {
        res.status(400).json({ error: 'Pilih cabang olahraga terlebih dahulu.' });
        return;
      }

      const db = getDb();
      const semId = req.auth!.semester.id;
      const ctx = getAllowedSkillContext(db, req.auth!.user, semId);
      if (!ctx.cabors.some((c) => c.id === caborId)) {
        res.status(403).json({ error: 'Anda tidak ditugaskan pada cabang olahraga ini.' });
        return;
      }

      const sql = classId
        ? `SELECT s.id as id, s.id as student_id, s.name as student_name, s.nisn, s.nis, s.gender,
                  s.class_id, c.name as class_name, s.cabor_id,
                  COALESCE(hr.sick_days, 0) as sick_days,
                  COALESCE(hr.permission_days, 0) as permission_days,
                  COALESCE(hr.absent_days, 0) as absent_days,
                  COALESCE(hr.wali_note, '') as wali_note,
                  CASE WHEN hr.id IS NOT NULL THEN 1 ELSE 0 END as has_record
           FROM students s
           JOIN classes c ON c.id = s.class_id
           LEFT JOIN homeroom_records hr ON hr.student_id = s.id AND hr.semester_id = ?
           WHERE s.is_active = 1 AND s.cabor_id = ? AND s.class_id = ?
           ORDER BY c.sort_order, s.name`
        : `SELECT s.id as id, s.id as student_id, s.name as student_name, s.nisn, s.nis, s.gender,
                  s.class_id, c.name as class_name, s.cabor_id,
                  COALESCE(hr.sick_days, 0) as sick_days,
                  COALESCE(hr.permission_days, 0) as permission_days,
                  COALESCE(hr.absent_days, 0) as absent_days,
                  COALESCE(hr.wali_note, '') as wali_note,
                  CASE WHEN hr.id IS NOT NULL THEN 1 ELSE 0 END as has_record
           FROM students s
           JOIN classes c ON c.id = s.class_id
           LEFT JOIN homeroom_records hr ON hr.student_id = s.id AND hr.semester_id = ?
           WHERE s.is_active = 1 AND s.cabor_id = ?
           ORDER BY c.sort_order, s.name`;

      const rawRows = (classId
        ? db.prepare(sql).all(semId, caborId, classId)
        : db.prepare(sql).all(semId, caborId)) as Array<{
        id: number;
        student_id: number;
        student_name: string;
        nisn: string;
        nis: string;
        gender: 'L' | 'P';
        class_id: number;
        class_name: string;
        cabor_id: number | null;
        sick_days: number;
        permission_days: number;
        absent_days: number;
        wali_note: string;
        has_record: number;
      }>;

      const rows = filterStudentsByAssignment(rawRows, caborId, ctx.assignments);

      res.json({
        rows,
        input_open: Boolean(req.auth!.semester.input_open) || hasAnyRole(req.auth!.user, ['admin']),
      });
    }
  );

  router.post(
    '/homeroom/records',
    requireRole('admin', 'guru_olahraga', 'pendamping'),
    (req: AuthedRequest, res) => {
      const sem = req.auth!.semester;
      if (!sem.input_open && !hasAnyRole(req.auth!.user, ['admin'])) {
        res.status(403).json({ error: 'Input data sedang ditutup oleh Administrator.' });
        return;
      }

      const { entries } = req.body ?? {};
      if (!Array.isArray(entries)) {
        res.status(400).json({ error: 'Data kehadiran latihan dan catatan tidak valid.' });
        return;
      }

      const db = getDb();
      const isFullAccess = hasAnyRole(req.auth!.user, ['admin', 'guru_olahraga']);
      const ctx = isFullAccess ? null : getAllowedSkillContext(db, req.auth!.user, sem.id);
      const findStudent = db.prepare(`SELECT id, class_id, cabor_id FROM students WHERE id = ? AND is_active = 1`);

      const preparedEntries: Array<{
        student_id: number;
        sick_days: number;
        permission_days: number;
        absent_days: number;
        wali_note: string;
      }> = [];

      for (const e of entries) {
        const studentId = Number(e?.student_id);
        if (!Number.isInteger(studentId) || studentId <= 0) {
          res.status(400).json({ error: 'ID siswa tidak valid.' });
          return;
        }

        const st = findStudent.get(studentId) as
          | { id: number; class_id: number; cabor_id: number | null }
          | undefined;

        if (!st) {
          res.status(403).json({ error: 'Terdapat siswa yang tidak ditemukan atau di luar hak akses Anda.' });
          return;
        }

        if (!isFullAccess && ctx) {
          if (
            !st.cabor_id ||
            !ctx.cabors.some((c) => c.id === st.cabor_id) ||
            filterStudentsByAssignment([st], st.cabor_id, ctx.assignments).length === 0
          ) {
            res.status(403).json({
              error:
                'Anda tidak memiliki hak akses untuk mengisi kehadiran latihan & catatan siswa di luar cabor penugasan Anda.',
            });
            return;
          }
        }

        preparedEntries.push({
          student_id: studentId,
          sick_days: Math.max(0, parseInt(String(e?.sick_days ?? 0), 10) || 0),
          permission_days: Math.max(0, parseInt(String(e?.permission_days ?? 0), 10) || 0),
          absent_days: Math.max(0, parseInt(String(e?.absent_days ?? 0), 10) || 0),
          wali_note: String(e?.wali_note ?? '').trim(),
        });
      }

      const upsert = db.prepare(`
        INSERT INTO homeroom_records (semester_id, student_id, sick_days, permission_days, absent_days, wali_note, updated_by, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(semester_id, student_id) DO UPDATE SET
          sick_days = excluded.sick_days,
          permission_days = excluded.permission_days,
          absent_days = excluded.absent_days,
          wali_note = excluded.wali_note,
          updated_by = excluded.updated_by,
          updated_at = CURRENT_TIMESTAMP
      `);

      const tx = db.transaction(() => {
        for (const item of preparedEntries) {
          upsert.run(
            sem.id,
            item.student_id,
            item.sick_days,
            item.permission_days,
            item.absent_days,
            item.wali_note,
            req.auth!.user.id
          );
        }
      });
      tx();
      res.json({ ok: true });
    }
  );

  router.get('/homeroom/check', (req: AuthedRequest, res) => {
    const classId = Number(req.query.classId);
    const db = getDb();
    const semId = req.auth!.semester.id;
    const allowedClasses = getAllowedHomeroomClasses(db, req.auth!.user, semId);
    if (!classId || !allowedClasses.some((c) => c.id === classId)) {
      res.status(403).json({ error: 'Tidak memiliki akses ke kelas ini.' });
      return;
    }

    const fitTotal = (db.prepare(`SELECT COUNT(*) as c FROM fitness_components WHERE is_active = 1`).get() as { c: number }).c;
    const students = db
      .prepare(
        `SELECT s.id, s.nisn, s.nis, s.name, s.gender, cb.name as cabor_name, s.cabor_id
         FROM students s
         LEFT JOIN cabor cb ON cb.id = s.cabor_id
         WHERE s.is_active = 1 AND s.class_id = ?
         ORDER BY s.name`
      )
      .all(classId) as Array<{
      id: number;
      nisn: string;
      nis: string;
      name: string;
      gender: 'L' | 'P';
      cabor_name: string | null;
      cabor_id: number | null;
    }>;

    const result = students.map((st) => {
      const skillSummary = st.cabor_id
        ? (db
            .prepare(
              `SELECT final_score FROM skill_summaries WHERE semester_id = ? AND student_id = ? AND cabor_id = ?`
            )
            .get(semId, st.id, st.cabor_id) as { final_score: number | null } | undefined)
        : undefined;

      const fitRows = db
        .prepare(
          `SELECT computed_score FROM fitness_scores WHERE semester_id = ? AND student_id = ? AND computed_score IS NOT NULL`
        )
        .all(semId, st.id) as Array<{ computed_score: number }>;

      const fitAvg =
        fitRows.length > 0
          ? Math.round((fitRows.reduce((a, b) => a + b.computed_score, 0) / fitRows.length) * 10) / 10
          : null;

      const hr = db
        .prepare(`SELECT sick_days, permission_days, absent_days, wali_note FROM homeroom_records WHERE semester_id = ? AND student_id = ?`)
        .get(semId, st.id) as
        | { sick_days: number; permission_days: number; absent_days: number; wali_note: string }
        | undefined;

      return {
        ...st,
        skill_score: skillSummary?.final_score ?? null,
        skill_done: skillSummary?.final_score !== null && skillSummary?.final_score !== undefined,
        fitness_filled: fitRows.length,
        fitness_total: fitTotal,
        fitness_avg: fitAvg,
        fitness_done: fitRows.length >= fitTotal && fitTotal > 0,
        attendance_done: Boolean(hr),
        note_done: Boolean(hr && hr.wali_note.trim().length > 0),
        data_complete: Boolean(st.nisn.trim() && st.nis.trim()),
      };
    });

    res.json(result);
  });

  router.get('/homeroom/progress', (req: AuthedRequest, res) => {
    const classId = Number(req.query.classId);
    const db = getDb();
    const allowedClasses = getAllowedHomeroomClasses(db, req.auth!.user, req.auth!.semester.id);
    if (!classId || !allowedClasses.some((c) => c.id === classId)) {
      res.status(403).json({ error: 'Tidak memiliki akses ke kelas ini.' });
      return;
    }

    const semesters = db.prepare(`SELECT id, code, label FROM semesters ORDER BY code ASC`).all() as Array<{
      id: number;
      code: string;
      label: string;
    }>;
    const students = db
      .prepare(
        `SELECT s.id, s.name, s.gender, cb.name as cabor_name
         FROM students s
         LEFT JOIN cabor cb ON cb.id = s.cabor_id
         WHERE s.is_active = 1 AND s.class_id = ?
         ORDER BY s.name`
      )
      .all(classId) as Array<{ id: number; name: string; gender: 'L' | 'P'; cabor_name: string | null }>;

    const rows = students.map((st) => {
      const perSem: Record<number, { skill: number | null; fitness: number | null }> = {};
      for (const sem of semesters) {
        const sk = db
          .prepare(`SELECT final_score FROM skill_summaries WHERE semester_id = ? AND student_id = ? LIMIT 1`)
          .get(sem.id, st.id) as { final_score: number | null } | undefined;
        const ft = db
          .prepare(`SELECT AVG(computed_score) as avg_s FROM fitness_scores WHERE semester_id = ? AND student_id = ? AND computed_score IS NOT NULL`)
          .get(sem.id, st.id) as { avg_s: number | null };
        perSem[sem.id] = {
          skill: sk?.final_score ?? null,
          fitness: ft?.avg_s !== null && ft?.avg_s !== undefined ? Math.round(ft.avg_s * 10) / 10 : null,
        };
      }
      return { ...st, semesters: perSem };
    });

    res.json({ semesters, rows });
  });

  // ---------------- CETAK RAPOR ----------------
  router.get('/rapor/data', (req: AuthedRequest, res) => {
    const classId = Number(req.query.classId);
    const studentIdsParam = typeof req.query.studentIds === 'string' ? req.query.studentIds : '';
    const db = getDb();
    const sem = req.auth!.semester;

    const allowedClasses = getAllowedHomeroomClasses(db, req.auth!.user, sem.id);
    const cls = allowedClasses.find((c) => c.id === classId);
    if (!cls) {
      res.status(403).json({ error: 'Anda tidak memiliki akses cetak rapor untuk kelas ini.' });
      return;
    }

    const school = db.prepare(`SELECT * FROM school_info WHERE id = 1`).get();
    const categories = db.prepare(`SELECT * FROM fitness_categories ORDER BY sort_order, min_score`).all() as FitnessCategory[];
    const fitComponents = db
      .prepare(`SELECT * FROM fitness_components WHERE is_active = 1 ORDER BY sort_order, id`)
      .all() as FitnessComponent[];

    let students = db
      .prepare(
        `SELECT s.*, c.name as class_name, c.level as class_level, c.fase as fase, cb.name as cabor_name
         FROM students s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN cabor cb ON cb.id = s.cabor_id
         WHERE s.is_active = 1 AND s.class_id = ?
         ORDER BY s.name`
      )
      .all(classId) as Student[];

    if (studentIdsParam.trim()) {
      const idSet = new Set(
        studentIdsParam
          .split(',')
          .map((x) => Number(x.trim()))
          .filter((n) => Number.isFinite(n) && n > 0)
      );
      if (idSet.size > 0) {
        students = students.filter((s) => idSet.has(s.id));
      }
    }

    const reports = students.map((st) => {
      let skillComponents: Array<{ code: string; name: string; score: number | null }> = [];
      let skillSummary: { final_score: number | null; description: string } = {
        final_score: null,
        description: '',
      };

      if (st.cabor_id) {
        const comps = db
          .prepare(`SELECT id, code, name FROM cabor_components WHERE cabor_id = ? ORDER BY sort_order, id`)
          .all(st.cabor_id) as Array<{ id: number; code: string; name: string }>;
        const scores = db
          .prepare(`SELECT component_id, score FROM skill_scores WHERE semester_id = ? AND student_id = ? AND cabor_id = ?`)
          .all(sem.id, st.id, st.cabor_id) as Array<{ component_id: number; score: number | null }>;
        const sMap = new Map(scores.map((r) => [r.component_id, r.score]));
        skillComponents = comps.map((c) => ({
          code: c.code,
          name: c.name,
          score: sMap.get(c.id) ?? null,
        }));

        const sumRow = db
          .prepare(`SELECT final_score, description FROM skill_summaries WHERE semester_id = ? AND student_id = ? AND cabor_id = ?`)
          .get(sem.id, st.id, st.cabor_id) as { final_score: number | null; description: string } | undefined;
        if (sumRow) {
          skillSummary = sumRow;
        }
      }

      const fitRows = db
        .prepare(`SELECT component_id, raw_input, numeric_value, computed_score FROM fitness_scores WHERE semester_id = ? AND student_id = ?`)
        .all(sem.id, st.id) as Array<{
        component_id: number;
        raw_input: string;
        numeric_value: number | null;
        computed_score: number | null;
      }>;
      const fMap = new Map(fitRows.map((r) => [r.component_id, r]));

      const fitnessItems = fitComponents.map((fc) => {
        const row = fMap.get(fc.id);
        const cat = row?.computed_score !== null && row?.computed_score !== undefined
          ? getFitnessCategory(row.computed_score, categories)
          : null;
        return {
          name: fc.name,
          unit: fc.unit,
          raw_input: row?.raw_input || '-',
          score: row?.computed_score ?? null,
          category: cat?.name || '-',
        };
      });

      const validFitScores = fitnessItems.map((i) => i.score).filter((v): v is number => v !== null);
      const fitnessAvg =
        validFitScores.length > 0
          ? Math.round((validFitScores.reduce((a, b) => a + b, 0) / validFitScores.length) * 10) / 10
          : null;
      const fitnessCategory = getFitnessCategory(fitnessAvg, categories);

      const hr = db
        .prepare(`SELECT sick_days, permission_days, absent_days, wali_note FROM homeroom_records WHERE semester_id = ? AND student_id = ?`)
        .get(sem.id, st.id) as
        | { sick_days: number; permission_days: number; absent_days: number; wali_note: string }
        | undefined;

      return {
        student: st,
        skill: {
          cabor_name: st.cabor_name || '-',
          components: skillComponents,
          final_score: skillSummary.final_score,
          description: skillSummary.description,
        },
        fitness: {
          items: fitnessItems,
          average: fitnessAvg,
          category: fitnessCategory?.name || '-',
        },
        homeroom: hr || { sick_days: 0, permission_days: 0, absent_days: 0, wali_note: '' },
      };
    });

    res.json({
      school,
      semester: sem,
      classInfo: cls,
      reports,
    });
  });

  // ---------------- BACKUP & RESTORE ----------------
  router.get('/backup/download', requireRole('admin'), (_req, res) => {
    const db = getDb();
    db.pragma('wal_checkpoint(TRUNCATE)');
    const buf = fs.readFileSync(DB_PATH);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="backup_erapor_kko_${stamp}.db"`);
    res.send(buf);
  });

  router.post('/backup/restore', requireRole('admin'), upload.single('file'), async (req, res) => {
    if (!req.file || req.file.buffer.length < 100) {
      res.status(400).json({ error: 'File backup database tidak valid.' });
      return;
    }
    const headerStr = req.file.buffer.subarray(0, 16).toString('utf8');
    if (!headerStr.startsWith('SQLite format 3')) {
      res.status(400).json({ error: 'File yang diunggah bukan file database SQLite yang valid (.db).' });
      return;
    }

    try {
      // Simpan cadangan database aktif sebelum menimpa
      const activeDb = getDb();
      if (!fs.existsSync(BACKUPS_DIR)) {
        fs.mkdirSync(BACKUPS_DIR, { recursive: true });
      }
      activeDb.pragma('wal_checkpoint(TRUNCATE)');
      const preRestoreFilename = `sebelum_restore_${formatBackupTimestamp(new Date(), true)}.db`;
      const preRestorePath = path.resolve(BACKUPS_DIR, preRestoreFilename);
      if (preRestorePath.startsWith(BACKUPS_DIR + path.sep)) {
        await activeDb.backup(preRestorePath);
      }

      resetDbConnection();
      const walPath = `${DB_PATH}-wal`;
      const shmPath = `${DB_PATH}-shm`;
      if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
      if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
      fs.writeFileSync(DB_PATH, req.file.buffer);

      // Reopen, verify, clear stale sessions, and mark seeded_at
      const restoredDb = getDb();
      restoredDb.prepare(`SELECT COUNT(*) FROM users`).get();
      restoredDb.prepare(`DELETE FROM sessions`).run();
      restoredDb.prepare(`INSERT OR IGNORE INTO app_meta (key, value) VALUES ('seeded_at', datetime('now'))`).run();
      clearFreshDatabase();

      res.json({
        ok: true,
        message: 'Database berhasil dipulihkan. Silakan login kembali menggunakan akun pada database yang dipulihkan.',
      });
    } catch (err) {
      res.status(500).json({ error: `Gagal memulihkan database: ${(err as Error).message}` });
    }
  });

  return router;
}

export { path };
