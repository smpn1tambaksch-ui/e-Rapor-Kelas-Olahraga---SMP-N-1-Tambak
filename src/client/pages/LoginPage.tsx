import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  ShieldCheck,
  X,
} from 'lucide-react';
import { apiFetch, setAuthToken } from '../api.ts';
import type { AuthUser, SchoolInfo, Semester } from '../../shared/types.ts';

interface LoginPageProps {
  onLoginSuccess: (payload: {
    token: string;
    user: AuthUser;
    semester: Semester;
    school: SchoolInfo;
  }) => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess, onNotify }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [schoolName, setSchoolName] = useState('Sekolah Menengah Pertama Negeri 1 Tambak');
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [semesterId, setSemesterId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [activeModal, setActiveModal] = useState<'panduan' | 'reset' | null>(null);

  useEffect(() => {
    apiFetch<{ school?: { name: string }; semesters: Semester[] }>('/api/public/init')
      .then((res) => {
        if (res.school?.name) setSchoolName(res.school.name);
        setSemesters(res.semesters);
        const active = res.semesters.find((s) => s.is_active) || res.semesters[0];
        if (active) setSemesterId(String(active.id));
      })
      .catch(() => {
        // ignore initial fetch error
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      onNotify('error', 'Masukkan username dan password dengan benar.');
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<{
        token: string;
        user: AuthUser;
        semester: Semester;
        school: SchoolInfo;
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          username: username.trim(),
          password,
          semesterId: semesterId ? Number(semesterId) : undefined,
        }),
      });
      setAuthToken(data.token);
      onLoginSuccess(data);
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F1F5F9]">
      {/* Top Navbar */}
      <header className="bg-[#0B3A6B] text-white px-4 md:px-8 h-14 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center border border-white/25">
            <ShieldCheck className="w-5 h-5 text-sky-200" />
          </div>
          <span className="text-lg font-bold tracking-tight">e-Rapor Kelas Olahraga</span>
        </div>
        <nav className="flex items-center gap-5 text-sm font-medium">
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="flex items-center gap-1.5 text-white hover:text-sky-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Lock className="w-4 h-4 text-slate-300" />
            <span>Masuk</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('panduan')}
            className="flex items-center gap-1.5 text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-4 h-4" />
            <span>Panduan Aplikasi</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('reset')}
            className="flex items-center gap-1.5 text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0"
          >
            <KeyRound className="w-4 h-4" />
            <span>Reset Password</span>
          </button>
        </nav>
      </header>

      {/* Main Split Content */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        {/* Left Banner Panel */}
        <section className="lg:col-span-8 bg-gradient-to-br from-[#0A4A8F] via-[#1262B5] to-[#0B3A6B] text-white relative overflow-hidden flex flex-col justify-between p-6 md:p-10">
          <div className="relative z-10 flex flex-col gap-6 max-w-4xl">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-white/15 border-2 border-white/40 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 64 64" className="w-9 h-9" fill="none">
                  <circle cx="32" cy="32" r="28" stroke="#FCD34D" strokeWidth="2.5" />
                  <path d="M18 40L32 16L46 40H18Z" stroke="#FFFFFF" strokeWidth="2.5" strokeLinejoin="round" />
                  <circle cx="32" cy="34" r="5" fill="#FCD34D" />
                </svg>
              </div>
              <div>
                <p className="text-base md:text-lg font-semibold text-white">
                  SMP Negeri 1 Tambak • Kabupaten Banyumas
                </p>
                <p className="text-xs md:text-sm text-sky-100">
                  Pendamping e-Rapor SMP · Kelas Khusus Olahraga (KKO)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center py-4">
              <div className="md:col-span-7 space-y-4">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white/15 border border-white/25 shadow-inner">
                  <svg viewBox="0 0 48 48" className="w-10 h-10" fill="none">
                    <path
                      d="M8 12C14 10 20 12 24 15C28 12 34 10 40 12V34C34 32 28 34 24 37C20 34 14 32 8 34V12Z"
                      fill="#E0F2FE"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <circle cx="35" cy="14" r="6" fill="#FBBF24" />
                  </svg>
                </div>
                <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white">
                  e-Rapor Kelas Olahraga
                </h1>
                <div className="inline-block bg-white text-[#0B3A6B] px-5 py-2 rounded-full font-bold text-sm md:text-base shadow">
                  Aplikasi Laporan Hasil Belajar Kelas Khusus Olahraga
                </div>
                <div>
                  <span className="inline-block text-2xl md:text-3xl font-bold tracking-tight text-amber-300">
                    Versi 2025.2
                  </span>
                </div>
                <p className="text-sm text-sky-100/90 leading-relaxed max-w-xl">
                  Pengelolaan nilai keterampilan cabang olahraga, tes kebugaran jasmani berbasis rubrik putra/putri,
                  pemantauan progres guru pendamping dan wali kelas, serta pencetakan rapor A4 selaras dengan e-Rapor SMP umum.
                </p>
              </div>

              {/* Clean Athletic / Student Illustration */}
              <div className="md:col-span-5 flex justify-center">
                <div className="w-64 h-64 md:w-72 md:h-72 rounded-full bg-white/10 border-4 border-white/30 flex items-center justify-center p-4 shadow-2xl">
                  <svg viewBox="0 0 220 220" className="w-full h-full" fill="none">
                    <circle cx="110" cy="110" r="98" fill="#E0F2FE" fillOpacity="0.12" />
                    <circle cx="110" cy="64" r="22" fill="#FDE68A" />
                    <path d="M74 165C74 128 89 102 110 102C131 102 146 128 146 165" fill="#FFFFFF" />
                    <path d="M96 104L110 132L124 104" fill="#0B4A8B" />
                    <path d="M110 112L106 144L110 150L114 144L110 112Z" fill="#0284C7" />
                    <rect x="64" y="152" width="92" height="22" rx="4" fill="#F59E0B" />
                    <path d="M72 152L110 162L148 152" stroke="#FEF3C7" strokeWidth="2.5" />
                    <circle cx="48" cy="108" r="14" fill="#FBBF24" fillOpacity="0.9" />
                    <path d="M38 108H58M48 98V118" stroke="#0B3A6B" strokeWidth="1.5" />
                    <circle cx="172" cy="108" r="14" fill="#38BDF8" fillOpacity="0.9" />
                    <path d="M163 108L172 99L181 108L172 117Z" stroke="#FFFFFF" strokeWidth="1.5" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 pt-4 border-t border-white/20 flex flex-wrap items-center gap-6 text-xs text-sky-100">
            <span>SMP Negeri 1 Tambak · Jl. Watuagung, Kamulyan, Tambak, Banyumas 53196</span>
          </div>
        </section>

        {/* Right Login Form Panel */}
        <section className="lg:col-span-4 bg-white flex flex-col justify-center p-6 md:p-10 border-l border-slate-200">
          <div className="w-full max-w-md mx-auto">
            <div className="text-center mb-6">
              <h2 className="text-xl font-bold text-slate-800 flex items-center justify-center gap-2">
                <LogIn className="w-5 h-5 text-[#0B3A6B]" />
                <span>MASUK</span>
              </h2>
              <div className="flex items-center gap-3 mt-3">
                <div className="flex-1 h-px bg-slate-200" />
                <span className="text-xs text-slate-500">Silahkan Masuk Untuk Memulai Aplikasi</span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Username */}
              <div className="flex rounded-md border border-slate-300 overflow-hidden focus-within:border-[#0B3A6B] focus-within:ring-1 focus-within:ring-[#0B3A6B]">
                <label
                  htmlFor="login-username"
                  className="w-28 shrink-0 bg-slate-100 border-r border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 flex items-center"
                >
                  Username
                </label>
                <input
                  id="login-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Isi dengan pengguna"
                  autoComplete="username"
                  className="flex-1 px-3 py-2.5 text-sm text-slate-900 bg-white outline-none"
                />
              </div>

              {/* Password */}
              <div className="flex rounded-md border border-slate-300 overflow-hidden focus-within:border-[#0B3A6B] focus-within:ring-1 focus-within:ring-[#0B3A6B]">
                <label
                  htmlFor="login-password"
                  className="w-28 shrink-0 bg-slate-100 border-r border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 flex items-center"
                >
                  Password
                </label>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ketikkan Kata Sandi"
                  autoComplete="current-password"
                  className="flex-1 px-3 py-2.5 text-sm text-slate-900 bg-white outline-none min-w-0"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="px-3 bg-[#1E3A5F] text-white hover:bg-[#0B3A6B] transition-colors flex items-center justify-center shrink-0"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Sekolah */}
              <div className="flex rounded-md border border-slate-300 overflow-hidden focus-within:border-[#0B3A6B]">
                <label
                  htmlFor="login-school"
                  className="w-28 shrink-0 bg-slate-100 border-r border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 flex items-center"
                >
                  Sekolah :
                </label>
                <select
                  id="login-school"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="flex-1 px-3 py-2.5 text-sm text-slate-900 bg-white outline-none min-w-0"
                >
                  <option value={schoolName}>{schoolName}</option>
                </select>
              </div>

              {/* Semester */}
              <div className="flex rounded-md border border-slate-300 overflow-hidden focus-within:border-[#0B3A6B]">
                <label
                  htmlFor="login-semester"
                  className="w-28 shrink-0 bg-slate-100 border-r border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 flex items-center"
                >
                  Semester
                </label>
                <select
                  id="login-semester"
                  value={semesterId}
                  onChange={(e) => setSemesterId(e.target.value)}
                  className="flex-1 px-3 py-2.5 text-sm text-slate-900 bg-white outline-none min-w-0"
                >
                  <option value="">Pilih Semester</option>
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveModal('reset')}
                  className="text-xs font-medium text-[#0E76D8] hover:underline"
                >
                  Lupa Password ?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-[#0B3A6B] hover:bg-[#082D54] disabled:opacity-60 text-white font-semibold text-sm rounded-md shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>{loading ? 'Memproses...' : 'Masuk'}</span>
              </button>
            </form>

            <div className="flex items-center gap-3 mt-6">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="text-xs text-slate-400">Isi User &amp; Password dengan benar</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#0B3A6B] text-white text-xs text-center py-2.5 px-4">
        Aplikasi e-Rapor Kelas Olahraga | Versi 2025.2 | SMP Negeri 1 Tambak · Kabupaten Banyumas
      </footer>

      {/* Modal Panduan / Reset Password */}
      {activeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full border border-slate-200 overflow-hidden">
            <div className="bg-[#0B3A6B] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-semibold text-sm">
                {activeModal === 'panduan' ? 'Panduan Aplikasi e-Rapor Kelas Olahraga' : 'Reset Password Pengguna'}
              </h3>
              <button type="button" onClick={() => setActiveModal(null)} className="text-white/80 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 text-sm text-slate-700 space-y-3">
              {activeModal === 'panduan' ? (
                <>
                  <p>
                    <strong>e-Rapor Kelas Olahraga</strong> adalah aplikasi pendamping e-Rapor SMP umum khusus
                    untuk <strong>Kelas Khusus Olahraga (KKO) SMP Negeri 1 Tambak</strong>.
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
                    <li>
                      <strong>Administrator</strong>: mengelola pengguna, data siswa &amp; cabor, komponen penilaian,
                      rubrik kebugaran, membuka/menutup input nilai, serta memantau progres penilaian.
                    </li>
                    <li>
                      <strong>Guru Pendamping Cabor</strong>: menginput nilai keterampilan komponen cabor yang
                      ditugaskan (manual atau impor Excel tanpa formula), serta mengisi kehadiran latihan dan catatan
                      pendamping cabang olahraga.
                    </li>
                    <li>
                      <strong>Wali Kelas</strong>: menginput hasil tes kebugaran (Lari 600m, Lari 40m, Push Up, Sit Up,
                      Back Up), memantau kelengkapan penilaian kelas, dan mencetak rapor A4 siswa.
                    </li>
                    <li>
                      <strong>Guru Olahraga</strong>: memantau progres seluruh cabor/kelas dan melihat seluruh nilai.
                    </li>
                  </ul>
                  <div className="bg-sky-50 border border-sky-200 rounded p-3 text-xs text-sky-900 space-y-1">
                    <div className="font-semibold">Akun Awal Pengujian:</div>
                    <div>Admin: <code>administrator</code> / <code>administrator</code> (wajib ganti password saat login pertama)</div>
                    <div>Guru Olahraga: <code>guru.olahraga</code> / <code>guru123</code></div>
                    <div>Pendamping Voli: <code>pendamping.voli</code> / <code>guru123</code></div>
                    <div>Wali Kelas 7 / 8: <code>wali.kelas7</code> / <code>wali.kelas8</code> (password: <code>guru123</code>)</div>
                  </div>
                </>
              ) : (
                <>
                  <p>
                    Untuk menjaga keamanan data nilai siswa, pengaturan ulang kata sandi pengguna dilakukan langsung oleh{' '}
                    <strong>Administrator e-Rapor Kelas Olahraga</strong> SMP Negeri 1 Tambak.
                  </p>
                  <p className="text-slate-600">
                    Hubungi Administrator sekolah agar kata sandi akun Anda direset melalui menu{' '}
                    <strong>Data Pengguna</strong>, atau gunakan menu <strong>Profil → Ganti Password</strong> setelah
                    berhasil masuk.
                  </p>
                </>
              )}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 bg-[#0B3A6B] text-white text-xs font-semibold rounded hover:bg-[#082D54]"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
