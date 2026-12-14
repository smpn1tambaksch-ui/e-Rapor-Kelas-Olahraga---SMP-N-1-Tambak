import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Save } from 'lucide-react';
import { apiFetch } from '../api.ts';
import type {
  FitnessCategory,
  FitnessComponent,
  FitnessRubricParam,
  FitnessRunRubricRow,
} from '../../shared/types.ts';

export const AdminRubricPage: React.FC<{
  onNotify: (type: 'success' | 'error', msg: string) => void;
}> = ({ onNotify }) => {
  const [components, setComponents] = useState<FitnessComponent[]>([]);
  const [params, setParams] = useState<FitnessRubricParam[]>([]);
  const [runRubrics, setRunRubrics] = useState<FitnessRunRubricRow[]>([]);
  const [categories, setCategories] = useState<FitnessCategory[]>([]);

  const [selectedRunCompId, setSelectedRunCompId] = useState<number>(0);
  const [selectedGender, setSelectedGender] = useState<'L' | 'P'>('L');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{
        components: FitnessComponent[];
        params: FitnessRubricParam[];
        runRubrics: FitnessRunRubricRow[];
        categories: FitnessCategory[];
      }>('/api/fitness/config');
      setComponents(data.components);
      setParams(data.params);
      setRunRubrics(data.runRubrics);
      setCategories(data.categories);
      const firstRun = data.components.find((c) => c.input_type !== 'integer');
      if (firstRun && !selectedRunCompId) {
        setSelectedRunCompId(firstRun.id);
      }
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  }, [onNotify, selectedRunCompId]);

  useEffect(() => {
    load();
  }, [load]);

  const repParams = params.filter((p) => p.calc_mode === 'formula_reps');
  const runComps = components.filter((c) => c.input_type !== 'integer');
  const activeRunRows = runRubrics
    .filter((r) => r.component_id === selectedRunCompId && r.gender === selectedGender)
    .sort((a, b) => b.score - a.score);

  const handleSaveRepParam = async (p: FitnessRubricParam) => {
    try {
      await apiFetch(`/api/fitness/rubric-params/${p.id}`, {
        method: 'PUT',
        body: JSON.stringify(p),
      });
      onNotify('success', 'Parameter rubrik repetisi disimpan & nilai dihitung ulang.');
      load();
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleSaveRunTable = async () => {
    setSaving(true);
    try {
      await apiFetch('/api/fitness/run-rubrics', {
        method: 'PUT',
        body: JSON.stringify({
          rows: activeRunRows.map((r) => ({ id: r.id, threshold_seconds: r.threshold_seconds })),
        }),
      });
      onNotify('success', 'Tabel rubrik lari disimpan & seluruh nilai dihitung ulang.');
      load();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCategories = async () => {
    try {
      await apiFetch('/api/fitness/categories', {
        method: 'PUT',
        body: JSON.stringify({ categories }),
      });
      onNotify('success', 'Rentang kategori kebugaran berhasil disimpan.');
      load();
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Kategori Kebugaran */}
      <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B76E5] text-white px-4 py-2.5 font-bold text-sm flex items-center justify-between">
          <span className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />
            <span>KATEGORI NILAI KEBUGARAN</span>
          </span>
          <button
            type="button"
            onClick={handleSaveCategories}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1 rounded cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Simpan Kategori</span>
          </button>
        </div>
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm border border-slate-200">
            <thead>
              <tr className="bg-slate-100 text-slate-700 text-xs">
                <th className="py-2 px-3 border-r border-slate-200">Nama Kategori</th>
                <th className="py-2 px-3 border-r border-slate-200 w-32">Nilai Min</th>
                <th className="py-2 px-3 border-r border-slate-200 w-32">Nilai Maks</th>
                <th className="py-2 px-3 w-28">Warna</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {categories.map((cat, idx) => (
                <tr key={cat.id}>
                  <td className="py-2 px-3 border-r border-slate-200">
                    <input
                      type="text"
                      value={cat.name}
                      onChange={(e) =>
                        setCategories((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, name: e.target.value } : c))
                        )
                      }
                      className="w-full px-2 py-1 border border-slate-300 rounded"
                    />
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200">
                    <input
                      type="number"
                      step="0.01"
                      value={cat.min_score}
                      onChange={(e) =>
                        setCategories((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, min_score: Number(e.target.value) } : c))
                        )
                      }
                      className="w-full px-2 py-1 border border-slate-300 rounded tabular-nums"
                    />
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200">
                    <input
                      type="number"
                      step="0.01"
                      value={cat.max_score}
                      onChange={(e) =>
                        setCategories((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, max_score: Number(e.target.value) } : c))
                        )
                      }
                      className="w-full px-2 py-1 border border-slate-300 rounded tabular-nums"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="color"
                      value={cat.color_hex}
                      onChange={(e) =>
                        setCategories((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, color_hex: e.target.value } : c))
                        )
                      }
                      className="w-10 h-7 border border-slate-300 rounded cursor-pointer"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Rubrik Repetisi (Push Up, Sit Up, Back Up) */}
      <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B3A6B] text-white px-4 py-2.5 font-bold text-sm">
          RUBRIK REPETISI (PUSH UP, SIT UP, BACK UP)
        </div>
        <div className="p-4 space-y-3">
          <p className="text-xs text-slate-600">
            Rumus otomatis: <code>nilai = Nilai Dasar + (Repetisi - Repetisi Acuan)</code>, dibatasi antara Nilai Min
            dan Nilai Maks.
          </p>
          <div className="overflow-x-auto border border-slate-200 rounded">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
                  <th className="py-2 px-3 border-r border-slate-200">Komponen</th>
                  <th className="py-2 px-3 border-r border-slate-200">Gender</th>
                  <th className="py-2 px-3 border-r border-slate-200">Nilai Dasar</th>
                  <th className="py-2 px-3 border-r border-slate-200">Repetisi Acuan</th>
                  <th className="py-2 px-3 border-r border-slate-200">Min</th>
                  <th className="py-2 px-3 border-r border-slate-200">Maks</th>
                  <th className="py-2 px-3 text-center">Simpan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {repParams.map((p) => {
                  const compName = components.find((c) => c.id === p.component_id)?.name || `Komponen #${p.component_id}`;
                  return (
                    <tr key={p.id}>
                      <td className="py-2 px-3 font-medium border-r border-slate-200">{compName}</td>
                      <td className="py-2 px-3 border-r border-slate-200">
                        {p.gender === 'L' ? 'Putra (L)' : 'Putri (P)'}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200">
                        <input
                          type="number"
                          value={p.base_score}
                          onChange={(e) =>
                            setParams((prev) =>
                              prev.map((x) => (x.id === p.id ? { ...x, base_score: Number(e.target.value) } : x))
                            )
                          }
                          className="w-20 px-2 py-1 border border-slate-300 rounded tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200">
                        <input
                          type="number"
                          value={p.ref_reps}
                          onChange={(e) =>
                            setParams((prev) =>
                              prev.map((x) => (x.id === p.id ? { ...x, ref_reps: Number(e.target.value) } : x))
                            )
                          }
                          className="w-20 px-2 py-1 border border-slate-300 rounded tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200">
                        <input
                          type="number"
                          value={p.min_score}
                          onChange={(e) =>
                            setParams((prev) =>
                              prev.map((x) => (x.id === p.id ? { ...x, min_score: Number(e.target.value) } : x))
                            )
                          }
                          className="w-20 px-2 py-1 border border-slate-300 rounded tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200">
                        <input
                          type="number"
                          value={p.max_score}
                          onChange={(e) =>
                            setParams((prev) =>
                              prev.map((x) => (x.id === p.id ? { ...x, max_score: Number(e.target.value) } : x))
                            )
                          }
                          className="w-20 px-2 py-1 border border-slate-300 rounded tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleSaveRepParam(p)}
                          className="px-3 py-1 bg-[#0B76E5] hover:bg-[#0961BF] text-white rounded font-semibold cursor-pointer"
                        >
                          Simpan
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 3. Tabel Rubrik Lari (Batas Bawah Waktu) */}
      <section className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0B76E5] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-sm">TABEL RUBRIK LARI (BATAS BAWAH WAKTU)</span>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveRunTable}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Tabel Rubrik'}</span>
          </button>
        </div>
        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedRunCompId}
              onChange={(e) => setSelectedRunCompId(Number(e.target.value))}
              className="px-3 py-1.5 border border-slate-300 rounded text-xs bg-white font-semibold"
            >
              {runComps.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded">
              <button
                type="button"
                onClick={() => setSelectedGender('L')}
                className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${
                  selectedGender === 'L' ? 'bg-white text-[#0B3A6B] shadow-sm' : 'text-slate-600'
                }`}
              >
                Putra (L)
              </button>
              <button
                type="button"
                onClick={() => setSelectedGender('P')}
                className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${
                  selectedGender === 'P' ? 'bg-white text-[#0B3A6B] shadow-sm' : 'text-slate-600'
                }`}
              >
                Putri (P)
              </button>
            </div>
            <span className="text-xs text-slate-500">
              Aturan batas bawah: waktu &ge; batas baris mendapat nilai baris itu (lebih cepat dari baris 100 = 100).
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-96 overflow-y-auto p-1">
            {activeRunRows.map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between gap-2 border border-slate-200 rounded px-2.5 py-1.5 bg-slate-50"
              >
                <span className="text-xs font-bold text-[#0B3A6B] tabular-nums w-10">N={row.score}</span>
                <input
                  type="number"
                  step="0.1"
                  value={row.threshold_seconds}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setRunRubrics((prev) =>
                      prev.map((x) => (x.id === row.id ? { ...x, threshold_seconds: val } : x))
                    );
                  }}
                  className="w-20 px-2 py-1 text-xs border border-slate-300 rounded bg-white tabular-nums text-right"
                />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
