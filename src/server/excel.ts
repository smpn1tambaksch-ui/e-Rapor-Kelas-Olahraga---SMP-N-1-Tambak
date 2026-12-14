import ExcelJS from 'exceljs';
import type { CaborComponent, FitnessComponent, Student } from '../shared/types.ts';

function styleHeaderCell(cell: ExcelJS.Cell, bgHex = '1B5583') {
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: bgHex },
  };
  cell.font = { bold: true, color: { argb: 'FFFFFF' }, size: 10 };
  cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  cell.border = {
    top: { style: 'thin', color: { argb: '000000' } },
    left: { style: 'thin', color: { argb: '000000' } },
    bottom: { style: 'thin', color: { argb: '000000' } },
    right: { style: 'thin', color: { argb: '000000' } },
  };
}

function styleDataCell(cell: ExcelJS.Cell, align: 'left' | 'center' | 'right' = 'left') {
  cell.font = { size: 10 };
  cell.alignment = { horizontal: align, vertical: 'middle' };
  cell.border = {
    top: { style: 'thin', color: { argb: 'BFBFBF' } },
    left: { style: 'thin', color: { argb: 'BFBFBF' } },
    bottom: { style: 'thin', color: { argb: 'BFBFBF' } },
    right: { style: 'thin', color: { argb: 'BFBFBF' } },
  };
}

export function isCellFormula(cell: ExcelJS.Cell): boolean {
  const v = cell.value;
  if (v && typeof v === 'object' && ('formula' in v || 'sharedFormula' in v)) {
    return true;
  }
  if (typeof v === 'string' && v.trim().startsWith('=')) {
    return true;
  }
  return false;
}

export function getCellText(cell: ExcelJS.Cell): string {
  const v = cell.value;
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    if ('text' in v && typeof v.text === 'string') return v.text.trim();
    if ('richText' in v && Array.isArray(v.richText)) {
      return v.richText.map((r) => r.text).join('').trim();
    }
    if ('result' in v && v.result !== undefined && v.result !== null) {
      return String(v.result).trim();
    }
  }
  return String(v).trim();
}

