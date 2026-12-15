import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BookCheck,
  Building2,
  CheckSquare,
  Dumbbell,
  FileSpreadsheet,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { apiDownload, apiFetch } from '../api.ts';
import type {
  Cabor,
  CaborComponent,
  ClassRoom,
  FitnessComponent,
  PendampingAssignment,
  SchoolInfo,
  Semester,
  Student,
} from '../../shared/types.ts';
import type { NavKey } from '../components/AppShell.tsx';
import { AdminUsersPage } from './AdminUsersPage.tsx';
import { AdminRubricPage } from './AdminRubricPage.tsx';

interface AdminReferencePageProps {
  nav: NavKey;
  school: SchoolInfo;
  semester: Semester;
  onSchoolUpdated: (s: SchoolInfo) => void;
  onSemesterUpdated: (s: Semester) => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca gambar.'));
    reader.readAsDataURL(file);
  });
}

export const AdminReferencePage: React.FC<AdminReferencePageProps> = ({
  nav,
  school,
  semester,
  onSchoolUpdated,
  onSemesterUpdated,
  onNotify,
}) => {
  if (nav === 'ref-teachers') {
    return <AdminUsersPage title="DATA GURU & PENGGUNA" onNotify={onNotify} />;
  }
  if (nav === 'ref-fitness-rubric') {
    return <AdminRubricPage onNotify={onNotify} />;
  }
  if (nav === 'ref-school') {
    return <SchoolForm school={school} onSaved={onSchoolUpdated} onNotify={onNotify} />;
  }
  if (nav === 'ref-logo-ttd') {
    return <LogoTtdForm school={school} onSaved={onSchoolUpdated} onNotify={onNotify} />;
  }
  if (nav === 'ref-report-date') {
    return <ReportDateForm semester={semester} onSaved={onSemesterUpdated} onNotify={onNotify} />;
  }
  if (nav === 'ref-classes') {
    return <ClassesCrud onNotify={onNotify} />;
  }
  if (nav === 'ref-cabor') {
    return <CaborCrud onNotify={onNotify} />;
  }
  if (nav === 'ref-cabor-comp') {
    return <CaborComponentsCrud onNotify={onNotify} />;
  }
  if (nav === 'ref-fitness-comp') {
    return <FitnessComponentsCrud onNotify={onNotify} />;
  }
  if (nav === 'ref-assignments') {
    return <AssignmentsCrud onNotify={onNotify} />;
  }
  if (nav === 'ref-student-photos') {
    return <StudentPhotosView onNotify={onNotify} />;
  }
  return <StudentsCrud school={school} onSchoolUpdated={onSchoolUpdated} onNotify={onNotify} />;
};

