import React, { useState } from 'react';
import { KeyRound, Save, UserCircle } from 'lucide-react';
import { apiFetch } from '../api.ts';
import type { AuthUser } from '../../shared/types.ts';

interface ProfilePageProps {
  user: AuthUser;
  onUserUpdated: () => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ user, onUserUpdated, onNotify }) => {
  const [fullName, setFullName] = useState(user.full_name);
  const [nip, setNip] = useState(user.nip || '');
  const [email, setEmail] = useState(user.email || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ full_name: fullName, nip, email, phone }),
      });
      onNotify('success', 'Profil berhasil diperbarui.');
      onUserUpdated();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      onNotify('error', 'Password baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotify('error', 'Konfirmasi password baru tidak sama.');
      return;
    }
    setSavingPwd(true);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onNotify('success', 'Password berhasil diganti.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B76E5] text-white px-4 py-2.5 font-bold text-sm flex items-center gap-2">
          <UserCircle className="w-4 h-4" />
          <span>PROFIL PENGGUNA</span>
        </div>
        <form onSubmit={handleSaveProfile} className="p-5 space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Username</label>
            <input
              type="text"
              value={user.username}
              disabled
              className="w-full px-3 py-2 border border-slate-200 rounded bg-slate-100 text-slate-600 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm outline-none focus:border-[#0B76E5]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">NIP</label>
            <input
              type="text"
              value={nip}
              onChange={(e) => setNip(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm outline-none focus:border-[#0B76E5]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm outline-none focus:border-[#0B76E5]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">No. HP / WhatsApp</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm outline-none focus:border-[#0B76E5]"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B76E5] hover:bg-[#0961BF] text-white text-xs font-semibold rounded cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingProfile ? 'Menyimpan...' : 'Simpan Profil'}</span>
          </button>
        </form>
      </section>

      <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B3A6B] text-white px-4 py-2.5 font-bold text-sm flex items-center gap-2">
          <KeyRound className="w-4 h-4" />
          <span>GANTI PASSWORD</span>
        </div>
        <form onSubmit={handleChangePassword} className="p-5 space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password Saat Ini</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm outline-none focus:border-[#0B76E5]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password Baru (min. 6 karakter)</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm outline-none focus:border-[#0B76E5]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Konfirmasi Password Baru</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm outline-none focus:border-[#0B76E5]"
            />
          </div>
          <button
            type="submit"
            disabled={savingPwd}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B3A6B] hover:bg-[#082D54] text-white text-xs font-semibold rounded cursor-pointer disabled:opacity-60"
          >
            <KeyRound className="w-4 h-4" />
            <span>{savingPwd ? 'Memproses...' : 'Perbarui Password'}</span>
          </button>
        </form>
      </section>
    </div>
  );
};
