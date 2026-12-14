import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookCheck,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Dumbbell,
  FileSpreadsheet,
  Lock,
  Save,
  Upload,
} from 'lucide-react';
import { apiDownload, apiFetch } from '../api.ts';
import { buildSkillDescription } from '../../shared/fitnessCalc.ts';
import type { CaborComponent, Semester, Student } from '../../shared/types.ts';

interface SkillContext {
  cabors: Array<{ id: number; name: string }>;
  classes: Array<{ id: number; name: string; level: string }>;
}

interface SkillSheetResponse {
  components: CaborComponent[];
  students: Student[];
  scores: Record<number, Record<number, number | null>>;
  summaries: Record<number, { final_score: number | null; description: string; is_manual_description: boolean }>;
  thresholds: { high_threshold: number; low_threshold: number };
  input_open: boolean;
}

export const SkillManualInputPage: React.FC<{
  semester: Semester;
  onNotify: (t: 'success' | 'error', m: string) => void;
}> = ({ semester, onNotify }) => {
  const [ctx, setCtx] = useState<SkillContext>({ cabors: [], classes: [] });
  const [caborId, setCaborId] = useState<number>(0);
  const [classId, setClassId] = useState<string>('');
  const [sheet, setSheet] = useState<SkillSheetResponse | null>(null);

  const [draftScores, setDraftScores] = useState<Record<number, Record<number, string>>>({});
  const [draftDescs, setDraftDescs] = useState<Record<number, { text: string; manual: boolean }>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<SkillContext>('/api/skills/context')
      .then((res) => {
        setCtx(res);
        if (res.cabors.length > 0) setCaborId(res.cabors[0].id);
      })
      .catch((err) => onNotify('error', (err as Error).message));
  }, [onNotify, semester.id]);

  const loadSheet = useCallback(async () => {
    if (!caborId) return;
    try {
      const qs = new URLSearchParams({ caborId: String(caborId) });
      if (classId) qs.set('classId', classId);
      const data = await apiFetch<SkillSheetResponse>(`/api/skills/scores?${qs.toString()}`);
      setSheet(data);

      const sInit: Record<number, Record<number, string>> = {};
      const dInit: Record<number, { text: string; manual: boolean }> = {};
      for (const st of data.students) {
        sInit[st.id] = {};
        for (const comp of data.components) {
          const val = data.scores[st.id]?.[comp.id];
          sInit[st.id][comp.id] = val !== null && val !== undefined ? String(val) : '';
        }
        const sum = data.summaries[st.id];
        dInit[st.id] = {
          text: sum?.description || '',
          manual: Boolean(sum?.is_manual_description),
        };
      }
      setDraftScores(sInit);
      setDraftDescs(dInit);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  }, [caborId, classId, onNotify]);

  useEffect(() => {
    loadSheet();
  }, [loadSheet, semester.id]);

  const computeStudentSummary = (studentId: number) => {
    if (!sheet) return { finalScore: null as number | null, autoDesc: '' };
    const stScores = draftScores[studentId] || {};
    const valid: Array<{ name: string; score: number; weight: number }> = [];
    const allItems: Array<{ name: string; score: number | null }> = [];

    for (const comp of sheet.components) {
      const raw = (stScores[comp.id] ?? '').trim();
      const num = raw !== '' ? Number(raw.replace(',', '.')) : NaN;
      const validNum = Number.isFinite(num) && num >= 0 && num <= 100 ? num : null;
      allItems.push({ name: comp.name, score: validNum });
      if (validNum !== null) {
        valid.push({ name: comp.name, score: validNum, weight: comp.weight || 1 });
      }
    }

    let finalScore: number | null = null;
    if (valid.length > 0) {
      const totW = valid.reduce((a, b) => a + b.weight, 0);
      const sumW = valid.reduce((a, b) => a + b.score * b.weight, 0);
      finalScore = Math.round((sumW / (totW || 1)) * 10) / 10;
    }
    const autoDesc = buildSkillDescription(
      allItems,
      sheet.thresholds.high_threshold,
      sheet.thresholds.low_threshold
    );
    return { finalScore, autoDesc };
  };

  const handleSave = async () => {
    if (!sheet || !caborId) return;
    setSaving(true);
    try {
      const entries = sheet.students.map((st) => {
        const d = draftDescs[st.id];
        return {
          studentId: st.id,
          scores: draftScores[st.id] || {},
          isManualDescription: d?.manual || false,
          description: d?.text || '',
        };
      });
      await apiFetch('/api/skills/scores', {
        method: 'POST',
        body: JSON.stringify({ caborId, entries }),
      });
      onNotify('success', 'Nilai keterampilan dan deskripsi capaian berhasil disimpan.');
      loadSheet();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const readOnly = sheet ? !sheet.input_open : false;

  return (
    <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-[#0B76E5] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sm">INPUT NILAI KETERAMPILAN CABOR (MANUAL)</span>
        {sheet && !readOnly && (
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Nilai'}</span>
          </button>
        )}
      </div>

      <div className="p-4 space-y-4">
        {readOnly && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded p-3 text-xs flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Input nilai sedang ditutup oleh Administrator. Anda hanya dapat melihat nilai tersimpan.</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 p-3 rounded border border-slate-200">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Cabang Olahraga</label>
            <select
              value={caborId}
              onChange={(e) => setCaborId(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
            >
              {ctx.cabors.length === 0 && <option value={0}>Belum ada cabor ditugaskan</option>}
              {ctx.cabors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Filter Kelas</label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
            >
              <option value="">Semua Kelas</option>
              {ctx.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {sheet && (
          <div className="overflow-x-auto border border-slate-200 rounded">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0B76E5] text-white">
                  <th className="py-2.5 px-2.5 w-9 text-center border-r border-sky-400/40">No</th>
                  <th className="py-2.5 px-3 min-w-[200px] border-r border-sky-400/40">Nama Siswa &amp; Kelas</th>
                  {sheet.components.map((comp) => (
                    <th key={comp.id} className="py-2 px-2 min-w-[95px] text-center border-r border-sky-400/40">
                      <div>{comp.name}</div>
                      {comp.code && <div className="text-[10px] font-normal text-sky-100">{comp.code}</div>}
                    </th>
                  ))}
                  <th className="py-2.5 px-2.5 w-20 text-center border-r border-sky-400/40 bg-[#0B3A6B]">
                    Nilai Akhir
                  </th>
                  <th className="py-2.5 px-3 min-w-[260px]">Capaian Kompetensi (Otomatis / Edit)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sheet.students.length === 0 ? (
                  <tr>
                    <td colSpan={4 + sheet.components.length} className="py-8 text-center text-slate-500">
                      Tidak ada siswa pada pilihan kelas dan cabor ini.
                    </td>
                  </tr>
                ) : (
                  sheet.students.map((st, idx) => {
                    const { finalScore, autoDesc } = computeStudentSummary(st.id);
                    const descState = draftDescs[st.id] || { text: '', manual: false };
                    const shownDesc = descState.manual ? descState.text : autoDesc;

                    return (
                      <tr key={st.id} className="hover:bg-slate-50 align-top">
                        <td className="py-2.5 px-2 text-center tabular-nums border-r border-slate-200">{idx + 1}</td>
                        <td className="py-2.5 px-3 border-r border-slate-200">
                          <div className="font-semibold text-slate-800">{st.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {st.class_name} · {st.nisn || 'Tanpa NISN'}
                          </div>
                        </td>
                        {sheet.components.map((comp) => {
                          const val = draftScores[st.id]?.[comp.id] ?? '';
                          const num = val !== '' ? Number(val.replace(',', '.')) : NaN;
                          const invalid = val !== '' && (val.trim().startsWith('=') || !Number.isFinite(num) || num < 0 || num > 100);
                          return (
                            <td key={comp.id} className="py-2 px-1.5 border-r border-slate-200 text-center">
                              <input
                                type="text"
                                inputMode="decimal"
                                disabled={readOnly}
                                value={val}
                                onChange={(e) => {
                                  const next = e.target.value;
                                  setDraftScores((prev) => ({
                                    ...prev,
                                    [st.id]: { ...(prev[st.id] || {}), [comp.id]: next },
                                  }));
                                }}
                                placeholder="0-100"
                                className={`w-16 px-1.5 py-1.5 text-center border rounded tabular-nums outline-none ${
                                  invalid
                                    ? 'border-red-500 bg-red-50 text-red-700'
                                    : 'border-slate-300 focus:border-[#0B76E5] bg-white'
                                } disabled:bg-slate-100`}
                              />
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-2 text-center font-bold text-sm tabular-nums text-[#0B3A6B] bg-slate-50 border-r border-slate-200">
                          {finalScore !== null ? finalScore.toFixed(1) : '-'}
                        </td>
                        <td className="py-2 px-2.5">
                          <textarea
                            rows={2}
                            disabled={readOnly}
                            value={shownDesc}
                            onChange={(e) => {
                              const txt = e.target.value;
                              setDraftDescs((prev) => ({
                                ...prev,
                                [st.id]: { text: txt, manual: true },
                              }));
                            }}
                            placeholder="Terisi otomatis dari nilai komponen..."
                            className="w-full px-2 py-1 border border-slate-300 rounded text-[11px] leading-snug disabled:bg-slate-100"
                          />
                          {descState.manual && !readOnly && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraftDescs((prev) => ({
                                  ...prev,
                                  [st.id]: { text: autoDesc, manual: false },
                                }))
                              }
                              className="text-[10px] text-[#0B76E5] hover:underline mt-0.5"
                            >
                              Kembalikan ke deskripsi otomatis
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};

export const SkillImportExcelPage: React.FC<{
  semester: Semester;
  onNotify: (t: 'success' | 'error', m: string) => void;
}> = ({ semester, onNotify }) => {
  const [ctx, setCtx] = useState<SkillContext>({ cabors: [], classes: [] });
  const [caborId, setCaborId] = useState<number>(0);
  const [classId, setClassId] = useState<string>('');
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [report, setReport] = useState<{
    importedCount: number;
    failedCount: number;
    failedRows: Array<{ row: number; student: string; reason: string }>;
  } | null>(null);

  useEffect(() => {
    apiFetch<SkillContext>('/api/skills/context')
      .then((res) => {
        setCtx(res);
        if (res.cabors.length > 0) setCaborId(res.cabors[0].id);
        if (res.classes.length > 0) setClassId(String(res.classes[0].id));
      })
      .catch((err) => onNotify('error', (err as Error).message));
  }, [onNotify, semester.id]);

  const handleDownloadTemplate = async () => {
    if (!caborId) return;
    try {
      const qs = new URLSearchParams({ caborId: String(caborId) });
      if (classId) qs.set('classId', classId);
      await apiDownload(`/api/skills/template?${qs.toString()}`, 'Format_Nilai_Cabor.xlsx');
      onNotify('success', 'Format nilai Excel berhasil diunduh.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !caborId) {
      onNotify('error', 'Pilih file Excel terlebih dahulu.');
      return;
    }
    setImporting(true);
    setReport(null);
    try {
      const fd = new FormData();
      fd.append('caborId', String(caborId));
      if (classId) fd.append('classId', classId);
      fd.append('file', file);

      const res = await apiFetch<{
        importedCount: number;
        failedCount: number;
        failedRows: Array<{ row: number; student: string; reason: string }>;
      }>('/api/skills/import', {
        method: 'POST',
        body: fd,
      });
      setReport(res);
      if (res.failedCount === 0) {
        onNotify('success', `Berhasil mengimpor nilai untuk ${res.importedCount} siswa.`);
      } else {
        onNotify(
          'error',
          `${res.importedCount} siswa tersimpan, ${res.failedCount} baris gagal validasi.`
        );
      }
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5 space-y-4">
        <h2 className="text-sm font-bold text-slate-800 uppercase">IMPORT NILAI KETERAMPILAN CABANG OLAHRAGA</h2>

        <div className="space-y-3 max-w-3xl">
          <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
            <label className="sm:col-span-3 text-xs font-bold text-slate-700">Pilih Kelas</label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="sm:col-span-9 px-3 py-2 border border-slate-300 rounded text-sm bg-white"
            >
              <option value="">Semua Kelas</option>
              {ctx.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
            <label className="sm:col-span-3 text-xs font-bold text-slate-700">Pilih Cabang Olahraga</label>
            <select
              value={caborId}
              onChange={(e) => setCaborId(Number(e.target.value))}
              className="sm:col-span-9 px-3 py-2 border border-slate-300 rounded text-sm bg-white"
            >
              {ctx.cabors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Card matching screenshot Import Nilai Rapor */}
      <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
            <FileSpreadsheet className="w-4 h-4 text-[#0B3A6B]" />
            <span>Import Nilai Keterampilan</span>
          </div>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-2 bg-[#0B76E5] hover:bg-[#0961BF] text-white text-xs font-semibold px-3.5 py-2 rounded cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Format Nilai Kelas ini</span>
          </button>
        </div>

        <form onSubmit={handleImport} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
            <label className="sm:col-span-3 text-xs font-bold text-slate-700">Pilih File Nilai</label>
            <div className="sm:col-span-9 flex border border-slate-300 rounded overflow-hidden">
              <label className="px-4 py-2 bg-slate-100 hover:bg-slate-200 border-r border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
                Pilih File
                <input
                  type="file"
                  accept=".xlsx"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
              <div className="px-3 py-2 text-xs text-slate-600 truncate flex-1 bg-white">
                {file ? file.name : 'Tidak ada file yang dipilih'}
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-200 pt-3">
            <button
              type="submit"
              disabled={importing || !file}
              className="inline-flex items-center gap-2 bg-[#0B76E5] hover:bg-[#0961BF] disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{importing ? 'Memproses...' : 'Import Nilai'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Info Box matching screenshot */}
      <div className="bg-[#CFF4FC] border border-[#9EEAF9] text-[#055160] rounded-lg px-5 py-4 text-xs leading-relaxed">
        <div className="font-semibold">
          Data yang diinput pada format nilai tidak boleh berupa formula/rumus !!!
        </div>
        <div>Data dalam bentuk formula/rumus tidak dapat disimpan dalam sistem e-rapor</div>
      </div>

      {report && (
        <section className="bg-white rounded-lg border border-slate-200 shadow-sm p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              Berhasil disimpan: {report.importedCount} siswa
            </span>
            {report.failedCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-red-700">
                <AlertTriangle className="w-4 h-4" />
                Gagal validasi: {report.failedCount} baris
              </span>
            )}
          </div>
          {report.failedRows.length > 0 && (
            <div className="overflow-x-auto border border-red-200 rounded">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-red-50 text-red-900">
                    <th className="py-2 px-3 border-r border-red-200 w-20">Baris Excel</th>
                    <th className="py-2 px-3 border-r border-red-200">Siswa</th>
                    <th className="py-2 px-3">Alasan Penolakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-red-100">
                  {report.failedRows.map((fr, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 tabular-nums border-r border-red-100">{fr.row}</td>
                      <td className="py-2 px-3 font-medium border-r border-red-100">{fr.student}</td>
                      <td className="py-2 px-3 text-red-700">{fr.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export const SkillSavedPage: React.FC<{
  semester: Semester;
  onNotify: (t: 'success' | 'error', m: string) => void;
}> = ({ semester, onNotify }) => {
  const [rows, setRows] = useState<
    Array<{
      student_id: number;
      student_name: string;
      nisn: string;
      class_name: string;
      cabor_name: string;
      final_score: number | null;
      description: string;
    }>
  >([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    apiFetch<typeof rows>('/api/skills/saved')
      .then(setRows)
      .catch((err) => onNotify('error', (err as Error).message));
  }, [onNotify, semester.id]);

  const filtered = rows.filter((r) =>
    !search.trim()
      ? true
      : r.student_name.toLowerCase().includes(search.toLowerCase()) ||
        r.cabor_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-[#0B76E5] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sm flex items-center gap-2">
          <BookCheck className="w-4 h-4" />
          <span>NILAI KETERAMPILAN TERSIMPAN ({semester.label})</span>
        </span>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari siswa atau cabor..."
          className="px-3 py-1 bg-white text-slate-800 rounded text-xs w-56"
        />
      </div>
      <div className="p-4 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs border border-slate-200">
          <thead>
            <tr className="bg-[#0B76E5] text-white">
              <th className="py-2 px-3 w-10 text-center border-r border-sky-400/40">No</th>
              <th className="py-2 px-3 border-r border-sky-400/40">Nama Siswa</th>
              <th className="py-2 px-3 border-r border-sky-400/40">Kelas</th>
              <th className="py-2 px-3 border-r border-sky-400/40">Cabor</th>
              <th className="py-2 px-3 w-20 text-center border-r border-sky-400/40">Nilai Akhir</th>
              <th className="py-2 px-3">Capaian Kompetensi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  Belum ada nilai keterampilan yang tersimpan pada semester ini.
                </td>
              </tr>
            ) : (
              filtered.map((r, idx) => (
                <tr key={`${r.student_id}-${idx}`} className="hover:bg-slate-50">
                  <td className="py-2 px-3 text-center tabular-nums border-r border-slate-200">{idx + 1}</td>
                  <td className="py-2 px-3 font-semibold text-slate-800 border-r border-slate-200">{r.student_name}</td>
                  <td className="py-2 px-3 border-r border-slate-200">{r.class_name}</td>
                  <td className="py-2 px-3 border-r border-slate-200">{r.cabor_name}</td>
                  <td className="py-2 px-3 text-center font-bold text-[#0B3A6B] tabular-nums border-r border-slate-200">
                    {r.final_score !== null ? r.final_score.toFixed(1) : '-'}
                  </td>
                  <td className="py-2 px-3 text-slate-700 whitespace-pre-line">{r.description || '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export const SkillCheckPage: React.FC<{
  semester: Semester;
  onNotify: (t: 'success' | 'error', m: string) => void;
}> = ({ semester, onNotify }) => {
  const [ctx, setCtx] = useState<SkillContext>({ cabors: [], classes: [] });
  const [caborId, setCaborId] = useState(0);
  const [sheet, setSheet] = useState<SkillSheetResponse | null>(null);

  useEffect(() => {
    apiFetch<SkillContext>('/api/skills/context')
      .then((res) => {
        setCtx(res);
        if (res.cabors.length > 0) setCaborId(res.cabors[0].id);
      })
      .catch((err) => onNotify('error', (err as Error).message));
  }, [onNotify, semester.id]);

  useEffect(() => {
    if (!caborId) return;
    apiFetch<SkillSheetResponse>(`/api/skills/scores?caborId=${caborId}`)
      .then(setSheet)
      .catch((err) => onNotify('error', (err as Error).message));
  }, [caborId, onNotify, semester.id]);

  return (
    <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-[#0B76E5] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sm flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4" />
          <span>CEK KELENGKAPAN PENILAIAN KETERAMPILAN</span>
        </span>
        <select
          value={caborId}
          onChange={(e) => setCaborId(Number(e.target.value))}
          className="px-3 py-1 bg-white text-slate-800 rounded text-xs font-semibold"
        >
          {ctx.cabors.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="p-4 overflow-x-auto">
        {sheet && (
          <table className="w-full text-left border-collapse text-xs border border-slate-200">
            <thead>
              <tr className="bg-[#0B76E5] text-white">
                <th className="py-2 px-3 w-10 text-center border-r border-sky-400/40">No</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Nama Siswa</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Kelas</th>
                <th className="py-2 px-3 text-center border-r border-sky-400/40">Komponen Terisi</th>
                <th className="py-2 px-3 text-center border-r border-sky-400/40">Nilai Akhir</th>
                <th className="py-2 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {sheet.students.map((st, idx) => {
                const stMap = sheet.scores[st.id] || {};
                const filled = sheet.components.filter(
                  (c) => stMap[c.id] !== null && stMap[c.id] !== undefined
                ).length;
                const sum = sheet.summaries[st.id];
                const complete = filled === sheet.components.length && sheet.components.length > 0;
                return (
                  <tr key={st.id} className="hover:bg-slate-50">
                    <td className="py-2 px-3 text-center tabular-nums border-r border-slate-200">{idx + 1}</td>
                    <td className="py-2 px-3 font-medium border-r border-slate-200">{st.name}</td>
                    <td className="py-2 px-3 border-r border-slate-200">{st.class_name}</td>
                    <td className="py-2 px-3 text-center tabular-nums border-r border-slate-200">
                      {filled} / {sheet.components.length}
                    </td>
                    <td className="py-2 px-3 text-center font-bold tabular-nums border-r border-slate-200">
                      {sum?.final_score !== null && sum?.final_score !== undefined ? sum.final_score.toFixed(1) : '-'}
                    </td>
                    <td className="py-2 px-3 text-center">
                      {complete ? (
                        <span className="text-emerald-700 font-semibold">Lengkap</span>
                      ) : filled > 0 ? (
                        <span className="text-amber-600 font-semibold">Sebagian</span>
                      ) : (
                        <span className="text-red-600 font-semibold">Belum Diisi</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
};

export const PjokInputPage: React.FC<{
  semester: Semester;
  onNotify: (t: 'success' | 'error', m: string) => void;
}> = ({ semester, onNotify }) => {
  const [rows, setRows] = useState<
    Array<{
      student_id: number;
      student_name: string;
      class_name: string;
      cabor_name: string;
      score: string;
      description: string;
    }>
  >([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    apiFetch<
      Array<{
        student_id: number;
        student_name: string;
        class_name: string;
        cabor_name: string;
        score: number | null;
        description: string;
      }>
    >('/api/pjok/scores')
      .then((list) =>
        setRows(
          list.map((r) => ({
            ...r,
            score: r.score !== null && r.score !== undefined ? String(r.score) : '',
            description: r.description || '',
          }))
        )
      )
      .catch((err) => onNotify('error', (err as Error).message));
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load, semester.id]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiFetch('/api/pjok/scores', {
        method: 'POST',
        body: JSON.stringify({ entries: rows }),
      });
      onNotify('success', 'Nilai mata pelajaran PJOK berhasil disimpan.');
      load();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-[#0B76E5] text-white px-4 py-2.5 flex items-center justify-between">
        <span className="font-bold text-sm flex items-center gap-2">
          <Dumbbell className="w-4 h-4" />
          <span>NILAI MATA PELAJARAN OLAHRAGA (PJOK) - {semester.label}</span>
        </span>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Menyimpan...' : 'Simpan Nilai PJOK'}</span>
        </button>
      </div>
      <div className="p-4 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs border border-slate-200">
          <thead>
            <tr className="bg-[#0B76E5] text-white">
              <th className="py-2 px-3 w-10 text-center border-r border-sky-400/40">No</th>
              <th className="py-2 px-3 border-r border-sky-400/40">Nama Siswa</th>
              <th className="py-2 px-3 border-r border-sky-400/40">Kelas</th>
              <th className="py-2 px-3 border-r border-sky-400/40">Cabor</th>
              <th className="py-2 px-3 w-24 text-center border-r border-sky-400/40">Nilai PJOK</th>
              <th className="py-2 px-3">Deskripsi Capaian PJOK</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((r, idx) => (
              <tr key={r.student_id} className="hover:bg-slate-50">
                <td className="py-2 px-3 text-center tabular-nums border-r border-slate-200">{idx + 1}</td>
                <td className="py-2 px-3 font-medium border-r border-slate-200">{r.student_name}</td>
                <td className="py-2 px-3 border-r border-slate-200">{r.class_name}</td>
                <td className="py-2 px-3 border-r border-slate-200">{r.cabor_name || '-'}</td>
                <td className="py-2 px-2 text-center border-r border-slate-200">
                  <input
                    type="text"
                    value={r.score}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, score: e.target.value } : x))
                      )
                    }
                    placeholder="0-100"
                    className="w-16 px-2 py-1 border border-slate-300 rounded text-center tabular-nums"
                  />
                </td>
                <td className="py-2 px-2">
                  <input
                    type="text"
                    value={r.description}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x))
                      )
                    }
                    placeholder="Deskripsi capaian PJOK..."
                    className="w-full px-2 py-1 border border-slate-300 rounded"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
