import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  BookCheck,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  DatabaseBackup,
  Dumbbell,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  Printer,
  ShieldAlert,
  TrendingUp,
  UserCheck,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../api.ts';
import type { AuthUser, SchoolInfo, Semester, UserRole } from '../../shared/types.ts';

export type NavKey =
  | 'dashboard'
  | 'profil'
  | 'users'
  | 'ref-school'
  | 'ref-teachers'
  | 'ref-students'
  | 'ref-classes'
  | 'ref-cabor'
  | 'ref-cabor-comp'
  | 'ref-fitness-comp'
  | 'ref-fitness-rubric'
  | 'ref-assignments'
  | 'ref-logo-ttd'
  | 'ref-report-date'
  | 'ref-student-photos'
  | 'semesters'
  | 'monitoring'
  | 'backup'
  | 'skill-input'
  | 'skill-import'
  | 'skill-saved'
  | 'skill-check'
  | 'pjok-input'
  | 'fitness-input'
  | 'homeroom-records'
  | 'homeroom-check'
  | 'homeroom-progress'
  | 'rapor-print';

interface AppShellProps {
  user: AuthUser;
  semester: Semester;
  semesters: Semester[];
  school: SchoolInfo;
  activeNav: NavKey;
  onNavigate: (nav: NavKey) => void;
  onSwitchSemester: (semId: number) => void;
  onLogout: () => void;
  onPasswordChanged: () => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
  children: React.ReactNode;
}

function hasRole(user: AuthUser, roles: UserRole[]): boolean {
  return user.roles.some((r) => roles.includes(r));
}

function roleLabel(roles: UserRole[]): string {
  const labels: Record<UserRole, string> = {
    admin: 'Admin',
    guru_olahraga: 'Guru Olahraga',
    pendamping: 'Pendamping Cabor',
    wali_kelas: 'Wali Kelas',
  };
  return roles.map((r) => labels[r] || r).join(' · ');
}