export async function generateSkillTemplateWorkbook(params: {
  caborName: string;
  className: string;
  students: Student[];
  components: CaborComponent[];
  existingScores: Map<string, number | null>;
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Worksheet');

  ws.mergeCells(1, 1, 1, 3 + params.components.length);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = `FORMAT IMPORT NILAI KETERAMPILAN ${params.caborName.toUpperCase()}, ${params.className.toUpperCase()}`;
  titleCell.font = { bold: true, size: 12 };

  ws.mergeCells(2, 1, 2, 3 + params.components.length);
  ws.getCell(2, 1).value = 'Isi nilai angka 0-100. DILARANG mengisi formula/rumus (=). Jangan ubah kode komponen di baris 4.';
  ws.getCell(2, 1).font = { italic: true, size: 9, color: { argb: '555555' } };

  // Row 3: human headers, Row 4: component ID tags (hidden/compact or visible code)
  const headers = ['NO', 'NISN', 'NAMA SISWA', ...params.components.map((c) => `${c.code ? `[${c.code}] ` : ''}${c.name}`)];
  const headerRow = ws.getRow(4);
  headerRow.height = 30;
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    styleHeaderCell(cell, '1B5583');
  });

  // Row 5: technical component IDs for exact mapping (avoid name collision)
  const idRow = ws.getRow(5);
  idRow.height = 16;
  idRow.getCell(1).value = 'ID';
  idRow.getCell(2).value = 'NISN';
  idRow.getCell(3).value = 'NAMA';
  params.components.forEach((c, idx) => {
    idRow.getCell(4 + idx).value = `COMP:${c.id}`;
  });
  idRow.eachCell((cell) => {
    cell.font = { size: 8, color: { argb: '64748B' } };
    cell.alignment = { horizontal: 'center' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F1F5F9' } };
  });

  params.students.forEach((st, idx) => {
    const r = ws.getRow(6 + idx);
    r.height = 20;
    const cNo = r.getCell(1);
    cNo.value = idx + 1;
    styleDataCell(cNo, 'center');

    const cNisn = r.getCell(2);
    cNisn.value = st.nisn || '';
    styleDataCell(cNisn, 'center');

    const cName = r.getCell(3);
    cName.value = st.name;
    styleDataCell(cName, 'left');

    params.components.forEach((comp, cIdx) => {
      const cell = r.getCell(4 + cIdx);
      const val = params.existingScores.get(`${st.id}:${comp.id}`);
      cell.value = val !== undefined && val !== null ? val : null;
      styleDataCell(cell, 'center');
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFBEB' } };
    });
  });

  ws.getColumn(1).width = 6;
  ws.getColumn(2).width = 16;
  ws.getColumn(3).width = 34;
  for (let i = 0; i < params.components.length; i++) {
    ws.getColumn(4 + i).width = 18;
  }

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

export async function generateFitnessTemplateWorkbook(params: {
  className: string;
  genderLabel: string;
  students: Student[];
  components: FitnessComponent[];
  existingRaw: Map<string, string>;
  includeScores?: Map<string, { numeric: number | null; score: number | null }>;
  avgScores?: Map<number, number | null>;
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Kebugaran');

  const isExport = Boolean(params.includeScores);
  const colHeaders: string[] = ['NO', 'NISN', 'NAMA SISWA', 'L/P'];
  const colTags: string[] = ['NO', 'NISN', 'NAMA', 'LP'];

  for (const comp of params.components) {
    colHeaders.push(`${comp.name} (${comp.unit})`);
    colTags.push(`FIT:${comp.id}`);
    if (isExport) {
      if (comp.input_type === 'mmss') {
        colHeaders.push(`Total Detik`);
        colTags.push(`SEC:${comp.id}`);
      }
      colHeaders.push(`Nilai ${comp.name}`);
      colTags.push(`SCORE:${comp.id}`);
    }
  }
  if (isExport) {
    colHeaders.push('Rata-rata');
    colTags.push('AVG');
  }

  ws.mergeCells(1, 1, 1, colHeaders.length);
  ws.getCell(1, 1).value = `NILAI KEBUGARAN ${params.genderLabel.toUpperCase()} - ${params.className.toUpperCase()}`;
  ws.getCell(1, 1).font = { bold: true, size: 12 };

  ws.mergeCells(2, 1, 2, colHeaders.length);
  ws.getCell(2, 1).value = 'Lari 600 m ditulis menit:detik (contoh 2:25). Lari 40 m ditulis detik (contoh 6,6). DILARANG menggunakan formula/rumus (=).';
  ws.getCell(2, 1).font = { italic: true, size: 9, color: { argb: '555555' } };

  const headerRow = ws.getRow(4);
  headerRow.height = 28;
  colHeaders.forEach((h, i) => {
    const c = headerRow.getCell(i + 1);
    c.value = h;
    styleHeaderCell(c, '1B5583');
  });

  const tagRow = ws.getRow(5);
  tagRow.height = 16;
  colTags.forEach((t, i) => {
    const c = tagRow.getCell(i + 1);
    c.value = t;
    c.font = { size: 8, color: { argb: '64748B' } };
    c.alignment = { horizontal: 'center' };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F1F5F9' } };
  });

  params.students.forEach((st, idx) => {
    const r = ws.getRow(6 + idx);
    r.height = 20;
    let col = 1;
    r.getCell(col).value = idx + 1;
    styleDataCell(r.getCell(col++), 'center');
    r.getCell(col).value = st.nisn || '';
    styleDataCell(r.getCell(col++), 'center');
    r.getCell(col).value = st.name;
    styleDataCell(r.getCell(col++), 'left');
    r.getCell(col).value = st.gender;
    styleDataCell(r.getCell(col++), 'center');

    for (const comp of params.components) {
      const raw = params.existingRaw.get(`${st.id}:${comp.id}`) ?? '';
      const rawCell = r.getCell(col++);
      rawCell.value = raw || null;
      styleDataCell(rawCell, 'center');
      rawCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFBEB' } };
      if (isExport && params.includeScores) {
        const sc = params.includeScores.get(`${st.id}:${comp.id}`);
        if (comp.input_type === 'mmss') {
          const secCell = r.getCell(col++);
          secCell.value = sc?.numeric ?? null;
          styleDataCell(secCell, 'center');
        }
        const scoreCell = r.getCell(col++);
        scoreCell.value = sc?.score ?? null;
        styleDataCell(scoreCell, 'center');
      }
    }

    if (isExport && params.avgScores) {
      const avgCell = r.getCell(col++);
      avgCell.value = params.avgScores.get(st.id) ?? null;
      styleDataCell(avgCell, 'center');
      avgCell.font = { bold: true, size: 10 };
    }
  });

  ws.getColumn(1).width = 6;
  ws.getColumn(2).width = 16;
  ws.getColumn(3).width = 34;
  ws.getColumn(4).width = 7;
  for (let c = 5; c <= colHeaders.length; c++) {
    ws.getColumn(c).width = 16;
  }

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

export async function generateStudentsWorkbook(students: Student[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Data Siswa');

  ws.mergeCells(1, 1, 1, 9);
  ws.getCell(1, 1).value = 'DATA SISWA KELAS KHUSUS OLAHRAGA - SMP NEGERI 1 TAMBAK';
  ws.getCell(1, 1).font = { bold: true, size: 12 };

  ws.mergeCells(2, 1, 2, 9);
  ws.getCell(2, 1).value = 'Kolom L/P diisi L atau P. Kolom KELAS contoh: Kelas 7 KKO atau 7. Kolom CABOR sesuai nama cabor terdaftar.';
  ws.getCell(2, 1).font = { italic: true, size: 9, color: { argb: '555555' } };

  const headers = ['NO', 'NIS', 'NISN', 'NAMA SISWA', 'L/P', 'KELAS', 'CABOR', 'ALAMAT', 'NAMA ORANG TUA'];
  const headerRow = ws.getRow(4);
  headerRow.height = 26;
  headers.forEach((h, i) => {
    const c = headerRow.getCell(i + 1);
    c.value = h;
    styleHeaderCell(c, '1B5583');
  });

  students.forEach((st, idx) => {
    const r = ws.getRow(5 + idx);
    r.getCell(1).value = idx + 1;
    styleDataCell(r.getCell(1), 'center');
    r.getCell(2).value = st.nis || '';
    styleDataCell(r.getCell(2), 'center');
    r.getCell(3).value = st.nisn || '';
    styleDataCell(r.getCell(3), 'center');
    r.getCell(4).value = st.name;
    styleDataCell(r.getCell(4), 'left');
    r.getCell(5).value = st.gender;
    styleDataCell(r.getCell(5), 'center');
    r.getCell(6).value = st.class_name || '';
    styleDataCell(r.getCell(6), 'center');
    r.getCell(7).value = st.cabor_name || '';
    styleDataCell(r.getCell(7), 'left');
    r.getCell(8).value = st.address || '';
    styleDataCell(r.getCell(8), 'left');
    r.getCell(9).value = st.parent_name || '';
    styleDataCell(r.getCell(9), 'left');
  });

  ws.getColumn(1).width = 6;
  ws.getColumn(2).width = 14;
  ws.getColumn(3).width = 16;
  ws.getColumn(4).width = 34;
  ws.getColumn(5).width = 7;
  ws.getColumn(6).width = 16;
  ws.getColumn(7).width = 18;
  ws.getColumn(8).width = 28;
  ws.getColumn(9).width = 24;

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

export async function generateTeachersWorkbook(
  users: Array<{ username: string; full_name: string; nip: string; email: string; phone: string; roles: string[] }>
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Data Guru');

  ws.mergeCells(1, 1, 1, 7);
  ws.getCell(1, 1).value = 'DATA GURU & PENGGUNA e-RAPOR KELAS OLAHRAGA';
  ws.getCell(1, 1).font = { bold: true, size: 12 };

  const headers = ['NO', 'USERNAME', 'NAMA LENGKAP', 'NIP', 'EMAIL', 'NO HP', 'PERAN (pisahkan koma)'];
  const headerRow = ws.getRow(3);
  headerRow.height = 24;
  headers.forEach((h, i) => {
    const c = headerRow.getCell(i + 1);
    c.value = h;
    styleHeaderCell(c, '1B5583');
  });

  users.forEach((u, idx) => {
    const r = ws.getRow(4 + idx);
    r.getCell(1).value = idx + 1;
    styleDataCell(r.getCell(1), 'center');
    r.getCell(2).value = u.username;
    styleDataCell(r.getCell(2), 'left');
    r.getCell(3).value = u.full_name;
    styleDataCell(r.getCell(3), 'left');
    r.getCell(4).value = u.nip || '';
    styleDataCell(r.getCell(4), 'center');
    r.getCell(5).value = u.email || '';
    styleDataCell(r.getCell(5), 'left');
    r.getCell(6).value = u.phone || '';
    styleDataCell(r.getCell(6), 'center');
    r.getCell(7).value = u.roles.join(', ');
    styleDataCell(r.getCell(7), 'left');
  });

  ws.getColumn(1).width = 6;
  ws.getColumn(2).width = 20;
  ws.getColumn(3).width = 32;
  ws.getColumn(4).width = 22;
  ws.getColumn(5).width = 28;
  ws.getColumn(6).width = 16;
  ws.getColumn(7).width = 32;

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

export async function generateMonitoringIncompleteWorkbook(
  semesterLabel: string,
  rows: Array<{ teacher_name: string; role_label: string; target_label: string; filled: number; total: number; percent: number }>
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Progres Penilaian');

  ws.mergeCells(1, 1, 1, 7);
  ws.getCell(1, 1).value = `LAPORAN PROGRES INPUT PENILAIAN - ${semesterLabel}`;
  ws.getCell(1, 1).font = { bold: true, size: 12 };

  const headers = ['NO', 'NAMA GURU / WALI', 'PERAN', 'CABOR / KELAS', 'TERISI', 'TOTAL SISWA', 'PERSENTASE (%)'];
  const headerRow = ws.getRow(3);
  headerRow.height = 24;
  headers.forEach((h, i) => {
    const c = headerRow.getCell(i + 1);
    c.value = h;
    styleHeaderCell(c, '1B5583');
  });

  rows.forEach((row, idx) => {
    const r = ws.getRow(4 + idx);
    r.getCell(1).value = idx + 1;
    styleDataCell(r.getCell(1), 'center');
    r.getCell(2).value = row.teacher_name;
    styleDataCell(r.getCell(2), 'left');
    r.getCell(3).value = row.role_label;
    styleDataCell(r.getCell(3), 'left');
    r.getCell(4).value = row.target_label;
    styleDataCell(r.getCell(4), 'left');
    r.getCell(5).value = row.filled;
    styleDataCell(r.getCell(5), 'center');
    r.getCell(6).value = row.total;
    styleDataCell(r.getCell(6), 'center');
    r.getCell(7).value = `${row.percent}%`;
    styleDataCell(r.getCell(7), 'center');
  });

  ws.getColumn(1).width = 6;
  ws.getColumn(2).width = 30;
  ws.getColumn(3).width = 22;
  ws.getColumn(4).width = 24;
  ws.getColumn(5).width = 12;
  ws.getColumn(6).width = 14;
  ws.getColumn(7).width = 16;

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}
