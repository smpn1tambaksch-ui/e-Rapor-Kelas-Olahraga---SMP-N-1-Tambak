import type {
  FitnessCategory,
  FitnessComponent,
  FitnessRubricParam,
  FitnessRunRubricRow,
} from './types.ts';

/**
 * Parse mm:ss or m.ss or m,ss into total seconds.
 * Examples:
 * - "2:25" -> 145
 * - "2.25" -> 145
 * - "2,03" -> 123
 * - "2:3"  -> 123
 */
export function parseMmssToSeconds(raw: string): { ok: true; seconds: number; normalized: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'kosong' };
  }
  const normalizedSep = trimmed.replace(/[.,]/g, ':');
  const match = /^(\d{1,2}):(\d{1,2})$/.exec(normalizedSep);
  if (!match) {
    return { ok: false, error: 'cek format' };
  }
  const minutes = parseInt(match[1], 10);
  const secondsPart = parseInt(match[2], 10);
  if (Number.isNaN(minutes) || Number.isNaN(secondsPart) || secondsPart < 0 || secondsPart >= 60) {
    return { ok: false, error: 'cek format' };
  }
  const totalSeconds = minutes * 60 + secondsPart;
  const formatted = `${minutes}:${String(secondsPart).padStart(2, '0')}`;
  return { ok: true, seconds: totalSeconds, normalized: formatted };
}

/**
 * Parse decimal seconds (e.g. "6,6", "6.6", "7,52").
 * Rounds to 1 decimal place before matching rubric, per spec 12.3.
 */
export function parseDecimalSeconds(raw: string): { ok: true; value: number; rounded1: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'kosong' };
  }
  const dotValue = trimmed.replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(dotValue)) {
    return { ok: false, error: 'cek format' };
  }
  const num = Number(dotValue);
  if (!Number.isFinite(num) || num <= 0) {
    return { ok: false, error: 'cek format' };
  }
  const rounded1 = Math.round(num * 10) / 10;
  return { ok: true, value: num, rounded1 };
}

/**
 * Parse integer repetitions (Push Up, Sit Up, Back Up).
 */
export function parseIntegerReps(raw: string): { ok: true; reps: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'kosong' };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: 'cek format' };
  }
  const reps = parseInt(trimmed, 10);
  if (!Number.isFinite(reps) || reps < 0) {
    return { ok: false, error: 'cek format' };
  }
  return { ok: true, reps };
}

/**
 * Compute fitness component score from raw input string, gender, rubric params, and run rubric table.
 * Spec 12.4:
 * - Run rubric ("BATAS BAWAH WAKTU"): sorted ascending by threshold_seconds (from score 100 fastest to score 50 slowest).
 *   If result <= first row -> score 100 (max).
 *   If result >= last row -> score 50 (min).
 *   Otherwise: the row whose threshold_seconds <= result with the largest threshold_seconds (i.e. lowest score among rows with threshold_seconds <= result).
 * - Repetitions rubric: clamp(base_score + (reps - ref_reps), min_score, max_score).
 */
