import React, { useCallback, useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { apiFetch } from '../api.ts';
import type { ClassRoom, SchoolInfo, Semester, Student } from '../../shared/types.ts';

interface RaporReportItem {
  student: Student;
  skill: {
    cabor_name: string;
    components: Array<{ code: string; name: string; score: number | null }>;
    final_score: number | null;
    description: string;
  };
  fitness: {
    items: Array<{ name: string; unit: string; raw_input: string; score: number | null; category: string }>;
    average: number | null;
    category: string;
  };
  homeroom: {
    sick_days: number;
    permission_days: number;
    absent_days: number;
    wali_note: string;
  };
}

interface RaporPayload {
  school: SchoolInfo;
  semester: Semester;
  classInfo: ClassRoom;
  reports: RaporReportItem[];
}

const LOWERCASE_PARTICLES = new Set(['bin', 'binti', 'van', 'de']);

function formatNameSegment(seg: string): string {
  if (!seg) return seg;
  const hasUpper = /[A-Z]/.test(seg);
  const hasLower = /[a-z]/.test(seg);
  if (hasUpper && hasLower) return seg;
  return seg.charAt(0).toUpperCase() + seg.slice(1).toLowerCase();
}

function toProperName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '';

  return trimmed
    .split(/\s+/)
    .map((word, wordIdx) => {
      const match = /^([("']*)([^,;:)("']+)([,;:)("']*)$/.exec(word);
      const prefix = match ? match[1] : '';
      const core = match ? match[2] : word;
      const suffix = match ? match[3] : '';

      const lowerCore = core.toLowerCase();
      if (wordIdx > 0 && LOWERCASE_PARTICLES.has(lowerCore)) {
        return prefix + lowerCore + suffix;
      }

      const formattedCore = core
        .split('.')
        .map((dotPart) =>
          dotPart
            .split('-')
            .map((hyphenPart) => formatNameSegment(hyphenPart))
            .join('-')
        )
        .join('.');

      return prefix + formattedCore + suffix;
    })
    .join(' ');
}

export const RaporPrintPage: React.FC<{
  semester: Semester;
  onNotify: (t: 'success' | 'error', m: string) => void;
}> = ({ semester, onNotify }) => {
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [classId, setClassId] = useState(0);
  const [students, setStudents] = useState<Student[]>([]);
  const [printMode, setPrintMode] = useState<'single' | 'multi' | 'all'>('single');
  const [singleStudentId, setSingleStudentId] = useState<number>(0);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [startPage, setStartPage] = useState<number>(3);
  const [hidePageNumber, setHidePageNumber] = useState<boolean>(false);
  const [payload, setPayload] = useState<RaporPayload | null>(null);
  const [loading, setLoading] = useState(false);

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
    apiFetch<Student[]>(`/api/students?classId=${classId}`)
      .then((list) => {
        setStudents(list);
        if (list.length > 0) {
          setSingleStudentId(list[0].id);
          setSelectedIds([list[0].id]);
        } else {
          setSingleStudentId(0);
          setSelectedIds([]);
        }
      })
      .catch((err) => onNotify('error', (err as Error).message));
  }, [classId, onNotify]);

  const loadPreview = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ classId: String(classId) });
      if (printMode === 'single' && singleStudentId) {
        qs.set('studentIds', String(singleStudentId));
      } else if (printMode === 'multi' && selectedIds.length > 0) {
        qs.set('studentIds', selectedIds.join(','));
      }
      const res = await apiFetch<RaporPayload>(`/api/rapor/data?${qs.toString()}`);
      setPayload(res);
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [classId, onNotify, printMode, selectedIds, singleStudentId]);

  useEffect(() => {
    if (classId && (printMode === 'all' || (printMode === 'single' && singleStudentId) || (printMode === 'multi' && selectedIds.length > 0))) {
      loadPreview();
    }
  }, [classId, loadPreview, printMode, selectedIds, singleStudentId, semester.id]);

  const handlePrint = () => {
    window.print();
  };

  const toggleMulti = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-5">
      {/* Control Panel (hidden when printing) */}
      <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden no-print">
        <div className="bg-[#0B76E5] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-sm flex items-center gap-2">
            <Printer className="w-4 h-4" />
            <span>CETAK RAPOR KELAS KHUSUS OLAHRAGA ({semester.label})</span>
          </span>
          <button
            type="button"
            onClick={handlePrint}
            disabled={!payload || payload.reports.length === 0}
            className="inline-flex items-center gap-2 bg-[#0B3A6B] hover:bg-[#082D54] disabled:opacity-50 text-white text-xs font-semibold px-4 py-1.5 rounded cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / Ekspor PDF (A4 Portrait)</span>
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Pilih Kelas</label>
              <select
                value={classId}
                onChange={(e) => setClassId(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Pilihan Cetak</label>
              <select
                value={printMode}
                onChange={(e) => setPrintMode(e.target.value as 'single' | 'multi' | 'all')}
                className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
              >
                <option value="single">Satu Siswa</option>
                <option value="multi">Pilih Beberapa Siswa</option>
                <option value="all">Satu Kelas Sekaligus ({students.length} siswa)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nomor Halaman Mulai Dari</label>
              <input
                type="number"
                min={1}
                disabled={hidePageNumber}
                value={startPage}
                onChange={(e) => setStartPage(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 border border-slate-300 rounded tabular-nums disabled:bg-slate-100"
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={hidePageNumber}
                  onChange={(e) => setHidePageNumber(e.target.checked)}
                />
                <span>Halaman tanpa nomor</span>
              </label>
            </div>
          </div>

          {printMode === 'single' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Pilih Siswa</label>
              <select
                value={singleStudentId}
                onChange={(e) => setSingleStudentId(Number(e.target.value))}
                className="w-full md:w-96 px-3 py-2 border border-slate-300 rounded bg-white"
              >
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} ({st.cabor_name || '-'})
                  </option>
                ))}
              </select>
            </div>
          )}

          {printMode === 'multi' && (
            <div className="border border-slate-200 rounded p-3 bg-slate-50">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-slate-700">
                  Centang Siswa yang Akan Dicetak ({selectedIds.length} dipilih):
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(selectedIds.length === students.length ? [] : students.map((s) => s.id))
                  }
                  className="text-[#0B76E5] font-semibold hover:underline"
                >
                  {selectedIds.length === students.length ? 'Batal Pilih Semua' : 'Pilih Semua'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 max-h-40 overflow-y-auto">
                {students.map((st) => (
                  <label key={st.id} className="flex items-center gap-1.5 cursor-pointer truncate">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(st.id)}
                      onChange={() => toggleMulti(st.id)}
                    />
                    <span className="truncate">{st.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* A4 Preview & Print Sheets */}
      {loading && (
        <div className="bg-white p-8 rounded border border-slate-200 text-center text-xs text-slate-500 no-print">
          Menyiapkan pratinjau rapor...
        </div>
      )}

      {!loading && payload && (
        <div className="space-y-6 print-only-container">
          {payload.reports.map((rep, idx) => {
            const pageNumber = startPage;
            const st = rep.student;
            return (
              <article
                key={`${st.id}-${idx}`}
                className="rapor-sheet bg-white mx-auto shadow-md border border-slate-300 p-8 md:p-10 max-w-[210mm] text-black text-[11px] leading-[1.4]"
              >
                {/* Header Identity Block (aligned with e-Rapor SMP Umum) */}
                <div className="w-full flex items-start gap-3 mb-3">
                  {payload.school.logo_data && (
                    <img
                      src={payload.school.logo_data}
                      alt="Logo Sekolah"
                      className="w-12 h-12 object-contain shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0 flex justify-between items-start gap-x-6 text-[11px]">
                    <div className="flex-1 min-w-0 grid grid-cols-[96px_auto_1fr] gap-y-0.5">
                      <span>Nama Murid</span>
                      <span className="pr-1.5">:</span>
                      <span className="font-bold min-w-0 break-words">{st.name}</span>

                      <span>NIS/NISN</span>
                      <span className="pr-1.5">:</span>
                      <span className="tabular-nums min-w-0 break-words">
                        {st.nis || '-'} / {st.nisn || '-'}
                      </span>

                      <span>Sekolah</span>
                      <span className="pr-1.5">:</span>
                      <span className="font-semibold uppercase min-w-0 break-words">{payload.school.name}</span>

                      <span>Alamat</span>
                      <span className="pr-1.5">:</span>
                      <span className="min-w-0 break-words">{payload.school.address}</span>
                    </div>

                    <div className="shrink-0 ml-auto grid grid-cols-[auto_auto_auto] gap-y-0.5">
                      <span className="whitespace-nowrap pr-4">Kelas</span>
                      <span className="pr-1.5">:</span>
                      <span className="whitespace-nowrap">{st.class_name}</span>

                      <span className="whitespace-nowrap pr-4">Fase</span>
                      <span className="pr-1.5">:</span>
                      <span className="whitespace-nowrap">{st.fase || payload.classInfo.fase || 'D'}</span>

                      <span className="whitespace-nowrap pr-4">Semester</span>
                      <span className="pr-1.5">:</span>
                      <span className="whitespace-nowrap">{payload.semester.semester_number}</span>

                      <span className="whitespace-nowrap pr-4">Tahun Ajaran</span>
                      <span className="pr-1.5">:</span>
                      <span className="tabular-nums whitespace-nowrap">{payload.semester.academic_year}</span>
                    </div>
                  </div>
                </div>

                {/* Main Title */}
                <div className="w-full border-t border-black pt-3 mb-3.5 rapor-avoid-break">
                  <h2 className="text-center font-bold text-[13px] tracking-wide uppercase">
                    LAPORAN HASIL BELAJAR KELAS KHUSUS OLAHRAGA
                  </h2>
                </div>

                {/* Bagian A: Nilai Keterampilan Cabang Olahraga */}
                <div className="mb-3.5">
                  <div className="font-bold text-[11px] mb-1">A. Nilai Keterampilan Cabang Olahraga</div>
                  <table className="rapor-table w-full border-collapse border border-black text-[10.5px] mb-2">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-black py-1.5 px-2 w-8 text-center">No</th>
                        <th className="border border-black py-1.5 px-2 text-left w-36">Cabang Olahraga</th>
                        <th className="border border-black py-1.5 px-2 text-center w-20">Nilai Akhir</th>
                        <th className="border border-black py-1.5 px-2 text-left">Capaian Kompetensi</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-black py-1.5 px-2 text-center tabular-nums">1</td>
                        <td className="border border-black py-1.5 px-2 font-semibold">{rep.skill.cabor_name}</td>
                        <td className="border border-black py-1.5 px-2 text-center font-bold tabular-nums text-[11.5px]">
                          {rep.skill.final_score !== null ? rep.skill.final_score.toFixed(1) : '-'}
                        </td>
                        <td className="border border-black py-1.5 px-2 whitespace-pre-line">
                          {rep.skill.description || '-'}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {rep.skill.components.length > 0 && (
                    <table className="rapor-table w-full border-collapse border border-black text-[10px]">
                      <thead>
                        <tr className="bg-slate-50">
                          <th className="border border-black py-1 px-2 w-8 text-center">No</th>
                          <th className="border border-black py-1 px-2 text-left">
                            Komponen Keterampilan ({rep.skill.cabor_name})
                          </th>
                          <th className="border border-black py-1 px-2 text-center w-20">Nilai</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rep.skill.components.map((comp, cIdx) => (
                          <tr key={cIdx}>
                            <td className="border border-black py-0.5 px-2 text-center tabular-nums">{cIdx + 1}</td>
                            <td className="border border-black py-0.5 px-2">{comp.name}</td>
                            <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                              {comp.score !== null ? comp.score : '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Bagian B: Nilai Kebugaran Jasmani */}
                <div className="mb-3.5 rapor-avoid-break">
                  <div className="font-bold text-[11px] mb-1">B. Nilai Kebugaran Jasmani</div>
                  <table className="rapor-table w-full border-collapse border border-black text-[10.5px]">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-black py-1.5 px-2 w-8 text-center">No</th>
                        <th className="border border-black py-1.5 px-2 text-left">Komponen Kebugaran</th>
                        <th className="border border-black py-1.5 px-2 text-center w-36">Hasil Tes</th>
                        <th className="border border-black py-1.5 px-2 text-center w-20">Nilai</th>
                        <th className="border border-black py-1.5 px-2 text-center w-28">Kategori</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rep.fitness.items.map((fi, fIdx) => (
                        <tr key={fIdx}>
                          <td className="border border-black py-1 px-2 text-center tabular-nums">{fIdx + 1}</td>
                          <td className="border border-black py-1 px-2">{fi.name}</td>
                          <td className="border border-black py-1 px-2 text-center tabular-nums">
                            {fi.raw_input !== '-' ? `${fi.raw_input} ${fi.unit}` : '-'}
                          </td>
                          <td className="border border-black py-1 px-2 text-center tabular-nums font-medium">
                            {fi.score !== null ? fi.score : '-'}
                          </td>
                          <td className="border border-black py-1 px-2 text-center">{fi.category}</td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50 font-bold">
                        <td colSpan={3} className="border border-black py-1 px-2 text-right">
                          Rata-rata Nilai Kebugaran Jasmani Keseluruhan
                        </td>
                        <td className="border border-black py-1 px-2 text-center tabular-nums">
                          {rep.fitness.average !== null ? rep.fitness.average.toFixed(1) : '-'}
                        </td>
                        <td className="border border-black py-1 px-2 text-center">{rep.fitness.category}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Bagian C: Ketidakhadiran Latihan & Catatan Pendamping Cabang Olahraga */}
                <div className="mb-3 rapor-avoid-break">
                  <div className="font-bold text-[11px] mb-1">
                    C. Ketidakhadiran Latihan dan Catatan Pendamping Cabang Olahraga
                  </div>
                  <div className="grid grid-cols-12 gap-3">
                    <div className="col-span-5">
                      <table className="w-full border-collapse border border-black text-[10.5px]">
                        <thead>
                          <tr>
                            <th colSpan={2} className="border border-black py-1 px-2 text-center bg-slate-100">
                              Ketidakhadiran Latihan
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className="border border-black py-1 px-2 w-1/2">Sakit</td>
                            <td className="border border-black py-1 px-2 tabular-nums">
                              : {rep.homeroom.sick_days} hari
                            </td>
                          </tr>
                          <tr>
                            <td className="border border-black py-1 px-2">Izin</td>
                            <td className="border border-black py-1 px-2 tabular-nums">
                              : {rep.homeroom.permission_days} hari
                            </td>
                          </tr>
                          <tr>
                            <td className="border border-black py-1 px-2">Tanpa Keterangan</td>
                            <td className="border border-black py-1 px-2 tabular-nums">
                              : {rep.homeroom.absent_days} hari
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                    <div className="col-span-7">
                      <div className="border border-black h-full flex flex-col">
                        <div className="border-b border-black py-1 px-2 font-bold text-center bg-slate-100 text-[10.5px]">
                          Catatan Pendamping Cabang Olahraga
                        </div>
                        <div className="p-2 text-[10.5px] flex-1 min-h-[54px] whitespace-pre-line">
                          {rep.homeroom.wali_note || '-'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Signature Block matching e-Rapor SMP */}
                <div className="rapor-avoid-break mt-4 text-[10.5px]">
                  {/* Baris pertama: Orang Tua Murid (kiri) & Wali Kelas (kanan) */}
                  <div className="flex justify-between items-start gap-6">
                    <div className="text-left">
                      <div>Orang Tua Murid</div>
                      <div className="h-14" />
                      <div className="underline">......................................</div>
                    </div>
                    <div className="text-left shrink-0">
                      <div>
                        {payload.semester.report_place || 'Tambak'}, {payload.semester.report_date || '18 Desember 2026'}
                      </div>
                      <div>Wali Kelas</div>
                      <div className="h-11" />
                      <div className="font-bold underline">
                        {payload.classInfo.wali_name?.trim()
                          ? toProperName(payload.classInfo.wali_name)
                          : '................................'}
                      </div>
                      <div className="tabular-nums">
                        {payload.classInfo.wali_nip ? `NIP ${payload.classInfo.wali_nip}` : 'NIP -'}
                      </div>
                    </div>
                  </div>

                  {/* Baris kedua: Kepala Sekolah (tengah halaman) */}
                  <div className="mt-4 flex flex-col items-center text-center">
                    <div>Kepala Sekolah</div>
                    <div className="h-14 flex items-center justify-center relative min-w-[180px]">
                      {payload.school.stamp_data && (
                        <img
                          src={payload.school.stamp_data}
                          alt="Stempel"
                          className="h-14 object-contain opacity-80 absolute left-2"
                        />
                      )}
                      {payload.school.headmaster_sign_data && (
                        <img
                          src={payload.school.headmaster_sign_data}
                          alt="TTD Kepala Sekolah"
                          className="h-12 object-contain"
                        />
                      )}
                    </div>
                    <div className="font-bold underline">{payload.school.headmaster_name}</div>
                    <div className="tabular-nums">NIP {payload.school.headmaster_nip}</div>
                  </div>
                </div>

                {/* Page Footer */}
                <div className="mt-6 pt-1.5 border-t border-black flex items-center justify-between text-[9.5px] italic">
                  <span>
                    {st.class_name} | {st.name} | {st.nis || st.nisn || '-'}
                  </span>
                  {!hidePageNumber && <span className="tabular-nums not-italic">Halaman : {pageNumber}</span>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
