import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Lock,
  Save,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { apiDownload, apiFetch } from '../api.ts';
import { evaluateFitnessInput, getFitnessCategory } from '../../shared/fitnessCalc.ts';
import type {
  Cabor,
  ClassRoom,
  FitnessCategory,
  FitnessComponent,
  FitnessRubricParam,
  FitnessRunRubricRow,
  Semester,
  Student,
} from '../../shared/types.ts';

interface FitnessSheetData {
  components: FitnessComponent[];
  params: FitnessRubricParam[];
  runRubrics: FitnessRunRubricRow[];
  categories: FitnessCategory[];
  students: Student[];
  scores: Record<number, Record<number, { raw_input: string; numeric_value: number | null; computed_score: number | null }>>;
  input_open: boolean;
}

export const FitnessInputPage: React.FC<{
  semester: Semester;
  onNotify: (t: 'success' | 'error', m: string) => void;
}> = ({ semester, onNotify }) => {
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [classId, setClassId] = useState<number>(0);
  const [gender, setGender] = useState<'all' | 'L' | 'P'>('L');
  const [sheet, setSheet] = useState<FitnessSheetData | null>(null);
  const [draftInputs, setDraftInputs] = useState<Record<number, Record<number, string>>>({});
  const [saving, setSaving] = useState(false);
  const [importReport, setImportReport] = useState<{
    importedCount: number;
    failedCount: number;
    failedRows: Array<{ row: number; student: string; reason: string }>;
  } | null>(null);

  useEffect(() => {
    apiFetch<{ classes: ClassRoom[] }>('/api/homeroom/context')
      .then((res) => {
        setClasses(res.classes);
        if (res.classes.length > 0) setClassId(res.classes[0].id);
      })
      .catch((err) => onNotify('error', (err as Error).message));
  }, [onNotify, semester.id]);

  const loadSheet = useCallback(async () => {
    if (!classId) return;
    try {
      const qs = new URLSearchParams({ classId: String(classId) });
      if (gender !== 'all') qs.set('gender', gender);
      const data = await apiFetch<FitnessSheetData>(`/api/fitness/scores?${qs.toString()}`);
      setSheet(data);

      const init: Record<number, Record<number, string>> = {};
      for (const st of data.students) {
        init[st.id] = {};
        for (const comp of data.components) {
          init[st.id][comp.id] = data.scores[st.id]?.[comp.id]?.raw_input ?? '';
        }
      }
      setDraftInputs(init);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  }, [classId, gender, onNotify]);

  useEffect(() => {
    loadSheet();
  }, [loadSheet, semester.id]);

  const handleSave = async () => {
    if (!sheet || !classId) return;
    setSaving(true);
    try {
      const entries = sheet.students.map((st) => ({
        studentId: st.id,
        values: draftInputs[st.id] || {},
      }));
      await apiFetch('/api/fitness/scores', {
        method: 'POST',
        body: JSON.stringify({ classId, entries }),
      });
      onNotify('success', 'Nilai kebugaran jasmani berhasil disimpan.');
      loadSheet();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleTemplate = async (isExport: boolean) => {
    if (!classId) return;
    const qs = new URLSearchParams({ classId: String(classId) });
    if (gender !== 'all') qs.set('gender', gender);
    if (isExport) qs.set('export', '1');
    try {
      await apiDownload(`/api/fitness/template?${qs.toString()}`, isExport ? 'Export_Kebugaran.xlsx' : 'Format_Kebugaran.xlsx');
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !classId) return;
    try {
      const fd = new FormData();
      fd.append('classId', String(classId));
      fd.append('file', file);
      const res = await apiFetch<{
        importedCount: number;
        failedCount: number;
        failedRows: Array<{ row: number; student: string; reason: string }>;
      }>('/api/fitness/import', { method: 'POST', body: fd });
      setImportReport(res);
      if (res.failedCount === 0) {
        onNotify('success', `Berhasil mengimpor kebugaran untuk ${res.importedCount} siswa.`);
      } else {
        onNotify('error', `${res.importedCount} siswa tersimpan, ${res.failedCount} baris gagal.`);
      }
      loadSheet();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      e.target.value = '';
    }
  };

  const readOnly = sheet ? !sheet.input_open : false;

  return (
    <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-[#0B76E5] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sm flex items-center gap-2">
          <Activity className="w-4 h-4" />
          <span>INPUT NILAI KEBUGARAN JASMANI ({semester.label})</span>
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleTemplate(false)}
            className="inline-flex items-center gap-1.5 bg-[#0B3A6B] hover:bg-[#082D54] text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Format Excel</span>
          </button>
          {!readOnly && (
            <label className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Import Excel</span>
              <input type="file" accept=".xlsx" onChange={handleImport} className="hidden" />
            </label>
          )}
          <button
            type="button"
            onClick={() => handleTemplate(true)}
            className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ekspor Excel</span>
          </button>
          {!readOnly && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Nilai'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-4">
        {readOnly && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded p-3 text-xs flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Input nilai sedang ditutup oleh Administrator (mode baca saja).</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3 rounded border border-slate-200">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={classId}
              onChange={(e) => setClassId(Number(e.target.value))}
              className="px-3 py-1.5 border border-slate-300 rounded text-xs font-semibold bg-white"
            >
              {classes.length === 0 && <option value={0}>Belum ada kelas ditugaskan</option>}
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded">
              {(
                [
                  ['L', 'Putra (L)'],
                  ['P', 'Putri (P)'],
                  ['all', 'Semua (L & P)'],
                ] as const
              ).map(([gKey, gLabel]) => (
                <button
                  key={gKey}
                  type="button"
                  onClick={() => setGender(gKey)}
                  className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${
                    gender === gKey ? 'bg-white text-[#0B3A6B] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {gLabel}
                </button>
              ))}
            </div>
          </div>

          <span className="text-[11px] text-slate-500">
            Lari 600 m: format <code>menit:detik</code> (contoh 2:25). Lari 40 m: detik (contoh 6,6). Kosong = belum tes.
          </span>
        </div>

        {sheet && (
          <div className="overflow-x-auto border border-slate-200 rounded">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#1B5583] text-white">
                  <th className="py-2 px-2 w-8 text-center border-r border-sky-400/30">No</th>
                  <th className="py-2 px-2.5 min-w-[190px] border-r border-sky-400/30">Nama Siswa</th>
                  {sheet.components.map((comp) => (
                    <React.Fragment key={comp.id}>
                      <th className="py-2 px-2 text-center border-r border-sky-400/30 min-w-[88px]">
                        <div>{comp.name}</div>
                        <div className="text-[10px] font-normal text-sky-100">({comp.unit})</div>
                      </th>
                      {comp.input_type === 'mmss' && (
                        <th className="py-2 px-1.5 text-center border-r border-sky-400/30 w-16">Total detik</th>
                      )}
                      <th className="py-2 px-1.5 text-center border-r border-sky-400/30 w-16 bg-[#0B3A6B]">
                        Nilai
                      </th>
                    </React.Fragment>
                  ))}
                  <th className="py-2 px-2 text-center border-r border-sky-400/30 w-20 bg-[#0B3A6B]">Rata-rata</th>
                  <th className="py-2 px-2 text-center w-24 bg-[#0B3A6B]">Kategori</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sheet.students.map((st, idx) => {
                  const stVals = draftInputs[st.id] || {};
                  const evaluatedItems = sheet.components.map((comp) => ({
                    comp,
                    ev: evaluateFitnessInput(stVals[comp.id], st.gender, comp, sheet.params, sheet.runRubrics),
                  }));
                  const validScores = evaluatedItems
                    .map((i) => i.ev.score)
                    .filter((s): s is number => s !== null);
                  const avg =
                    validScores.length > 0
                      ? Math.round((validScores.reduce((a, b) => a + b, 0) / validScores.length) * 10) / 10
                      : null;
                  const cat = getFitnessCategory(avg, sheet.categories);

                  return (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="py-1.5 px-2 text-center tabular-nums border-r border-slate-200">{idx + 1}</td>
                      <td className="py-1.5 px-2.5 border-r border-slate-200">
                        <div className="font-semibold text-slate-800">{st.name}</div>
                        <div className="text-[10px] text-slate-500">Gender: {st.gender}</div>
                      </td>
                      {evaluatedItems.map(({ comp, ev }) => (
                        <React.Fragment key={comp.id}>
                          <td className="py-1.5 px-1.5 border-r border-slate-200 text-center bg-amber-50/40">
                            <input
                              type="text"
                              disabled={readOnly}
                              value={stVals[comp.id] ?? ''}
                              onChange={(e) => {
                                const v = e.target.value;
                                setDraftInputs((prev) => ({
                                  ...prev,
                                  [st.id]: { ...(prev[st.id] || {}), [comp.id]: v },
                                }));
                              }}
                              className={`w-16 px-1.5 py-1 text-center border rounded tabular-nums outline-none text-blue-700 font-medium ${
                                !ev.empty && !ev.valid
                                  ? 'border-red-500 bg-red-50 text-red-700'
                                  : 'border-slate-300 bg-white focus:border-[#0B76E5]'
                              } disabled:bg-slate-100`}
                            />
                            {!ev.empty && !ev.valid && (
                              <div className="text-[10px] text-red-600 font-semibold mt-0.5">{ev.error}</div>
                            )}
                          </td>
                          {comp.input_type === 'mmss' && (
                            <td className="py-1.5 px-1.5 text-center tabular-nums text-slate-700 border-r border-slate-200">
                              {ev.valid && !ev.empty ? ev.numericValue : ''}
                            </td>
                          )}
                          <td className="py-1.5 px-1.5 text-center tabular-nums font-semibold text-slate-900 border-r border-slate-200">
                            {ev.valid && !ev.empty ? ev.score : ''}
                          </td>
                        </React.Fragment>
                      ))}
                      <td className="py-1.5 px-2 text-center font-bold tabular-nums text-[#0B3A6B] bg-slate-50 border-r border-slate-200">
                        {avg !== null ? avg.toFixed(1) : '-'}
                      </td>
                      <td className="py-1.5 px-2 text-center font-semibold bg-slate-50">
                        {cat ? <span style={{ color: cat.color_hex }}>{cat.name}</span> : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {importReport && importReport.failedRows.length > 0 && (
          <div className="border border-red-200 rounded p-3 bg-red-50 text-xs space-y-2">
            <div className="font-bold text-red-800 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>Laporan Baris Gagal Impor Kebugaran ({importReport.failedRows.length})</span>
            </div>
            <ul className="list-disc pl-5 text-red-700 space-y-0.5">
              {importReport.failedRows.map((f, i) => (
                <li key={i}>
                  Baris {f.row} ({f.student}): {f.reason}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
};

export const HomeroomRecordsPage: React.FC<{
  semester: Semester;
  onNotify: (t: 'success' | 'error', m: string) => void;
}> = ({ semester, onNotify }) => {
  const [cabors, setCabors] = useState<Cabor[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [caborId, setCaborId] = useState(0);
  const [classId, setClassId] = useState(0);
  const [rows, setRows] = useState<
    Array<{
      student_id: number;
      student_name: string;
      nisn: string;
      class_name: string;
      sick_days: number;
      permission_days: number;
      absent_days: number;
      wali_note: string;
    }>
  >([]);
  const [inputOpen, setInputOpen] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pendingFilter, setPendingFilter] = useState<{ type: 'cabor' | 'class'; value: number } | null>(null);

  useEffect(() => {
    apiFetch<{ cabors: Cabor[]; classes: ClassRoom[] }>('/api/homeroom/records/context')
      .then((res) => {
        setCabors(res.cabors);
        setClasses(res.classes);
        setDirty(false);
        if (res.cabors.length > 0) {
          setCaborId(res.cabors[0].id);
        } else {
          setCaborId(0);
          setRows([]);
        }
        setClassId(0);
      })
      .catch((err) => onNotify('error', (err as Error).message));
  }, [onNotify, semester.id]);

  const load = useCallback(async () => {
    if (!caborId) return;
    try {
      const qs = new URLSearchParams({ caborId: String(caborId) });
      if (classId) qs.set('classId', String(classId));
      const data = await apiFetch<{ rows: typeof rows; input_open: boolean }>(
        `/api/homeroom/records?${qs.toString()}`
      );
      setRows(data.rows);
      setInputOpen(data.input_open);
      setDirty(false);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  }, [caborId, classId, onNotify]);

  useEffect(() => {
    load();
  }, [load, semester.id]);

  const handleFilterChange = (type: 'cabor' | 'class', value: number) => {
    if (dirty) {
      setPendingFilter({ type, value });
      return;
    }
    if (type === 'cabor') {
      setCaborId(value);
    } else {
      setClassId(value);
    }
  };

  const confirmFilterChange = () => {
    if (!pendingFilter) return;
    setDirty(false);
    if (pendingFilter.type === 'cabor') {
      setCaborId(pendingFilter.value);
    } else {
      setClassId(pendingFilter.value);
    }
    setPendingFilter(null);
  };

  const handleSave = async () => {
    if (!caborId) return;
    setSaving(true);
    try {
      await apiFetch('/api/homeroom/records', {
        method: 'POST',
        body: JSON.stringify({ caborId, entries: rows }),
      });
      setDirty(false);
      onNotify('success', 'Kehadiran latihan dan catatan pendamping cabang olahraga berhasil disimpan.');
      load();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-[#0B76E5] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sm flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4" />
          <span>INPUT KEHADIRAN LATIHAN &amp; CATATAN PENDAMPING CABANG OLAHRAGA ({semester.label})</span>
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Pilih Cabang Olahraga"
            value={caborId}
            onChange={(e) => handleFilterChange('cabor', Number(e.target.value))}
            className="px-3 py-1 bg-white text-slate-800 rounded text-xs font-semibold"
          >
            {cabors.length === 0 && <option value={0}>Belum ada cabor ditugaskan</option>}
            {cabors.map((cb) => (
              <option key={cb.id} value={cb.id}>
                {cb.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter Kelas"
            value={classId}
            onChange={(e) => handleFilterChange('class', Number(e.target.value))}
            className="px-3 py-1 bg-white text-slate-800 rounded text-xs font-semibold"
          >
            <option value={0}>Semua Kelas</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {inputOpen && rows.length > 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Data'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-3 overflow-x-auto">
        {!inputOpen && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded p-3 text-xs flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Input data sedang ditutup oleh Administrator (mode baca saja).</span>
          </div>
        )}

        {dirty && inputOpen && (
          <div className="bg-sky-50 border border-sky-200 text-sky-900 rounded px-3 py-2 text-xs flex items-center justify-between">
            <span>Terdapat perubahan yang belum disimpan. Klik tombol Simpan Data untuk menyimpan.</span>
          </div>
        )}

        <table className="w-full text-left border-collapse text-xs border border-slate-200">
          <thead>
            <tr className="bg-[#0B76E5] text-white">
              <th className="py-2 px-2.5 w-10 text-center border-r border-sky-400/40">No</th>
              <th className="py-2 px-3 min-w-[200px] border-r border-sky-400/40">Nama Siswa</th>
              <th className="py-2 px-3 min-w-[110px] border-r border-sky-400/40">Kelas</th>
              <th className="py-2 px-2 w-20 text-center border-r border-sky-400/40">Sakit</th>
              <th className="py-2 px-2 w-20 text-center border-r border-sky-400/40">Izin</th>
              <th className="py-2 px-2 w-24 text-center border-r border-sky-400/40">Tanpa Ket.</th>
              <th className="py-2 px-3 min-w-[280px]">Catatan Pendamping Cabang Olahraga</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                  {cabors.length === 0
                    ? 'Belum ada cabang olahraga yang ditugaskan kepada Anda pada semester ini.'
                    : 'Tidak ada siswa aktif pada cabang olahraga dan kelas terpilih.'}
                </td>
              </tr>
            ) : (
              rows.map((r, idx) => (
                <tr key={r.student_id} className="hover:bg-slate-50">
                  <td className="py-2 px-2.5 text-center tabular-nums border-r border-slate-200">{idx + 1}</td>
                  <td className="py-2 px-3 font-medium text-slate-800 border-r border-slate-200">{r.student_name}</td>
                  <td className="py-2 px-3 text-slate-600 border-r border-slate-200">{r.class_name}</td>
                  <td className="py-2 px-2 text-center border-r border-slate-200">
                    <input
                      type="number"
                      min={0}
                      disabled={!inputOpen}
                      value={r.sick_days}
                      onChange={(e) => {
                        const val = Math.max(0, parseInt(e.target.value || '0', 10) || 0);
                        setDirty(true);
                        setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, sick_days: val } : x)));
                      }}
                      className="w-16 px-2 py-1 border border-slate-300 rounded text-center tabular-nums disabled:bg-slate-100"
                    />
                  </td>
                  <td className="py-2 px-2 text-center border-r border-slate-200">
                    <input
                      type="number"
                      min={0}
                      disabled={!inputOpen}
                      value={r.permission_days}
                      onChange={(e) => {
                        const val = Math.max(0, parseInt(e.target.value || '0', 10) || 0);
                        setDirty(true);
                        setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, permission_days: val } : x)));
                      }}
                      className="w-16 px-2 py-1 border border-slate-300 rounded text-center tabular-nums disabled:bg-slate-100"
                    />
                  </td>
                  <td className="py-2 px-2 text-center border-r border-slate-200">
                    <input
                      type="number"
                      min={0}
                      disabled={!inputOpen}
                      value={r.absent_days}
                      onChange={(e) => {
                        const val = Math.max(0, parseInt(e.target.value || '0', 10) || 0);
                        setDirty(true);
                        setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, absent_days: val } : x)));
                      }}
                      className="w-16 px-2 py-1 border border-slate-300 rounded text-center tabular-nums disabled:bg-slate-100"
                    />
                  </td>
                  <td className="py-2 px-2.5">
                    <textarea
                      rows={2}
                      disabled={!inputOpen}
                      value={r.wali_note}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDirty(true);
                        setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, wali_note: val } : x)));
                      }}
                      placeholder="Tulis catatan perkembangan latihan, sikap, dan motivasi siswa pada cabang olahraga ini..."
                      className="w-full px-2 py-1 border border-slate-300 rounded text-xs disabled:bg-slate-100"
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pendingFilter && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="bg-[#0B3A6B] text-white px-4 py-3 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <h3 className="font-semibold text-sm">Perubahan Belum Disimpan</h3>
            </div>
            <div className="p-4 space-y-4 text-xs text-slate-700">
              <p>
                Anda memiliki perubahan data kehadiran latihan atau catatan pendamping yang belum disimpan. Jika berpindah
                filter sekarang, perubahan tersebut akan hilang.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingFilter(null)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={confirmFilterChange}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded font-semibold cursor-pointer"
                >
                  Pindah Tanpa Simpan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export const HomeroomCheckPage: React.FC<{
  semester: Semester;
  onNotify: (t: 'success' | 'error', m: string) => void;
}> = ({ semester, onNotify }) => {
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [classId, setClassId] = useState(0);
  const [rows, setRows] = useState<
    Array<{
      id: number;
      name: string;
      cabor_name: string | null;
      skill_score: number | null;
      skill_done: boolean;
      fitness_filled: number;
      fitness_total: number;
      fitness_avg: number | null;
      fitness_done: boolean;
      attendance_done: boolean;
      note_done: boolean;
      data_complete: boolean;
    }>
  >([]);

  useEffect(() => {
    apiFetch<{ classes: ClassRoom[] }>('/api/homeroom/context')
      .then((res) => {
        setClasses(res.classes);
        if (res.classes.length > 0) setClassId(res.classes[0].id);
      })
      .catch((err) => onNotify('error', (err as Error).message));
  }, [onNotify, semester.id]);

  useEffect(() => {
    if (!classId) return;
    apiFetch<typeof rows>(`/api/homeroom/check?classId=${classId}`)
      .then(setRows)
      .catch((err) => onNotify('error', (err as Error).message));
  }, [classId, onNotify, semester.id]);

  const badge = (ok: boolean, textOk = 'Lengkap', textNo = 'Kurang') =>
    ok ? (
      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
        <CheckCircle2 className="w-3.5 h-3.5" /> {textOk}
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
        <AlertTriangle className="w-3.5 h-3.5" /> {textNo}
      </span>
    );

  return (
    <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-[#0B76E5] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sm">CEK KELENGKAPAN PENILAIAN KELAS ({semester.label})</span>
        <select
          value={classId}
          onChange={(e) => setClassId(Number(e.target.value))}
          className="px-3 py-1 bg-white text-slate-800 rounded text-xs font-semibold"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="p-4 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs border border-slate-200">
          <thead>
            <tr className="bg-[#0B76E5] text-white">
              <th className="py-2 px-2.5 w-10 text-center border-r border-sky-400/40">No</th>
              <th className="py-2 px-3 border-r border-sky-400/40">Nama Siswa</th>
              <th className="py-2 px-3 border-r border-sky-400/40">Cabor</th>
              <th className="py-2 px-3 text-center border-r border-sky-400/40">Nilai Cabor</th>
              <th className="py-2 px-3 text-center border-r border-sky-400/40">Nilai Kebugaran</th>
              <th className="py-2 px-3 text-center border-r border-sky-400/40">Kehadiran Latihan</th>
              <th className="py-2 px-3 text-center border-r border-sky-400/40">Catatan Pendamping</th>
              <th className="py-2 px-3 text-center">NIS/NISN</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((r, idx) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="py-2 px-2.5 text-center tabular-nums border-r border-slate-200">{idx + 1}</td>
                <td className="py-2 px-3 font-medium text-slate-800 border-r border-slate-200">{r.name}</td>
                <td className="py-2 px-3 border-r border-slate-200">{r.cabor_name || '-'}</td>
                <td className="py-2 px-3 text-center border-r border-slate-200">
                  {r.skill_done ? (
                    <span className="text-emerald-700 font-bold tabular-nums">{r.skill_score?.toFixed(1)}</span>
                  ) : (
                    <span className="text-red-600 font-semibold">Belum</span>
                  )}
                </td>
                <td className="py-2 px-3 text-center border-r border-slate-200 tabular-nums">
                  {r.fitness_done ? (
                    <span className="text-emerald-700 font-bold">{r.fitness_avg?.toFixed(1)}</span>
                  ) : (
                    <span className="text-amber-600 font-semibold">
                      {r.fitness_filled}/{r.fitness_total}
                    </span>
                  )}
                </td>
                <td className="py-2 px-3 text-center border-r border-slate-200">{badge(r.attendance_done, 'Ada', 'Belum')}</td>
                <td className="py-2 px-3 text-center border-r border-slate-200">{badge(r.note_done, 'Ada', 'Kosong')}</td>
                <td className="py-2 px-3 text-center">{badge(r.data_complete, 'Lengkap', 'Belum')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export const HomeroomProgressPage: React.FC<{
  semester: Semester;
  onNotify: (t: 'success' | 'error', m: string) => void;
}> = ({ semester, onNotify }) => {
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [classId, setClassId] = useState(0);
  const [data, setData] = useState<{
    semesters: Array<{ id: number; code: string; label: string }>;
    rows: Array<{
      id: number;
      name: string;
      cabor_name: string | null;
      semesters: Record<number, { skill: number | null; fitness: number | null }>;
    }>;
  } | null>(null);

  useEffect(() => {
    apiFetch<{ classes: ClassRoom[] }>('/api/homeroom/context')
      .then((res) => {
        setClasses(res.classes);
        if (res.classes.length > 0) setClassId(res.classes[0].id);
      })
      .catch((err) => onNotify('error', (err as Error).message));
  }, [onNotify, semester.id]);

  useEffect(() => {
    if (!classId) return;
    apiFetch<typeof data>(`/api/homeroom/progress?classId=${classId}`)
      .then(setData)
      .catch((err) => onNotify('error', (err as Error).message));
  }, [classId, onNotify]);

  return (
    <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-[#0B76E5] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sm flex items-center gap-2">
          <TrendingUp className="w-4 h-4" />
          <span>PERKEMBANGAN NILAI SISWA ANTAR SEMESTER</span>
        </span>
        <select
          value={classId}
          onChange={(e) => setClassId(Number(e.target.value))}
          className="px-3 py-1 bg-white text-slate-800 rounded text-xs font-semibold"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="p-4 overflow-x-auto">
        {data && (
          <table className="w-full text-left border-collapse text-xs border border-slate-200">
            <thead>
              <tr className="bg-[#0B76E5] text-white">
                <th className="py-2 px-2.5 w-10 text-center border-r border-sky-400/40">No</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Nama Siswa</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Cabor</th>
                {data.semesters.map((s) => (
                  <th key={s.id} className="py-2 px-3 text-center border-r border-sky-400/40">
                    <div>{s.label}</div>
                    <div className="text-[10px] font-normal text-sky-100">Cabor / Kebugaran</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.rows.map((r, idx) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="py-2 px-2.5 text-center tabular-nums border-r border-slate-200">{idx + 1}</td>
                  <td className="py-2 px-3 font-medium text-slate-800 border-r border-slate-200">{r.name}</td>
                  <td className="py-2 px-3 border-r border-slate-200">{r.cabor_name || '-'}</td>
                  {data.semesters.map((s) => {
                    const val = r.semesters[s.id];
                    return (
                      <td key={s.id} className="py-2 px-3 text-center tabular-nums border-r border-slate-200">
                        <span className="font-semibold text-[#0B3A6B]">
                          {val?.skill !== null && val?.skill !== undefined ? val.skill.toFixed(1) : '-'}
                        </span>
                        <span className="text-slate-400 mx-1">/</span>
                        <span className="font-semibold text-emerald-700">
                          {val?.fitness !== null && val?.fitness !== undefined ? val.fitness.toFixed(1) : '-'}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
};