const SchoolForm: React.FC<{
  school: SchoolInfo;
  onSaved: (s: SchoolInfo) => void;
  onNotify: (t: 'success' | 'error', m: string) => void;
}> = ({ school, onSaved, onNotify }) => {
  const [form, setForm] = useState(school);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(school);
  }, [school]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await apiFetch<SchoolInfo>('/api/school', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      onSaved(updated);
      onNotify('success', 'Data sekolah berhasil disimpan.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-[#0B76E5] text-white px-4 py-2.5 font-bold text-sm flex items-center gap-2">
        <BookCheck className="w-4 h-4" />
        <span>DATA SEKOLAH &amp; PENGATURAN DESKRIPSI CAPAIAN</span>
      </div>
      <form onSubmit={handleSubmit} className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Sekolah</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
            className="w-full px-3 py-2 border border-slate-300 rounded"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">NPSN</label>
          <input
            type="text"
            value={form.npsn}
            onChange={(e) => setForm({ ...form, npsn: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded tabular-nums"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Lengkap</label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Kepala Sekolah</label>
          <input
            type="text"
            value={form.headmaster_name}
            onChange={(e) => setForm({ ...form, headmaster_name: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">NIP Kepala Sekolah</label>
          <input
            type="text"
            value={form.headmaster_nip}
            onChange={(e) => setForm({ ...form, headmaster_nip: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Ambang Nilai Tinggi Deskripsi (&ge;)
          </label>
          <input
            type="number"
            value={form.high_threshold}
            onChange={(e) => setForm({ ...form, high_threshold: Number(e.target.value) })}
            className="w-full px-3 py-2 border border-slate-300 rounded tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Ambang Nilai Perlu Peningkatan (&lt;)
          </label>
          <input
            type="number"
            value={form.low_threshold}
            onChange={(e) => setForm({ ...form, low_threshold: Number(e.target.value) })}
            className="w-full px-3 py-2 border border-slate-300 rounded tabular-nums"
          />
        </div>
        <div className="md:col-span-2 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B76E5] hover:bg-[#0961BF] text-white text-xs font-semibold rounded cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Data Sekolah'}</span>
          </button>
        </div>
      </form>
    </section>
  );
};

const LogoTtdForm: React.FC<{
  school: SchoolInfo;
  onSaved: (s: SchoolInfo) => void;
  onNotify: (t: 'success' | 'error', m: string) => void;
}> = ({ school, onSaved, onNotify }) => {
  const [logo, setLogo] = useState<string | null>(school.logo_data);
  const [ttd, setTtd] = useState<string | null>(school.headmaster_sign_data);
  const [stamp, setStamp] = useState<string | null>(school.stamp_data);

  const handleSave = async () => {
    try {
      const updated = await apiFetch<SchoolInfo>('/api/school', {
        method: 'PUT',
        body: JSON.stringify({
          logo_data: logo,
          headmaster_sign_data: ttd,
          stamp_data: stamp,
        }),
      });
      onSaved(updated);
      onNotify('success', 'Logo sekolah dan tanda tangan berhasil disimpan.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  return (
    <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-[#0B76E5] text-white px-4 py-2.5 font-bold text-sm">DATA LOGO SEKOLAH DAN TANDA TANGAN</div>
      <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-5 text-sm">
        {[
          { label: 'Logo Sekolah / Pemda', val: logo, setter: setLogo },
          { label: 'Tanda Tangan Kepala Sekolah (PNG Transparan)', val: ttd, setter: setTtd },
          { label: 'Stempel Sekolah (Opsional)', val: stamp, setter: setStamp },
        ].map((item) => (
          <div key={item.label} className="border border-slate-200 rounded-lg p-4 space-y-3 bg-slate-50">
            <div className="text-xs font-bold text-slate-700">{item.label}</div>
            <div className="h-32 bg-white border border-dashed border-slate-300 rounded flex items-center justify-center p-2">
              {item.val ? (
                <img src={item.val} alt={item.label} className="max-h-full max-w-full object-contain" />
              ) : (
                <span className="text-xs text-slate-400">Belum diunggah</span>
              )}
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="px-3 py-1.5 bg-[#0B3A6B] text-white text-xs font-semibold rounded cursor-pointer">
                Pilih Gambar
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) item.setter(await readImageAsDataUrl(f));
                  }}
                />
              </label>
              {item.val && (
                <button
                  type="button"
                  onClick={() => item.setter('')}
                  className="text-xs text-red-600 hover:underline"
                >
                  Hapus
                </button>
              )}
            </div>
          </div>
        ))}
        <div className="md:col-span-3">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B76E5] hover:bg-[#0961BF] text-white text-xs font-semibold rounded cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Logo &amp; TTD</span>
          </button>
        </div>
      </div>
    </section>
  );
};

const ReportDateForm: React.FC<{
  semester: Semester;
  onSaved: (s: Semester) => void;
  onNotify: (t: 'success' | 'error', m: string) => void;
}> = ({ semester, onSaved, onNotify }) => {
  const [place, setPlace] = useState(semester.report_place || 'Tambak');
  const [dateStr, setDateStr] = useState(semester.report_date || '');

  useEffect(() => {
    setPlace(semester.report_place || 'Tambak');
    setDateStr(semester.report_date || '');
  }, [semester]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await apiFetch<Semester>(`/api/semesters/${semester.id}`, {
        method: 'PUT',
        body: JSON.stringify({ report_place: place, report_date: dateStr }),
      });
      onSaved(updated);
      onNotify('success', 'Tanggal dan tempat cetak rapor berhasil diperbarui.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  return (
    <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden max-w-xl">
      <div className="bg-[#0B76E5] text-white px-4 py-2.5 font-bold text-sm">
        DATA TANGGAL RAPOR ({semester.label})
      </div>
      <form onSubmit={handleSave} className="p-5 space-y-4 text-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Tempat Cetak (Kota/Kecamatan)</label>
          <input
            type="text"
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            required
            className="w-full px-3 py-2 border border-slate-300 rounded"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Rapor</label>
          <input
            type="text"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            placeholder="18 Desember 2026"
            required
            className="w-full px-3 py-2 border border-slate-300 rounded"
          />
        </div>
        <div className="text-xs text-slate-500">
          Preview pada rapor: <strong>{place}, {dateStr}</strong>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B76E5] hover:bg-[#0961BF] text-white text-xs font-semibold rounded cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>Simpan Tanggal Rapor</span>
        </button>
      </form>
    </section>
  );
};

const ClassesCrud: React.FC<{ onNotify: (t: 'success' | 'error', m: string) => void }> = ({ onNotify }) => {
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [teachers, setTeachers] = useState<Array<{ id: number; full_name: string }>>([]);
  const [name, setName] = useState('');
  const [level, setLevel] = useState('7');
  const [fase, setFase] = useState('D');
  const [waliId, setWaliId] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [cls, usrs] = await Promise.all([
        apiFetch<ClassRoom[]>('/api/classes'),
        apiFetch<Array<{ id: number; full_name: string }>>('/api/users'),
      ]);
      setClasses(cls);
      setTeachers(usrs);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiFetch(`/api/classes/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({ name, level, fase, wali_user_id: waliId ? Number(waliId) : null }),
        });
        onNotify('success', 'Data kelas diperbarui.');
      } else {
        await apiFetch('/api/classes', {
          method: 'POST',
          body: JSON.stringify({ name, level, fase, wali_user_id: waliId ? Number(waliId) : null }),
        });
        onNotify('success', 'Kelas baru ditambahkan.');
      }
      setEditingId(null);
      setName('');
      setWaliId('');
      load();
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <section className="lg:col-span-8 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B76E5] text-white px-4 py-2.5 font-bold text-sm flex items-center gap-2">
          <Building2 className="w-4 h-4" />
          <span>DATA KELAS / ROMBEL OLAHRAGA</span>
        </div>
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm border border-slate-200">
            <thead>
              <tr className="bg-[#0B76E5] text-white text-xs">
                <th className="py-2 px-3 border-r border-sky-400/40">Nama Kelas</th>
                <th className="py-2 px-3 border-r border-sky-400/40 text-center">Tingkat</th>
                <th className="py-2 px-3 border-r border-sky-400/40 text-center">Fase</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Wali Kelas</th>
                <th className="py-2 px-3 border-r border-sky-400/40 text-center">Siswa</th>
                <th className="py-2 px-3 text-center w-24">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[13px]">
              {classes.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3 font-semibold border-r border-slate-200">{c.name}</td>
                  <td className="py-2 px-3 text-center tabular-nums border-r border-slate-200">{c.level}</td>
                  <td className="py-2 px-3 text-center border-r border-slate-200">{c.fase}</td>
                  <td className="py-2 px-3 border-r border-slate-200">{c.wali_name || '-'}</td>
                  <td className="py-2 px-3 text-center tabular-nums border-r border-slate-200">{c.student_count ?? 0}</td>
                  <td className="py-2 px-3 text-center">
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(c.id);
                          setName(c.name);
                          setLevel(c.level);
                          setFase(c.fase);
                          setWaliId(c.wali_user_id ? String(c.wali_user_id) : '');
                        }}
                        className="p-1.5 text-sky-700 hover:bg-sky-50 rounded cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiFetch(`/api/classes/${c.id}`, { method: 'DELETE' });
                            load();
                          } catch (err) {
                            onNotify('error', (err as Error).message);
                          }
                        }}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="lg:col-span-4 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden h-fit">
        <div className="bg-[#0B3A6B] text-white px-4 py-2.5 font-bold text-sm">
          {editingId ? 'EDIT KELAS' : 'TAMBAH KELAS BARU'}
        </div>
        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Kelas / Rombel</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Kelas 9 KKO"
              required
              className="w-full px-3 py-2 border border-slate-300 rounded"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tingkat</label>
              <input
                type="text"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fase</label>
              <input
                type="text"
                value={fase}
                onChange={(e) => setFase(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Wali Kelas (Semester Ini)</label>
            <select
              value={waliId}
              onChange={(e) => setWaliId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
            >
              <option value="">-- Pilih Wali Kelas --</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 bg-[#0B76E5] hover:bg-[#0961BF] text-white text-xs font-semibold rounded cursor-pointer"
            >
              {editingId ? 'Simpan Perubahan' : 'Tambah Kelas'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setName('');
                  setWaliId('');
                }}
                className="px-3 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded"
              >
                Batal
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
};

const CaborCrud: React.FC<{ onNotify: (t: 'success' | 'error', m: string) => void }> = ({ onNotify }) => {
  const [cabors, setCabors] = useState<Cabor[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState(1);
  const [editingId, setEditingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<Cabor[]>('/api/cabor');
      setCabors(data);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiFetch(`/api/cabor/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({ name, description, sort_order: sortOrder }),
        });
        onNotify('success', 'Cabang olahraga diperbarui.');
      } else {
        await apiFetch('/api/cabor', {
          method: 'POST',
          body: JSON.stringify({ name, description, sort_order: sortOrder }),
        });
        onNotify('success', 'Cabang olahraga baru ditambahkan.');
      }
      setEditingId(null);
      setName('');
      setDescription('');
      load();
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <section className="lg:col-span-8 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B76E5] text-white px-4 py-2.5 font-bold text-sm flex items-center gap-2">
          <Dumbbell className="w-4 h-4" />
          <span>DATA CABANG OLAHRAGA</span>
        </div>
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm border border-slate-200">
            <thead>
              <tr className="bg-[#0B76E5] text-white text-xs">
                <th className="py-2 px-3 w-12 text-center border-r border-sky-400/40">Urut</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Nama Cabor</th>
                <th className="py-2 px-3 border-r border-sky-400/40 text-center">Komponen</th>
                <th className="py-2 px-3 border-r border-sky-400/40 text-center">Siswa</th>
                <th className="py-2 px-3 text-center w-24">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[13px]">
              {cabors.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3 text-center tabular-nums border-r border-slate-200">{c.sort_order}</td>
                  <td className="py-2 px-3 border-r border-slate-200">
                    <div className="font-semibold text-slate-800">{c.name}</div>
                    <div className="text-xs text-slate-500">{c.description}</div>
                  </td>
                  <td className="py-2 px-3 text-center tabular-nums border-r border-slate-200">{c.component_count ?? 0}</td>
                  <td className="py-2 px-3 text-center tabular-nums border-r border-slate-200">{c.student_count ?? 0}</td>
                  <td className="py-2 px-3 text-center">
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(c.id);
                          setName(c.name);
                          setDescription(c.description);
                          setSortOrder(c.sort_order);
                        }}
                        className="p-1.5 text-sky-700 hover:bg-sky-50 rounded cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiFetch(`/api/cabor/${c.id}`, { method: 'DELETE' });
                            load();
                          } catch (err) {
                            onNotify('error', (err as Error).message);
                          }
                        }}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="lg:col-span-4 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden h-fit">
        <div className="bg-[#0B3A6B] text-white px-4 py-2.5 font-bold text-sm">
          {editingId ? 'EDIT CABOR' : 'TAMBAH CABOR BARU'}
        </div>
        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Cabang Olahraga</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Atletik"
              required
              className="w-full px-3 py-2 border border-slate-300 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Deskripsi Singkat</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-slate-300 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Urutan Tampil</label>
            <input
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded tabular-nums"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 bg-[#0B76E5] hover:bg-[#0961BF] text-white text-xs font-semibold rounded cursor-pointer"
            >
              {editingId ? 'Simpan' : 'Tambah Cabor'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setName('');
                  setDescription('');
                }}
                className="px-3 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded"
              >
                Batal
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
};

const CaborComponentsCrud: React.FC<{ onNotify: (t: 'success' | 'error', m: string) => void }> = ({ onNotify }) => {
  const [cabors, setCabors] = useState<Cabor[]>([]);
  const [selectedCaborId, setSelectedCaborId] = useState<number>(0);
  const [components, setComponents] = useState<CaborComponent[]>([]);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [weight, setWeight] = useState(1);
  const [sortOrder, setSortOrder] = useState(1);

  useEffect(() => {
    apiFetch<Cabor[]>('/api/cabor')
      .then((list) => {
        setCabors(list);
        if (list.length > 0) setSelectedCaborId(list[0].id);
      })
      .catch((err) => onNotify('error', (err as Error).message));
  }, [onNotify]);

  const loadComps = useCallback(async () => {
    if (!selectedCaborId) return;
    try {
      const rows = await apiFetch<CaborComponent[]>(`/api/cabor/${selectedCaborId}/components`);
      setComponents(rows);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  }, [onNotify, selectedCaborId]);

  useEffect(() => {
    loadComps();
  }, [loadComps]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiFetch(`/api/components/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({ code, name, description, weight, sort_order: sortOrder }),
        });
        onNotify('success', 'Komponen penilaian diperbarui.');
      } else {
        await apiFetch(`/api/cabor/${selectedCaborId}/components`, {
          method: 'POST',
          body: JSON.stringify({ code, name, description, weight, sort_order: sortOrder }),
        });
        onNotify('success', 'Komponen penilaian ditambahkan.');
      }
      setEditingId(null);
      setCode('');
      setName('');
      setDescription('');
      setWeight(1);
      loadComps();
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <section className="lg:col-span-8 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B76E5] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-sm flex items-center gap-2">
            <CheckSquare className="w-4 h-4" />
            <span>KOMPONEN PENILAIAN KETERAMPILAN PER CABOR</span>
          </span>
          <select
            value={selectedCaborId}
            onChange={(e) => {
              setSelectedCaborId(Number(e.target.value));
              setEditingId(null);
            }}
            className="px-3 py-1 bg-white text-slate-800 rounded text-xs font-semibold"
          >
            {cabors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm border border-slate-200">
            <thead>
              <tr className="bg-[#0B76E5] text-white text-xs">
                <th className="py-2 px-3 w-12 text-center border-r border-sky-400/40">Urut</th>
                <th className="py-2 px-3 w-20 border-r border-sky-400/40">Kode</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Nama Komponen &amp; Capaian</th>
                <th className="py-2 px-3 w-16 text-center border-r border-sky-400/40">Bobot</th>
                <th className="py-2 px-3 w-24 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[13px]">
              {components.map((comp) => (
                <tr key={comp.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3 text-center tabular-nums border-r border-slate-200">{comp.sort_order}</td>
                  <td className="py-2 px-3 font-mono text-xs border-r border-slate-200">{comp.code || '-'}</td>
                  <td className="py-2 px-3 border-r border-slate-200">
                    <div className="font-semibold text-slate-800">{comp.name}</div>
                    <div className="text-xs text-slate-500">{comp.description || '-'}</div>
                  </td>
                  <td className="py-2 px-3 text-center tabular-nums border-r border-slate-200">{comp.weight}</td>
                  <td className="py-2 px-3 text-center">
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(comp.id);
                          setCode(comp.code);
                          setName(comp.name);
                          setDescription(comp.description);
                          setWeight(comp.weight);
                          setSortOrder(comp.sort_order);
                        }}
                        className="p-1.5 text-sky-700 hover:bg-sky-50 rounded cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/components/${comp.id}`, { method: 'DELETE' });
                          loadComps();
                        }}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="lg:col-span-4 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden h-fit">
        <div className="bg-[#0B3A6B] text-white px-4 py-2.5 font-bold text-sm">
          {editingId ? 'EDIT KOMPONEN' : 'TAMBAH KOMPONEN'}
        </div>
        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kode</label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="KR-16"
                className="w-full px-3 py-2 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Urutan</label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Komponen Penilaian</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-300 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Deskripsi Capaian</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 border border-slate-300 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Bobot (default 1)</label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={weight}
              onChange={(e) => setWeight(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded tabular-nums"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 bg-[#0B76E5] hover:bg-[#0961BF] text-white text-xs font-semibold rounded cursor-pointer"
            >
              {editingId ? 'Simpan Perubahan' : 'Tambah Komponen'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setCode('');
                  setName('');
                  setDescription('');
                }}
                className="px-3 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded"
              >
                Batal
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
};

const FitnessComponentsCrud: React.FC<{ onNotify: (t: 'success' | 'error', m: string) => void }> = ({ onNotify }) => {
  const [list, setList] = useState<FitnessComponent[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('kali');
  const [inputType, setInputType] = useState<'mmss' | 'decimal' | 'integer'>('integer');
  const [minVal, setMinVal] = useState(0);
  const [maxVal, setMaxVal] = useState(200);
  const [sortOrder, setSortOrder] = useState(1);

  const load = useCallback(async () => {
    try {
      const cfg = await apiFetch<{ components: FitnessComponent[] }>('/api/fitness/config');
      setList(cfg.components);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiFetch(`/api/fitness/components/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({
            name,
            unit,
            input_type: inputType,
            min_value: minVal,
            max_value: maxVal,
            sort_order: sortOrder,
          }),
        });
        onNotify('success', 'Komponen kebugaran diperbarui.');
      } else {
        await apiFetch('/api/fitness/components', {
          method: 'POST',
          body: JSON.stringify({
            name,
            unit,
            input_type: inputType,
            min_value: minVal,
            max_value: maxVal,
            sort_order: sortOrder,
          }),
        });
        onNotify('success', 'Komponen kebugaran baru ditambahkan.');
      }
      setEditingId(null);
      setName('');
      load();
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <section className="lg:col-span-8 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B76E5] text-white px-4 py-2.5 font-bold text-sm flex items-center gap-2">
          <Activity className="w-4 h-4" />
          <span>DATA KOMPONEN TES KEBUGARAN JASMANI</span>
        </div>
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm border border-slate-200">
            <thead>
              <tr className="bg-[#0B76E5] text-white text-xs">
                <th className="py-2 px-3 w-12 text-center border-r border-sky-400/40">Urut</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Nama Komponen</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Satuan</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Format Input</th>
                <th className="py-2 px-3 border-r border-sky-400/40 text-center">Min-Maks</th>
                <th className="py-2 px-3 w-24 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[13px]">
              {list.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3 text-center tabular-nums border-r border-slate-200">{c.sort_order}</td>
                  <td className="py-2 px-3 font-semibold border-r border-slate-200">{c.name}</td>
                  <td className="py-2 px-3 border-r border-slate-200">{c.unit}</td>
                  <td className="py-2 px-3 font-mono text-xs border-r border-slate-200">{c.input_type}</td>
                  <td className="py-2 px-3 text-center tabular-nums border-r border-slate-200">
                    {c.min_value} – {c.max_value}
                  </td>
                  <td className="py-2 px-3 text-center">
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(c.id);
                          setName(c.name);
                          setUnit(c.unit);
                          setInputType(c.input_type);
                          setMinVal(c.min_value);
                          setMaxVal(c.max_value);
                          setSortOrder(c.sort_order);
                        }}
                        className="p-1.5 text-sky-700 hover:bg-sky-50 rounded cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/fitness/components/${c.id}`, { method: 'DELETE' });
                          load();
                        }}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="lg:col-span-4 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden h-fit">
        <div className="bg-[#0B3A6B] text-white px-4 py-2.5 font-bold text-sm">
          {editingId ? 'EDIT KOMPONEN KEBUGARAN' : 'TAMBAH KOMPONEN KEBUGARAN'}
        </div>
        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Tes</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Loncat Tegak"
              required
              className="w-full px-3 py-2 border border-slate-300 rounded"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Satuan</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="cm / detik / kali"
                required
                className="w-full px-3 py-2 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Format Input</label>
              <select
                value={inputType}
                onChange={(e) => setInputType(e.target.value as 'mmss' | 'decimal' | 'integer')}
                className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
              >
                <option value="integer">Bilangan Bulat</option>
                <option value="decimal">Desimal (detik)</option>
                <option value="mmss">Menit:Detik (mm:ss)</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Min</label>
              <input
                type="number"
                value={minVal}
                onChange={(e) => setMinVal(Number(e.target.value))}
                className="w-full px-2 py-2 border border-slate-300 rounded tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Maks</label>
              <input
                type="number"
                value={maxVal}
                onChange={(e) => setMaxVal(Number(e.target.value))}
                className="w-full px-2 py-2 border border-slate-300 rounded tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Urutan</label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full px-2 py-2 border border-slate-300 rounded tabular-nums"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-[#0B76E5] hover:bg-[#0961BF] text-white text-xs font-semibold rounded cursor-pointer"
          >
            {editingId ? 'Simpan Perubahan' : 'Tambah Komponen'}
          </button>
        </form>
      </section>
    </div>
  );
};

const AssignmentsCrud: React.FC<{ onNotify: (t: 'success' | 'error', m: string) => void }> = ({ onNotify }) => {
  const [assignments, setAssignments] = useState<PendampingAssignment[]>([]);
  const [users, setUsers] = useState<Array<{ id: number; full_name: string; roles: string[] }>>([]);
  const [cabors, setCabors] = useState<Cabor[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);

  const [userId, setUserId] = useState('');
  const [caborId, setCaborId] = useState('');
  const [classId, setClassId] = useState('');

  const load = useCallback(async () => {
    try {
      const [a, u, cb, cl] = await Promise.all([
        apiFetch<PendampingAssignment[]>('/api/assignments'),
        apiFetch<Array<{ id: number; full_name: string; roles: string[] }>>('/api/users'),
        apiFetch<Cabor[]>('/api/cabor'),
        apiFetch<ClassRoom[]>('/api/classes'),
      ]);
      setAssignments(a);
      setUsers(u);
      setCabors(cb);
      setClasses(cl);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/assignments', {
        method: 'POST',
        body: JSON.stringify({
          user_id: Number(userId),
          cabor_id: Number(caborId),
          class_id: classId ? Number(classId) : null,
        }),
      });
      onNotify('success', 'Penugasan guru pendamping ditambahkan.');
      setUserId('');
      setCaborId('');
      setClassId('');
      load();
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <section className="lg:col-span-8 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B76E5] text-white px-4 py-2.5 font-bold text-sm flex items-center gap-2">
          <UserCheck className="w-4 h-4" />
          <span>PENUGASAN GURU PENDAMPING CABOR</span>
        </div>
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm border border-slate-200">
            <thead>
              <tr className="bg-[#0B76E5] text-white text-xs">
                <th className="py-2 px-3 border-r border-sky-400/40">Nama Guru</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Cabang Olahraga</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Cakupan Kelas</th>
                <th className="py-2 px-3 w-20 text-center">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[13px]">
              {assignments.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3 font-medium border-r border-slate-200">{a.user_name}</td>
                  <td className="py-2 px-3 font-semibold text-[#0B3A6B] border-r border-slate-200">{a.cabor_name}</td>
                  <td className="py-2 px-3 border-r border-slate-200">{a.class_name || 'Semua Kelas'}</td>
                  <td className="py-2 px-3 text-center">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiFetch(`/api/assignments/${a.id}`, { method: 'DELETE' });
                          onNotify('success', 'Penugasan guru pendamping dihapus.');
                          load();
                        } catch (err) {
                          onNotify('error', (err as Error).message);
                        }
                      }}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="lg:col-span-4 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden h-fit">
        <div className="bg-[#0B3A6B] text-white px-4 py-2.5 font-bold text-sm">TAMBAH PENUGASAN</div>
        <form onSubmit={handleAdd} className="p-4 space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Guru Pendamping</label>
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
            >
              <option value="">-- Pilih Guru --</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Cabang Olahraga</label>
            <select
              value={caborId}
              onChange={(e) => setCaborId(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
            >
              <option value="">-- Pilih Cabor --</option>
              {cabors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas (Opsional)</label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
            >
              <option value="">Semua Kelas di Cabor Ini</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-[#0B76E5] hover:bg-[#0961BF] text-white text-xs font-semibold rounded cursor-pointer"
          >
            Simpan Penugasan
          </button>
        </form>
      </section>
    </div>
  );
};

const StudentsCrud: React.FC<{
  school: SchoolInfo;
  onSchoolUpdated: (s: SchoolInfo) => void;
  onNotify: (t: 'success' | 'error', m: string) => void;
}> = ({ school, onSchoolUpdated, onNotify }) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [cabors, setCabors] = useState<Cabor[]>([]);
  const [filterClass, setFilterClass] = useState('');
  const [filterCabor, setFilterCabor] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState({
    nis: '',
    nisn: '',
    name: '',
    gender: 'L' as 'L' | 'P',
    class_id: 0,
    cabor_id: 0,
    address: '',
    parent_name: '',
  });

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (filterClass) qs.set('classId', filterClass);
      if (filterCabor) qs.set('caborId', filterCabor);
      if (search.trim()) qs.set('q', search.trim());
      const [sts, cls, cbs] = await Promise.all([
        apiFetch<Student[]>(`/api/students?${qs.toString()}`),
        apiFetch<ClassRoom[]>('/api/classes'),
        apiFetch<Cabor[]>('/api/cabor'),
      ]);
      setStudents(sts);
      setClasses(cls);
      setCabors(cbs);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  }, [filterCabor, filterClass, onNotify, search]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      nis: '',
      nisn: '',
      name: '',
      gender: 'L',
      class_id: classes[0]?.id || 0,
      cabor_id: cabors[0]?.id || 0,
      address: '',
      parent_name: '',
    });
    setModalOpen(true);
  };

  const openEdit = (st: Student) => {
    setEditing(st);
    setForm({
      nis: st.nis || '',
      nisn: st.nisn || '',
      name: st.name,
      gender: st.gender,
      class_id: st.class_id,
      cabor_id: st.cabor_id || 0,
      address: st.address || '',
      parent_name: st.parent_name || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiFetch(`/api/students/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        onNotify('success', 'Data siswa diperbarui.');
      } else {
        await apiFetch('/api/students', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        onNotify('success', 'Siswa baru ditambahkan.');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch<{ inserted: number; updated: number; warnings: string[] }>('/api/students/import', {
        method: 'POST',
        body: fd,
      });
      onNotify(
        'success',
        `Impor siswa selesai: ${res.inserted} baru, ${res.updated} diperbarui${
          res.warnings.length ? ` (${res.warnings.length} peringatan)` : ''
        }.`
      );
      load();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      e.target.value = '';
    }
  };

  const handleClearDummy = async () => {
    try {
      const res = await apiFetch<{ deleted: number }>('/api/students/clear-dummy', { method: 'POST' });
      onSchoolUpdated({ ...school, dummy_data_present: 0 });
      onNotify('success', `${res.deleted} data siswa awal/contoh berhasil dihapus.`);
      load();
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  return (
    <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-[#0B76E5] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sm flex items-center gap-2">
          <Users className="w-4 h-4" />
          <span>DATA SISWA KELAS KHUSUS OLAHRAGA ({students.length})</span>
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => apiDownload('/api/students/export', 'Data_Siswa_KKO.xlsx')}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ekspor Excel</span>
          </button>
          <label className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Impor Excel (NISN/Massal)</span>
            <input type="file" accept=".xlsx" onChange={handleImport} className="hidden" />
          </label>
          {Boolean(school.dummy_data_present) && (
            <button
              type="button"
              onClick={handleClearDummy}
              className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Data Awal</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 bg-[#0B3A6B] hover:bg-[#082D54] text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Siswa</span>
          </button>
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded text-xs bg-white"
          >
            <option value="">Semua Kelas</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={filterCabor}
            onChange={(e) => setFilterCabor(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded text-xs bg-white"
          >
            <option value="">Semua Cabang Olahraga</option>
            {cabors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIS, atau NISN..."
            className="px-3 py-1.5 border border-slate-300 rounded text-xs w-full sm:w-64 outline-none focus:border-[#0B76E5]"
          />
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#0B76E5] text-white text-xs">
                <th className="py-2 px-3 w-10 text-center border-r border-sky-400/40">No</th>
                <th className="py-2 px-3 border-r border-sky-400/40">NIS / NISN</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Nama Siswa</th>
                <th className="py-2 px-3 w-12 text-center border-r border-sky-400/40">L/P</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Kelas</th>
                <th className="py-2 px-3 border-r border-sky-400/40">Cabang Olahraga</th>
                <th className="py-2 px-3 w-24 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-[13px]">
              {students.map((st, idx) => (
                <tr key={st.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3 text-center tabular-nums text-xs border-r border-slate-200">{idx + 1}</td>
                  <td className="py-2 px-3 tabular-nums text-xs border-r border-slate-200">
                    {st.nis || '-'} / {st.nisn || <span className="text-amber-600">Belum ada NISN</span>}
                  </td>
                  <td className="py-2 px-3 font-medium text-slate-800 border-r border-slate-200">{st.name}</td>
                  <td className="py-2 px-3 text-center font-semibold border-r border-slate-200">{st.gender}</td>
                  <td className="py-2 px-3 border-r border-slate-200">{st.class_name}</td>
                  <td className="py-2 px-3 border-r border-slate-200">{st.cabor_name || '-'}</td>
                  <td className="py-2 px-3 text-center">
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(st)}
                        className="p-1.5 text-sky-700 hover:bg-sky-50 rounded cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/students/${st.id}`, { method: 'DELETE' });
                          load();
                        }}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
              <h3 className="font-semibold text-sm">{editing ? 'Edit Data Siswa' : 'Tambah Siswa'}</h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIS</label>
                  <input
                    type="text"
                    value={form.nis}
                    onChange={(e) => setForm({ ...form, nis: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NISN</label>
                  <input
                    type="text"
                    value={form.nisn}
                    onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">L/P</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value as 'L' | 'P' })}
                    className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
                  >
                    <option value="L">L (Putra)</option>
                    <option value="P">P (Putri)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas</label>
                  <select
                    value={form.class_id}
                    onChange={(e) => setForm({ ...form, class_id: Number(e.target.value) })}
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Cabang Olahraga</label>
                  <select
                    value={form.cabor_id}
                    onChange={(e) => setForm({ ...form, cabor_id: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
                  >
                    <option value={0}>-- Pilih Cabor --</option>
                    {cabors.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Orang Tua / Wali</label>
                <input
                  type="text"
                  value={form.parent_name}
                  onChange={(e) => setForm({ ...form, parent_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0B76E5] hover:bg-[#0961BF] text-white text-xs font-semibold rounded cursor-pointer"
                >
                  Simpan Siswa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};

const StudentPhotosView: React.FC<{ onNotify: (t: 'success' | 'error', m: string) => void }> = ({ onNotify }) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    try {
      const list = await apiFetch<Student[]>('/api/students');
      setStudents(list);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = students.filter((s) =>
    !search.trim() ? true : s.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-[#0B76E5] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sm">FOTO SISWA</span>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama siswa..."
          className="px-3 py-1 bg-white text-slate-800 rounded text-xs w-56"
        />
      </div>
      <div className="p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {filtered.map((st) => (
          <div key={st.id} className="border border-slate-200 rounded-lg p-3 flex flex-col items-center text-center gap-2">
            <div className="w-20 h-24 rounded bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden">
              {st.photo_data ? (
                <img src={st.photo_data} alt={st.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-[11px] text-slate-400">Belum ada</span>
              )}
            </div>
            <div className="text-xs font-semibold text-slate-800 line-clamp-2">{st.name}</div>
            <div className="text-[11px] text-slate-500">{st.class_name}</div>
            <label className="px-2.5 py-1 bg-[#0B3A6B] text-white text-[11px] font-semibold rounded cursor-pointer">
              Unggah Foto
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const dataUrl = await readImageAsDataUrl(f);
                  await apiFetch(`/api/students/${st.id}`, {
                    method: 'PUT',
                    body: JSON.stringify({ photo_data: dataUrl }),
                  });
                  onNotify('success', `Foto ${st.name} diperbarui.`);
                  load();
                }}
              />
            </label>
          </div>
        ))}
      </div>
    </section>
  );
};