export const AppShell: React.FC<AppShellProps> = ({
  user,
  semester,
  semesters,
  activeNav,
  onNavigate,
  onSwitchSemester,
  onLogout,
  onPasswordChanged,
  onNotify,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [refExpanded, setRefExpanded] = useState(activeNav.startsWith('ref-'));
  const [skillExpanded, setSkillExpanded] = useState(activeNav === 'skill-input' || activeNav === 'skill-import');

  // Force change password state
  const [oldPwd, setOldPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const isAdmin = hasRole(user, ['admin']);
  const isGuruOr = hasRole(user, ['guru_olahraga']);
  const isPendamping = hasRole(user, ['pendamping']);
  const isWali = hasRole(user, ['wali_kelas']);

  const handleForcePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 6) {
      onNotify('error', 'Password baru minimal 6 karakter.');
      return;
    }
    if (newPwd !== confirmPwd) {
      onNotify('error', 'Konfirmasi password tidak cocok.');
      return;
    }
    setSavingPwd(true);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: oldPwd, newPassword: newPwd }),
      });
      onNotify('success', 'Password berhasil diperbarui.');
      onPasswordChanged();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSavingPwd(false);
    }
  };

  const navBtn = (key: NavKey, label: string, Icon: React.ComponentType<{ className?: string }>, indent = false) => {
    const active = activeNav === key;
    return (
      <button
        key={key}
        type="button"
        onClick={() => {
          onNavigate(key);
          setSidebarOpen(false);
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-[13px] rounded-md transition-colors cursor-pointer ${
          indent ? 'pl-8' : ''
        } ${
          active
            ? 'bg-[#EFF6FF] text-[#0E76D8] font-semibold border border-[#BFDBFE]'
            : 'text-slate-700 hover:bg-slate-100 font-medium'
        }`}
      >
        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#0E76D8]' : 'text-slate-500'}`} />
        <span className="truncate">{label}</span>
      </button>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F4F6F9]">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[260px] bg-white border-r border-slate-200 flex flex-col shrink-0 transition-transform duration-200 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0E76D8] text-white flex items-center justify-center shrink-0">
              <Dumbbell className="w-4 h-4" />
            </div>
            <span className="font-bold text-[15px] text-[#0E76D8] truncate">e-Rapor KKO</span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-slate-500 hover:text-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
          <PanelLeftClose className="hidden lg:block w-4 h-4 text-[#0E76D8]" />
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navBtn('dashboard', 'Dashboard', LayoutDashboard)}
          {navBtn('profil', 'Profil', UserCircle)}

          {isAdmin && (
            <>
              {navBtn('users', 'Data Pengguna', Users)}
              <div>
                <button
                  type="button"
                  onClick={() => setRefExpanded((v) => !v)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-[13px] rounded-md transition-colors cursor-pointer ${
                    activeNav.startsWith('ref-')
                      ? 'bg-[#EFF6FF] text-[#0E76D8] font-semibold border border-[#BFDBFE]'
                      : 'text-slate-700 hover:bg-slate-100 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <FolderKanban className="w-4 h-4 shrink-0 text-[#0E76D8]" />
                    <span className="truncate">Data Referensi</span>
                  </span>
                  {refExpanded ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
                </button>
                {refExpanded && (
                  <div className="mt-1 space-y-0.5 border-l border-slate-200 ml-5 pl-1">
                    {navBtn('ref-school', 'Data Sekolah', BookCheck)}
                    {navBtn('ref-teachers', 'Data Guru', UserCheck)}
                    {navBtn('ref-students', 'Data Siswa', Users)}
                    {navBtn('ref-classes', 'Data Kelas / Rombel', FolderKanban)}
                    {navBtn('ref-cabor', 'Data Cabang Olahraga', Dumbbell)}
                    {navBtn('ref-cabor-comp', 'Komponen Keterampilan', CheckSquare)}
                    {navBtn('ref-fitness-comp', 'Komponen Kebugaran', Activity)}
                    {navBtn('ref-fitness-rubric', 'Data Rubrik Kebugaran', BarChart3)}
                    {navBtn('ref-assignments', 'Penugasan Pendamping', UserCheck)}
                    {navBtn('ref-logo-ttd', 'Data Logo dan TTD', ClipboardCheck)}
                    {navBtn('ref-report-date', 'Data Tanggal Rapor', BookCheck)}
                    {navBtn('ref-student-photos', 'Foto Siswa', UserCircle)}
                  </div>
                )}
              </div>
              {navBtn('semesters', 'Data Semester', FolderKanban)}
              {navBtn('monitoring', 'Status Penilaian', BarChart3)}
            </>
          )}

          {(isPendamping || isGuruOr || isAdmin) && (
            <>
              <div className="pt-3 pb-1 px-3 text-[11px] font-bold text-slate-400 tracking-wide">
                PENILAIAN CABOR
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => setSkillExpanded((v) => !v)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-[13px] rounded-md transition-colors cursor-pointer ${
                    activeNav === 'skill-input' || activeNav === 'skill-import'
                      ? 'bg-[#EFF6FF] text-[#0E76D8] font-semibold border border-[#BFDBFE]'
                      : 'text-slate-700 hover:bg-slate-100 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <CheckSquare className="w-4 h-4 shrink-0 text-slate-500" />
                    <span className="truncate">Input Nilai Keterampilan</span>
                  </span>
                  {skillExpanded ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
                </button>
                {skillExpanded && (
                  <div className="mt-1 space-y-0.5 border-l border-slate-200 ml-5 pl-1">
                    {navBtn('skill-input', 'Input Manual', CheckSquare)}
                    {navBtn('skill-import', 'Import Excel', FileSpreadsheet)}
                  </div>
                )}
              </div>
              {navBtn('skill-saved', 'Nilai Tersimpan', BookCheck)}
              {navBtn('skill-check', 'Cek Penilaian', ClipboardCheck)}
              {navBtn('homeroom-records', 'Kehadiran Latihan & Catatan', ClipboardCheck)}
              {(isGuruOr || isAdmin) && navBtn('pjok-input', 'Nilai Mapel Olahraga', Dumbbell)}
            </>
          )}

          {(isWali || isGuruOr || isAdmin) && (
            <>
              <div className="pt-3 pb-1 px-3 text-[11px] font-bold text-slate-400 tracking-wide">
                MENU WALI KELAS
              </div>
              {navBtn('fitness-input', 'Input Kebugaran', Activity)}
              {navBtn('homeroom-check', 'Cek Penilaian Kelas', CheckSquare)}
              {navBtn('homeroom-progress', 'Perkembangan Nilai', TrendingUp)}
              {navBtn('rapor-print', 'Cetak Rapor', Printer)}
            </>
          )}

          {isAdmin && (
            <>
              <div className="pt-3 pb-1 px-3 text-[11px] font-bold text-slate-400 tracking-wide">
                SISTEM
              </div>
              {navBtn('backup', 'Backup & Restore', DatabaseBackup)}
            </>
          )}

          <div className="pt-3 pb-1 px-3 text-[11px] font-bold text-slate-400 tracking-wide">
            KELUAR
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-[13px] font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 rounded-md transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Keluar</span>
          </button>
        </nav>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 md:px-6 flex items-center justify-between gap-4 shrink-0 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm md:text-base font-bold text-slate-800 truncate">
              e-Rapor Olahraga | Jenjang : SMP | {semester.label}
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <select
              aria-label="Pilih Semester Aktif Sesi"
              value={semester.id}
              onChange={(e) => onSwitchSemester(Number(e.target.value))}
              className="hidden sm:block text-xs border border-slate-200 rounded px-2.5 py-1.5 bg-slate-50 text-slate-700 font-medium outline-none focus:border-[#0E76D8]"
            >
              {semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#0B3A6B] text-white flex items-center justify-center text-xs font-bold shrink-0">
                {user.full_name.slice(0, 1).toUpperCase()}
              </div>
              <div className="hidden md:block leading-tight text-right">
                <div className="text-xs font-bold text-slate-800 whitespace-nowrap">{user.full_name}</div>
                <div className="text-[11px] text-slate-500 whitespace-nowrap">{roleLabel(user.roles)}</div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 md:p-6 overflow-x-hidden">
          {children}
        </main>

        {/* Footer */}
        <footer className="bg-white border-t border-slate-200 py-2.5 px-4 text-center text-xs text-slate-600 no-print">
          Aplikasi e-Rapor Kelas Olahraga | Versi 2025.2 | SMP Negeri 1 Tambak · Kabupaten Banyumas
        </footer>
      </div>

      {/* Mandatory Password Change Modal on First Login */}
      {user.must_change_password && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-lg shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="bg-[#0B3A6B] text-white px-5 py-3.5 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-300" />
              <h3 className="font-semibold text-sm">Wajib Ganti Password Pertama Kali</h3>
            </div>
            <form onSubmit={handleForcePasswordSubmit} className="p-5 space-y-4 text-sm">
              <p className="text-slate-600 text-xs leading-relaxed">
                Anda masuk menggunakan akun Administrator bawaan. Demi keamanan data sekolah, silakan buat password baru
                sebelum melanjutkan ke dashboard.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password Lama</label>
                <input
                  type="password"
                  value={oldPwd}
                  onChange={(e) => setOldPwd(e.target.value)}
                  placeholder="administrator"
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm outline-none focus:border-[#0E76D8]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password Baru (min. 6 karakter)</label>
                <input
                  type="password"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm outline-none focus:border-[#0E76D8]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Ulangi Password Baru</label>
                <input
                  type="password"
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm outline-none focus:border-[#0E76D8]"
                />
              </div>
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-3 py-2 text-xs text-slate-600 hover:text-slate-900"
                >
                  Keluar
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="px-4 py-2 bg-[#0B3A6B] text-white text-xs font-semibold rounded hover:bg-[#082D54] disabled:opacity-60"
                >
                  {savingPwd ? 'Menyimpan...' : 'Simpan Password Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
