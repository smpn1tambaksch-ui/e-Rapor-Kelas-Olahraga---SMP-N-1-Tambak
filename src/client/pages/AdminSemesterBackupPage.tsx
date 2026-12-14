import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  DatabaseBackup,
  Download,
  FolderKanban,
  Plus,
  Upload,
} from 'lucide-react';
import { apiDownload, apiFetch } from '../api.ts';
import type { Semester } from '../../shared/types.ts';

export const AdminSemesterPage: React.FC<{
  onSemestersChanged: () => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
}> = ({ onSemestersChanged, onNotify }) => {
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [semesterNumber, setSemesterNumber] = useState('1');
  const [reportPlace, setReportPlace] = useState('Tambak');
  const [reportDate, setReportDate] = useState('');
  const [copyFromId, setCopyFromId] = useState('');

  const [srcCopyId, setSrcCopyId] = useState('');
  const [tgtCopyId, setTgtCopyId] = useState('');

  const load = useCallback(async () => {
    try {
      const rows = await apiFetch<Semester[]>('/api/semesters');
      setSemesters(rows);
      if (rows.length > 0 && !copyFromId) setCopyFromId(String(rows[0].id));
      if (rows.length >= 2 && !srcCopyId) {
        setSrcCopyId(String(rows[0].id));
        setTgtCopyId(String(rows[1].id));
      }
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  }, [copyFromId, onNotify, srcCopyId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/semesters', {
        method: 'POST',
        body: JSON.stringify({
          code,
          label,
          academic_year: academicYear,
          semester_number: semesterNumber,
          report_place: reportPlace,
          report_date: reportDate,
          copyFromSemesterId: copyFromId ? Number(copyFromId) : undefined,
        }),
      });
      setCode('');
      setLabel('');
      setAcademicYear('');
      onNotify('success', 'Semester baru berhasil ditambahkan.');
      load();
      onSemestersChanged();
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleActivate = async (id: number) => {
    try {
      await apiFetch(`/api/semesters/${id}/activate`, { method: 'POST' });
      onNotify('success', 'Semester aktif default telah diperbarui.');
      load();
      onSemestersChanged();
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleCopyRef = async () => {
    try {
      const res = await apiFetch<{ message: string }>('/api/semesters/copy-reference', {
        method: 'POST',
        body: JSON.stringify({
          sourceSemesterId: Number(srcCopyId),
          targetSemesterId: Number(tgtCopyId),
        }),
      });
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  return (
    <div className="space-y-5">
      <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B76E5] text-white px-4 py-2.5 font-bold text-sm flex items-center gap-2">
          <FolderKanban className="w-4 h-4" />
          <span>DAFTAR SEMESTER &amp; TAHUN AJARAN</span>
        </div>
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm border border-slate-200">
            <thead>
              <tr className="bg-[#0B76E5] text-white text-xs">
                <th className="py-2 px-3 border-r border-sky-400/40">Kode</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Label Semester</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Tahun Ajaran</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Tempat &amp; Tanggal Rapor</th>
                <th className="py-2 px-3 border-r border-sky-400/40 text-center">Status Default</th>
                <th className="py-2 px-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[13px]">
              {semesters.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3 font-mono text-xs border-r border-slate-200">{s.code}</td>
                  <td className="py-2 px-3 font-semibold text-slate-800 border-r border-slate-200">{s.label}</td>
                  <td className="py-2 px-3 tabular-nums border-r border-slate-200">{s.academic_year}</td>
                  <td className="py-2 px-3 border-r border-slate-200">
                    {s.report_place}, {s.report_date || '-'}
                  </td>
                  <td className="py-2 px-3 text-center border-r border-slate-200">
                    {s.is_active ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Aktif
                      </span>
                    ) : (
                      <span className="text-slate-500 text-xs">Tidak Aktif</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-center">
                    {!s.is_active && (
                      <button
                        type="button"
                        onClick={() => handleActivate(s.id)}
                        className="px-3 py-1 bg-[#0B3A6B] hover:bg-[#082D54] text-white text-xs font-semibold rounded cursor-pointer"
                      >
                        Jadikan Default
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-[#0B3A6B] text-white px-4 py-2.5 font-bold text-sm flex items-center gap-2">
            <Plus className="w-4 h-4" />
            <span>TAMBAH SEMESTER BARU</span>
          </div>
          <form onSubmit={handleAdd} className="p-4 space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kode (misal 20271)</label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                  placeholder="20271"
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Semester (1 / 2)</label>
                <select
                  value={semesterNumber}
                  onChange={(e) => setSemesterNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
                >
                  <option value="1">1 (Ganjil)</option>
                  <option value="2">2 (Genap)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun Ajaran</label>
                <input
                  type="text"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  required
                  placeholder="2027/2028"
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Label Tampil</label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  required
                  placeholder="2027/2028 Ganjil"
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tempat Rapor</label>
                <input
                  type="text"
                  value={reportPlace}
                  onChange={(e) => setReportPlace(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Rapor</label>
                <input
                  type="text"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  placeholder="18 Desember 2027"
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Salin Penugasan Guru &amp; Wali Kelas dari Semester
              </label>
              <select
                value={copyFromId}
                onChange={(e) => setCopyFromId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
              >
                <option value="">-- Tidak usah salin --</option>
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-[#0B76E5] hover:bg-[#0961BF] text-white text-xs font-semibold rounded cursor-pointer"
            >
              Simpan Semester Baru
            </button>
          </form>
        </section>

        <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-[#0B3A6B] text-white px-4 py-2.5 font-bold text-sm flex items-center gap-2">
            <Copy className="w-4 h-4" />
            <span>SALIN DATA REFERENSI KE SEMESTER BARU</span>
          </div>
          <div className="p-4 space-y-3 text-sm">
            <p className="text-xs text-slate-600 leading-relaxed">
              Data master siswa, guru, cabang olahraga, dan komponen bersifat tetap lintas semester. Gunakan alat ini
              untuk menyalin penugasan Wali Kelas dan Guru Pendamping Cabor dari semester sebelumnya ke semester baru
              tanpa menimpa nilai.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Semester Sumber</label>
              <select
                value={srcCopyId}
                onChange={(e) => setSrcCopyId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
              >
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Semester Tujuan</label>
              <select
                value={tgtCopyId}
                onChange={(e) => setTgtCopyId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
              >
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleCopyRef}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold rounded cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Salin Penugasan Referensi</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

export const AdminBackupPage: React.FC<{
  onRestored: () => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
}> = ({ onRestored, onNotify }) => {
  const [restoring, setRestoring] = useState(false);

  const handleBackup = async () => {
    try {
      await apiDownload('/api/backup/download', 'backup_erapor_kko.db');
      onNotify('success', 'File backup database SQLite berhasil diunduh.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoring(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch<{ message: string }>('/api/backup/restore', {
        method: 'POST',
        body: fd,
      });
      onNotify('success', res.message);
      onRestored();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setRestoring(false);
      e.target.value = '';
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B76E5] text-white px-4 py-2.5 font-bold text-sm flex items-center gap-2">
          <DatabaseBackup className="w-4 h-4" />
          <span>BACKUP DATABASE (SATU FILE SQLITE)</span>
        </div>
        <div className="p-5 space-y-4 text-sm">
          <p className="text-slate-600 text-xs leading-relaxed">
            Seluruh data aplikasi (pengguna, siswa, cabor, komponen, rubrik kebugaran, nilai keterampilan, kebugaran,
            kehadiran latihan, dan catatan pendamping cabang olahraga) tersimpan dalam satu file database SQLite (
            <code>erapor_kko.db</code>). Unduh salinan berkala untuk arsip aman di laptop atau cloud drive sekolah.
          </p>
          <button
            type="button"
            onClick={handleBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0B76E5] hover:bg-[#0961BF] text-white text-xs font-semibold rounded cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Backup Database (.db)</span>
          </button>
        </div>
      </section>

      <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B3A6B] text-white px-4 py-2.5 font-bold text-sm flex items-center gap-2">
          <Upload className="w-4 h-4" />
          <span>RESTORE DATABASE</span>
        </div>
        <div className="p-5 space-y-4 text-sm">
          <p className="text-slate-600 text-xs leading-relaxed">
            Pulihkan seluruh data dari file backup <code>.db</code> sebelumnya. Pastikan file berasal dari aplikasi
            e-Rapor Kelas Olahraga agar struktur tabel sesuai.
          </p>
          <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{restoring ? 'Memulihkan...' : 'Pilih File Backup (.db) & Restore'}</span>
            <input type="file" accept=".db,.sqlite,.sqlite3" onChange={handleRestore} className="hidden" />
          </label>
        </div>
      </section>
    </div>
  );
};