export function evaluateFitnessInput(
  rawInput: string | null | undefined,
  gender: 'L' | 'P',
  component: FitnessComponent,
  params: FitnessRubricParam[],
  runRubrics: FitnessRunRubricRow[]
): {
  empty: boolean;
  valid: boolean;
  error?: string;
  normalizedInput: string;
  numericValue: number | null;
  score: number | null;
} {
  const trimmed = (rawInput ?? '').trim();
  if (!trimmed) {
    return {
      empty: true,
      valid: true,
      normalizedInput: '',
      numericValue: null,
      score: null,
    };
  }

  const param = params.find((p) => p.component_id === component.id && p.gender === gender);

  if (component.input_type === 'mmss') {
    const parsed = parseMmssToSeconds(trimmed);
    if (!parsed.ok) {
      return {
        empty: false,
        valid: false,
        error: parsed.error,
        normalizedInput: trimmed,
        numericValue: null,
        score: null,
      };
    }
    const val = parsed.seconds;
    if (component.max_value > 0 && (val < component.min_value || val > component.max_value)) {
      return {
        empty: false,
        valid: false,
        error: `Rentang ${component.min_value}-${component.max_value} detik`,
        normalizedInput: trimmed,
        numericValue: val,
        score: null,
      };
    }
    const score = matchRunRubric(val, component.id, gender, runRubrics, param);
    return {
      empty: false,
      valid: true,
      normalizedInput: parsed.normalized,
      numericValue: val,
      score,
    };
  }

  if (component.input_type === 'decimal') {
    const parsed = parseDecimalSeconds(trimmed);
    if (!parsed.ok) {
      return {
        empty: false,
        valid: false,
        error: parsed.error,
        normalizedInput: trimmed,
        numericValue: null,
        score: null,
      };
    }
    if (component.max_value > 0 && (parsed.value < component.min_value || parsed.value > component.max_value)) {
      return {
        empty: false,
        valid: false,
        error: `Rentang ${component.min_value}-${component.max_value} detik`,
        normalizedInput: trimmed,
        numericValue: parsed.value,
        score: null,
      };
    }
    const score = matchRunRubric(parsed.rounded1, component.id, gender, runRubrics, param);
    return {
      empty: false,
      valid: true,
      normalizedInput: trimmed.replace('.', ','),
      numericValue: parsed.value,
      score,
    };
  }

  // integer repetitions
  const parsed = parseIntegerReps(trimmed);
  if (!parsed.ok) {
    return {
      empty: false,
      valid: false,
      error: parsed.error,
      normalizedInput: trimmed,
      numericValue: null,
      score: null,
    };
  }
  if (component.max_value > 0 && (parsed.reps < component.min_value || parsed.reps > component.max_value)) {
    return {
      empty: false,
      valid: false,
      error: `Rentang ${component.min_value}-${component.max_value}`,
      normalizedInput: trimmed,
      numericValue: parsed.reps,
      score: null,
    };
  }

  const base = param?.base_score ?? 80;
  const minS = param?.min_score ?? 50;
  const maxS = param?.max_score ?? 100;
  const ref = param?.ref_reps ?? (gender === 'L' ? 18 : 14);
  const rawScore = base + (parsed.reps - ref);
  const score = Math.max(minS, Math.min(maxS, rawScore));

  return {
    empty: false,
    valid: true,
    normalizedInput: String(parsed.reps),
    numericValue: parsed.reps,
    score,
  };
}

function matchRunRubric(
  val: number,
  componentId: number,
  gender: 'L' | 'P',
  runRubrics: FitnessRunRubricRow[],
  param?: FitnessRubricParam
): number {
  const rows = runRubrics
    .filter((r) => r.component_id === componentId && r.gender === gender)
    .sort((a, b) => b.score - a.score); // score 100 (fastest) down to 50 (slowest)

  if (rows.length === 0) {
    return param?.base_score ?? 80;
  }

  // Faster than or equal to first row (score 100)
  if (val <= rows[0].threshold_seconds) {
    return param?.max_score ?? rows[0].score;
  }
  // Slower than or equal to last row (score 50)
  const last = rows[rows.length - 1];
  if (val >= last.threshold_seconds) {
    return param?.min_score ?? last.score;
  }

  // Find the last row (lowest score) whose threshold_seconds <= val
  let matchedScore = rows[0].score;
  for (const row of rows) {
    if (val >= row.threshold_seconds - 1e-9) {
      matchedScore = row.score;
    } else {
      break;
    }
  }
  return matchedScore;
}

export function getFitnessCategory(
  avgScore: number | null,
  categories: FitnessCategory[]
): FitnessCategory | null {
  if (avgScore === null || Number.isNaN(avgScore) || categories.length === 0) {
    return null;
  }
  const sorted = [...categories].sort((a, b) => a.min_score - b.min_score);
  for (const cat of sorted) {
    if (avgScore >= cat.min_score && avgScore <= cat.max_score) {
      return cat;
    }
  }
  if (avgScore > sorted[sorted.length - 1].max_score) {
    return sorted[sorted.length - 1];
  }
  return sorted[0];
}

export function buildSkillDescription(
  items: Array<{ name: string; score: number | null }>,
  highThreshold: number,
  lowThreshold: number
): string {
  const valid = items.filter((i): i is { name: string; score: number } => i.score !== null && Number.isFinite(i.score));
  if (valid.length === 0) return '';

  const high = valid.filter((i) => i.score >= highThreshold).map((i) => i.name.toLowerCase());
  const low = valid.filter((i) => i.score < lowThreshold).map((i) => i.name.toLowerCase());

  const parts: string[] = [];
  if (high.length > 0) {
    parts.push(`Mencapai kompetensi dengan sangat baik dalam hal ${joinIndonesianList(high)}.`);
  } else {
    const sortedDesc = [...valid].sort((a, b) => b.score - a.score);
    const top = sortedDesc.slice(0, Math.min(2, sortedDesc.length)).map((i) => i.name.toLowerCase());
    parts.push(`Mencapai kompetensi dengan baik dalam hal ${joinIndonesianList(top)}.`);
  }

  if (low.length > 0) {
    parts.push(`Perlu peningkatan dalam hal ${joinIndonesianList(low)}.`);
  }

  return parts.join('\n');
}

function joinIndonesianList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} dan ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, serta ${items[items.length - 1]}`;
}
