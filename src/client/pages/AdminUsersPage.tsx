import React, { useCallback, useEffect, useState } from 'react';
import {
  FileSpreadsheet,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { apiDownload, apiFetch } from '../api.ts';
import type { UserRole } from '../../shared/types.ts';

interface UserRow {
  id: number;
  username: string;
  full_name: string;
  nip: string;
  email: string;
  phone: string;
  roles: UserRole[];
  is_active: number;
}

const ROLE_OPTIONS: Array<{ key: UserRole; label: string }> = [
  { key: 'admin', label: 'Administrator' },
  { key: 'guru_olahraga', label: 'Guru Olahraga' },
  { key: 'pendamping', label: 'Guru Pendamping Cabor' },
  { key: 'wali_kelas', label: 'Wali Kelas' },
];

export const AdminUsersPage: React.FC<{
  title?: string;
  onUsersChanged?: () => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
}> = ({ title = 'DATA PENGGUNA & GURU', onUsersChanged, onNotify }) => {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [nip, setNip] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [roles, setRoles] = useState<UserRole[]>(['pendamping']);
  const [isActive, setIsActive] = useState(true);
  const [importing, setImporting] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      const data = await apiFetch<UserRow[]>('/api/users');
      setUsers(data);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  }, [onNotify]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openCreate = () => {
    setEditing(null);
    setUsername('');
    setPassword('');
    setFullName('');
    setNip('');
    setEmail('');
    setPhone('');
    setRoles(['pendamping']);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (u: UserRow) => {
    setEditing(u);
    setUsername(u.username);
    setPassword('');
    setFullName(u.full_name);
    setNip(u.nip || '');
    setEmail(u.email || '');
    setPhone(u.phone || '');
    setRoles(u.roles.length > 0 ? u.roles : ['pendamping']);
    setIsActive(Boolean(u.is_active));
    setModalOpen(true);
  };

  const toggleRole = (r: UserRole) => {
    setRoles((prev) =>
      prev.includes(r) ? (prev.length > 1 ? prev.filter((x) => x !== r) : prev) : [...prev, r]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiFetch(`/api/users/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            full_name: fullName,
            nip,
            email,
            phone,
            roles,
            is_active: isActive,
            password: password || undefined,
          }),
        });
        onNotify('success', 'Data pengguna berhasil diperbarui.');
      } else {
        await apiFetch('/api/users', {
          method: 'POST',
          body: JSON.stringify({
            username,
            password,
            full_name: fullName,
            nip,
            email,
            phone,
            roles,
          }),
        });
        onNotify('success', 'Pengguna baru berhasil ditambahkan.');
      }
      setModalOpen(false);
      loadUsers();
      onUsersChanged?.();
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleDelete = async (u: UserRow) => {
    try {
      await apiFetch(`/api/users/${u.id}`, { method: 'DELETE' });
      onNotify('success', `Pengguna "${u.full_name}" dihapus.`);
      loadUsers();
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleExport = async () => {
    try {
      await apiDownload('/api/users/export', 'Data_Guru_KKO.xlsx');
      onNotify('success', 'Data guru berhasil diekspor ke Excel.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch<{ inserted: number; updated: number; errors: string[] }>('/api/users/import', {
        method: 'POST',
        body: fd,
      });
      onNotify(
        'success',
        `Impor selesai: ${res.inserted} ditambahkan, ${res.updated} diperbarui${
          res.errors.length > 0 ? ` (${res.errors.length} baris dilewati)` : ''
        }.`
      );
      loadUsers();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const filtered = users.filter((u) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      u.full_name.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      (u.nip || '').includes(q)
    );
  });

  return (
    <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-[#0B76E5] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold text-sm">
          <Users className="w-4 h-4" />
          <span>{title}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ekspor Excel</span>
          </button>
          <label className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>{importing ? 'Mengimpor...' : 'Impor Excel'}</span>
            <input type="file" accept=".xlsx" onChange={handleImport} className="hidden" />
          </label>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 bg-[#0B3A6B] hover:bg-[#082D54] text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Pengguna</span>
          </button>
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500">
            Satu pengguna dapat merangkap lebih dari satu peran (misal Guru Olahraga sekaligus Wali Kelas).
          </p>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, username, NIP..."
            className="px-3 py-1.5 border border-slate-300 rounded text-xs w-full sm:w-64 outline-none focus:border-[#0B76E5]"
          />
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#0B76E5] text-white text-xs">
                <th className="py-2 px-3 w-10 text-center border-r border-sky-400/40">No</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Username</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Nama Lengkap</th>
                <th className="py-2 px-3 border-r border-sky-400/40">NIP</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Peran</th>
                <th className="py-2 px-3 border-r border-sky-400/40 text-center">Status</th>
                <th className="py-2 px-3 text-center w-28">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[13px]">
              {filtered.map((u, idx) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3 text-center tabular-nums text-xs border-r border-slate-200">{idx + 1}</td>
                  <td className="py-2 px-3 font-mono text-xs border-r border-slate-200">{u.username}</td>
                  <td className="py-2 px-3 font-medium text-slate-800 border-r border-slate-200">{u.full_name}</td>
                  <td className="py-2 px-3 tabular-nums text-xs text-slate-600 border-r border-slate-200">
                    {u.nip || '-'}
                  </td>
                  <td className="py-2 px-3 text-xs text-slate-700 border-r border-slate-200">
                    {u.roles
                      .map((r) => ROLE_OPTIONS.find((o) => o.key === r)?.label || r)
                      .join(' · ')}
                  </td>
                  <td className="py-2 px-3 text-center text-xs border-r border-slate-200">
                    <span className={u.is_active ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                      {u.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-center">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        className="p-1.5 text-sky-700 hover:bg-sky-50 rounded cursor-pointer"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {u.username !== 'administrator' && (
                        <button
                          type="button"
                          onClick={() => handleDelete(u)}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                          title="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full border border-slate-200 overflow-hidden">
            <div className="bg-[#0B3A6B] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="font-semibold text-sm">{editing ? 'Edit Pengguna' : 'Tambah Pengguna Baru'}</h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Username</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={Boolean(editing)}
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {editing ? 'Reset Password (opsional)' : 'Password'}
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required={!editing}
                    placeholder={editing ? 'Kosongkan jika tidak diubah' : 'Min. 6 karakter'}
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap &amp; Gelar</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIP</label>
                  <input
                    type="text"
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">No. HP</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Peran Pengguna</label>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {ROLE_OPTIONS.map((opt) => (
                    <label key={opt.key} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={roles.includes(opt.key)}
                        onChange={() => toggleRole(opt.key)}
                        className="rounded border-slate-300"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              {editing && (
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-1">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />
                  <span>Akun Aktif</span>
                </label>
              )}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0B76E5] hover:bg-[#0961BF] text-white text-xs font-semibold rounded cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
