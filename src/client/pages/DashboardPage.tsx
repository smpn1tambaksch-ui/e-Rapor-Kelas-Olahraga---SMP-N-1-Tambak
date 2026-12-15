import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  Check,
  Dumbbell,
  FileSpreadsheet,
  Info,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { apiDownload, apiFetch } from '../api.ts';
import type {
  AuthUser,
  DashboardMonitoringRow,
  IncompleteDetailRow,
  SchoolInfo,
  Semester,
} from '../../shared/types.ts';

interface DashboardData {
  counts: {
    users: number;
    online: number;
    pendamping: number;
    students: number;
    classes: number;
    cabor: number;
    components: number;
  };
  monitoringRows: DashboardMonitoringRow[];
  incompleteDetails: IncompleteDetailRow[];
}

interface DashboardPageProps {
  user: AuthUser;
  semester: Semester;
  school: SchoolInfo;
  freshDatabase?: boolean;
  onDismissFreshDb?: () => void;
  onSemesterUpdated: (sem: Semester) => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
  monitoringOnly?: boolean;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  user,
  semester,
  school,
  freshDatabase = false,
  onDismissFreshDb,
  onSemesterUpdated,
  onNotify,
  monitoringOnly = false,
}) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [filterStatus, setFilterStatus] = useState<'all' | 'incomplete' | 'done'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const isAdmin = user.roles.includes('admin');
  const isGuruOr = user.roles.includes('guru_olahraga');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<DashboardData>('/api/dashboard');
      setData(res);
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData, semester.id]);

  const handleToggleInput = async () => {
    setToggling(true);
    try {
      const res = await apiFetch<{ semester: Semester }>('/api/admin/toggle-input', {
        method: 'POST',
      });
      onSemesterUpdated(res.semester);
      onNotify(
        'success',
        res.semester.input_open
          ? 'Input nilai untuk guru dan wali kelas telah dibuka.'
          : 'Input nilai untuk guru dan wali kelas telah ditutup.'
      );
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setToggling(false);
    }
  };

  const handleExportMonitoring = async () => {
    try {
      await apiDownload('/api/monitoring/export', `Monitoring_Progres_${semester.code}.xlsx`);
      onNotify('success', 'Laporan progres berhasil diekspor ke Excel.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const roleHeadline = isAdmin
    ? 'Admin'
    : isGuruOr
      ? 'Guru Olahraga'
      : user.roles.includes('wali_kelas')
        ? 'Wali Kelas'
        : 'Guru Pendamping Cabor';

  const filteredDetails = (data?.incompleteDetails || []).filter((item) => {
    if (filterStatus === 'incomplete' && item.percent >= 100) return false;
    if (filterStatus === 'done' && item.percent < 100) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        item.teacher_name.toLowerCase().includes(q) ||
        item.target_label.toLowerCase().includes(q) ||
        item.role_label.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const renderProgressBar = (pct: number) => {
    const color =
      pct >= 100 ? 'bg-[#16A34A]' : pct > 0 ? 'bg-[#F59E0B]' : 'bg-[#DC2626]';
    const textColor = pct === 0 ? 'text-slate-700' : 'text-white';
    return (
      <div className="w-full bg-slate-200 rounded h-5 overflow-hidden relative flex items-center">
        <div
          className={`h-full progress-striped transition-all duration-300 ${color}`}
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        />
        <span
          className={`absolute inset-0 flex items-center justify-center text-[11px] font-bold tabular-nums ${
            pct < 25 ? 'text-slate-800' : textColor
          }`}
        >
          {pct.toFixed(1)}%
        </span>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {!monitoringOnly && isAdmin && freshDatabase && (
        <div
          role="alert"
          className="bg-red-50 border border-red-300 text-red-800 rounded-lg px-4 py-3 flex items-start justify-between gap-3 shadow-sm"
        >
          <div className="flex items-start gap-2.5 text-xs md:text-sm">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <span>
              Database baru dibuat dengan data default. Jika sebelumnya sudah ada data, kemungkinan lokasi penyimpanan
              berubah. Pulihkan dari Backup &amp; Restore.
            </span>
          </div>
          {onDismissFreshDb && (
            <button
              type="button"
              onClick={onDismissFreshDb}
              aria-label="Tutup peringatan"
              className="p-1 text-red-600 hover:bg-red-100 rounded shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Welcome Banner + Toggle Input Nilai */}
      {!monitoringOnly && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div
            className={`${
              isAdmin ? 'lg:col-span-8' : 'lg:col-span-12'
            } bg-[#0B76E5] text-white rounded-lg p-5 shadow-sm flex items-center gap-4`}
          >
            <div className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base md:text-lg font-bold border-b border-white/25 pb-1.5 mb-1.5">
                Selamat Datang di Halaman {roleHeadline}, Aplikasi e-Rapor Kelas Olahraga
              </h2>
              <p className="text-xs md:text-sm text-sky-50">
                Anda sedang Login Sebagai <strong>{roleHeadline}</strong> pada {school.name}, Semester {semester.label}
              </p>
            </div>
          </div>

          {isAdmin && (
            <div className="lg:col-span-4 bg-[#0B76E5] text-white rounded-lg p-5 shadow-sm flex items-center gap-4">
              <div className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                <Info className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold border-b border-white/25 pb-1.5 mb-2.5">
                  Input Nilai Oleh Guru dan Wali {semester.input_open ? 'dibuka' : 'ditutup'}
                </div>
                <button
                  type="button"
                  disabled={toggling}
                  onClick={handleToggleInput}
                  className={`inline-flex items-center gap-2 px-4 py-1.5 rounded text-xs font-bold shadow-sm transition-colors cursor-pointer ${
                    semester.input_open
                      ? 'bg-[#EF4444] hover:bg-[#DC2626] text-white'
                      : 'bg-[#16A34A] hover:bg-[#15803D] text-white'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>{semester.input_open ? 'Tutup Input Nilai' : 'Buka Input Nilai'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Rekap Data Cards */}
      {!monitoringOnly && (
        <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-[#0B76E5] text-white px-4 py-2.5 font-bold text-sm">REKAP DATA</div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="rounded-lg p-4 text-white bg-gradient-to-r from-[#5B21B6] to-[#7C3AED] flex items-center justify-between shadow-sm">
              <div>
                <div className="text-xs font-medium text-white/90">Pengguna</div>
                <div className="text-2xl font-bold tabular-nums mt-0.5">{data?.counts.users ?? '-'}</div>
              </div>
              <Users className="w-8 h-8 text-white/80" />
            </div>

            <div className="rounded-lg p-4 text-white bg-gradient-to-r from-[#22C55E] to-[#16A34A] flex items-center justify-between shadow-sm">
              <div>
                <div className="text-xs font-medium text-white/90">Online</div>
                <div className="text-2xl font-bold tabular-nums mt-0.5">{data?.counts.online ?? '-'}</div>
              </div>
              <Activity className="w-8 h-8 text-white/80" />
            </div>

            <div className="rounded-lg p-4 text-white bg-gradient-to-r from-[#F43F5E] to-[#EF4444] flex items-center justify-between shadow-sm">
              <div>
                <div className="text-xs font-medium text-white/90">Guru Pendamping</div>
                <div className="text-2xl font-bold tabular-nums mt-0.5">{data?.counts.pendamping ?? '-'}</div>
              </div>
              <UserCheck className="w-8 h-8 text-white/80" />
            </div>

            <div className="rounded-lg p-4 text-white bg-gradient-to-r from-[#334155] to-[#1E293B] flex items-center justify-between shadow-sm">
              <div>
                <div className="text-xs font-medium text-white/90">Siswa</div>
                <div className="text-2xl font-bold tabular-nums mt-0.5">{data?.counts.students ?? '-'}</div>
              </div>
              <Users className="w-8 h-8 text-white/80" />
            </div>

            <div className="rounded-lg p-4 text-white bg-gradient-to-r from-[#FB923C] to-[#F59E0B] flex items-center justify-between shadow-sm">
              <div>
                <div className="text-xs font-medium text-white/90">Rombel</div>
                <div className="text-2xl font-bold tabular-nums mt-0.5">{data?.counts.classes ?? '-'}</div>
              </div>
              <Building2 className="w-8 h-8 text-white/80" />
            </div>

            <div className="rounded-lg p-4 text-white bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] flex items-center justify-between shadow-sm">
              <div>
                <div className="text-xs font-medium text-white/90">Cabang Olahraga</div>
                <div className="text-2xl font-bold tabular-nums mt-0.5">{data?.counts.cabor ?? '-'}</div>
              </div>
              <Dumbbell className="w-8 h-8 text-white/80" />
            </div>
          </div>
        </section>
      )}

      {/* Status Kerja Table */}
      <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B76E5] text-white px-4 py-2.5 font-bold text-sm flex items-center justify-between">
          <span>STATUS KERJA PENILAIAN ({semester.label.toUpperCase()})</span>
          <span className="text-xs font-normal text-sky-100">
            Status Input: {semester.input_open ? 'Dibuka' : 'Ditutup'}
          </span>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-600 mb-3">
            Rincian Progres Input Keterampilan Cabor, Kebugaran Jasmani, Kehadiran Latihan &amp; Catatan Pendamping
            Cabang Olahraga:
          </p>
          <div className="overflow-x-auto border border-slate-200 rounded">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#0B76E5] text-white text-xs">
                  <th className="py-2.5 px-3 border-r border-sky-400/40 w-12 text-center">No</th>
                  <th className="py-2.5 px-3 border-r border-sky-400/40">Jenis Kegiatan</th>
                  <th className="py-2.5 px-3 border-r border-sky-400/40 w-44">Status Pekerjaan</th>
                  <th className="py-2.5 px-3 w-52">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-slate-500">
                      Memuat data monitoring progres...
                    </td>
                  </tr>
                )}
                {!loading && (!data || data.monitoringRows.length === 0) && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-slate-500">
                      Belum ada data kegiatan penilaian pada semester ini.
                    </td>
                  </tr>
                )}
                {!loading &&
                  data?.monitoringRows.map((row) => (
                    <tr key={row.no} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-center tabular-nums text-xs border-r border-slate-200">
                        {row.no}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200">
                        <div className="font-medium text-slate-800 text-[13px]">{row.activity}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {row.category} · {row.filled} dari {row.total} siswa terisi
                        </div>
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200">
                        {row.status === 'Sudah dikerjakan' ? (
                          <span className="inline-flex items-center gap-1 bg-[#16A34A] text-white text-[11px] font-semibold px-2.5 py-1 rounded">
                            <Check className="w-3 h-3" />
                            <span>Sudah dikerjakan</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-[#EF4444] text-white text-[11px] font-semibold px-2.5 py-1 rounded">
                            <X className="w-3 h-3" />
                            <span>Belum dikerjakan</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3">{renderProgressBar(row.percent)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Detailed Siapa yang Belum Selesai Table */}
      <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B3A6B] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <span className="font-bold text-sm">DETAIL PROGRES GURU &amp; WALI (SIAPA YANG BELUM SELESAI)</span>
          <button
            type="button"
            onClick={handleExportMonitoring}
            className="inline-flex items-center gap-1.5 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ekspor Excel</span>
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-md">
              {(
                [
                  ['all', 'Semua'],
                  ['incomplete', 'Belum Selesai'],
                  ['done', 'Selesai 100%'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterStatus(key)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                    filterStatus === key
                      ? 'bg-white text-[#0B3A6B] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama guru, cabor, atau kelas..."
              className="px-3 py-1.5 border border-slate-300 rounded text-xs w-full sm:w-64 outline-none focus:border-[#0B76E5]"
            />
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 text-slate-700 text-xs font-bold">
                  <th className="py-2 px-3 border-r border-slate-200 w-10 text-center">No</th>
                  <th className="py-2 px-3 border-r border-slate-200">Nama Guru / Wali</th>
                  <th className="py-2 px-3 border-r border-slate-200">Peran</th>
                  <th className="py-2 px-3 border-r border-slate-200">Cabor / Kelas</th>
                  <th className="py-2 px-3 border-r border-slate-200 text-center">Terisi / Total</th>
                  <th className="py-2 px-3 w-44">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-[13px]">
                {filteredDetails.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-xs text-slate-500">
                      Tidak ada data yang cocok dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredDetails.map((item, idx) => (
                    <tr key={`${item.teacher_name}-${item.target_label}-${idx}`} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-center tabular-nums text-xs border-r border-slate-200">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-800 border-r border-slate-200">
                        {item.teacher_name}
                      </td>
                      <td className="py-2 px-3 text-slate-600 text-xs border-r border-slate-200">
                        {item.role_label}
                      </td>
                      <td className="py-2 px-3 text-slate-700 border-r border-slate-200">
                        {item.target_label}
                      </td>
                      <td className="py-2 px-3 text-center tabular-nums font-medium border-r border-slate-200">
                        {item.filled} / {item.total}
                      </td>
                      <td className="py-2 px-3">{renderProgressBar(item.percent)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
