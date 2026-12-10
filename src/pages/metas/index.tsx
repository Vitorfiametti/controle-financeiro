import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '@/components/Layout/Layout';
import { formatCurrency } from '@/lib/utils';

interface Meta {
  _id: string;
  name: string;
  icon: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string | null;
}

const ICONES = ['🎯', '✈️', '🚗', '🏠', '💻', '🎓', '💍', '🛟', '🏖️', '📱'];

/** Quantos meses faltam até o prazo (mínimo 1) */
function mesesAte(prazo: string) {
  const hoje = new Date();
  const d = new Date(prazo);
  const meses = (d.getFullYear() - hoje.getFullYear()) * 12 + (d.getMonth() - hoje.getMonth());
  return Math.max(1, meses);
}

export default function Metas() {
  const [metas, setMetas] = useState<Meta[]>([]);
  const [loading, setLoading] = useState(true);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [form, setForm] = useState({ name: '', icon: '🎯', targetAmount: '', deadline: '' });
  const [movendo, setMovendo] = useState<{ id: string; tipo: 'guardar' | 'retirar' } | null>(null);
  const [valorMov, setValorMov] = useState('');

  const carregar = async () => {
    try {
      const r = await fetch('/api/goals');
      if (r.ok) setMetas(await r.json());
    } catch {
      toast.error('Erro ao carregar metas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregar();
  }, []);

  const criar = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch('/api/goals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (r.ok) {
      toast.success('Meta criada!');
      setForm({ name: '', icon: '🎯', targetAmount: '', deadline: '' });
      setMostrarForm(false);
      carregar();
    } else toast.error((await r.json()).message || 'Erro ao criar meta');
  };

  const movimentar = async () => {
    if (!movendo) return;
    const v = Number(valorMov.replace(',', '.'));
    if (!v || v <= 0) {
      toast.error('Digite um valor válido');
      return;
    }
    const r = await fetch(`/api/goals?id=${movendo.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deposito: movendo.tipo === 'guardar' ? v : -v }),
    });
    if (r.ok) {
      toast.success(movendo.tipo === 'guardar' ? 'Valor guardado na meta' : 'Valor retirado da meta');
      setMovendo(null);
      setValorMov('');
      carregar();
    } else toast.error('Erro ao atualizar meta');
  };

  const excluir = async (id: string) => {
    if (!confirm('Excluir esta meta?')) return;
    const r = await fetch(`/api/goals?id=${id}`, { method: 'DELETE' });
    if (r.ok) {
      toast.success('Meta excluída');
      carregar();
    }
  };

  const totalGuardado = metas.reduce((s, m) => s + m.currentAmount, 0);
  const totalObjetivo = metas.reduce((s, m) => s + m.targetAmount, 0);

  return (
    <Layout>
      <div className="space-y-6">
        <div className="bg-white rounded-2xl shadow-lg p-5 flex flex-wrap items-center gap-4">
          <div>
            <p className="text-sm font-medium text-gray-500">Total guardado nas metas</p>
            <p className="mt-1 text-2xl font-bold text-gray-900 tabular">
              {formatCurrency(totalGuardado)}{' '}
              <span className="text-base font-medium text-gray-500">de {formatCurrency(totalObjetivo)}</span>
            </p>
          </div>
          <button
            onClick={() => setMostrarForm((v) => !v)}
            className="ml-auto rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {mostrarForm ? 'Cancelar' : '+ Nova meta'}
          </button>
        </div>

        {mostrarForm && (
          <form onSubmit={criar} className="bg-white rounded-2xl shadow-lg p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-1">Nome da meta</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ex.: Viagem de férias"
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Valor (R$)</label>
              <input
                required
                type="number"
                min="1"
                step="0.01"
                value={form.targetAmount}
                onChange={(e) => setForm({ ...form, targetAmount: e.target.value })}
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Prazo (opcional)</label>
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-sm font-semibold text-gray-700 mb-1">Ícone</label>
              <div className="flex flex-wrap gap-2">
                {ICONES.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setForm({ ...form, icon: ic })}
                    className={`h-10 w-10 rounded-lg border-2 text-xl ${
                      form.icon === ic ? 'border-blue-600 bg-blue-50' : 'border-gray-200'
                    }`}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>
            <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
              Criar meta
            </button>
          </form>
        )}

        {loading ? (
          <p className="text-sm text-gray-500">Carregando...</p>
        ) : metas.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-lg p-10 text-center">
            <p className="text-gray-700 font-medium">Você ainda não tem metas</p>
            <p className="text-sm text-gray-500 mt-1">Crie uma meta, como uma viagem ou uma reserva de emergência, e acompanhe quanto já guardou.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-6">
            {metas.map((m) => {
              const pct = Math.min(100, (m.currentAmount / m.targetAmount) * 100);
              const falta = Math.max(0, m.targetAmount - m.currentAmount);
              const concluida = falta === 0;
              const porMes = m.deadline && !concluida ? falta / mesesAte(m.deadline) : null;
              const vencida = m.deadline && !concluida && new Date(m.deadline) < new Date();

              return (
                <div key={m._id} className="bg-white rounded-2xl shadow-lg p-5 flex flex-col">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-100 text-2xl">{m.icon}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-gray-800 truncate">{m.name}</p>
                      <p className="text-xs text-gray-500">
                        {m.deadline ? `Prazo: ${new Date(m.deadline).toLocaleDateString('pt-BR')}` : 'Sem prazo'}
                      </p>
                    </div>
                    <button onClick={() => excluir(m._id)} className="text-xs text-gray-400 hover:text-red-600" title="Excluir">
                      ✕
                    </button>
                  </div>

                  <div className="mt-4 flex items-end justify-between">
                    <p className="text-xl font-bold text-gray-900 tabular">{formatCurrency(m.currentAmount)}</p>
                    <p className="text-sm text-gray-500 tabular">de {formatCurrency(m.targetAmount)}</p>
                  </div>
                  <div className="mt-2 h-2.5 w-full rounded-full bg-gray-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${concluida ? 'bg-green-500' : 'bg-blue-600'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-gray-600">
                    {concluida
                      ? '🎉 Meta alcançada!'
                      : vencida
                      ? `⚠️ Prazo passou — faltam ${formatCurrency(falta)}`
                      : porMes
                      ? `${pct.toFixed(0)}% · guarde ${formatCurrency(porMes)} por mês para chegar no prazo`
                      : `${pct.toFixed(0)}% · faltam ${formatCurrency(falta)}`}
                  </p>

                  {movendo?.id === m._id ? (
                    <div className="mt-4 flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        autoFocus
                        value={valorMov}
                        onChange={(e) => setValorMov(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && movimentar()}
                        placeholder="Valor"
                        className="flex-1 px-3 py-2 border-2 border-gray-300 rounded-lg text-sm"
                      />
                      <button onClick={movimentar} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white">
                        {movendo.tipo === 'guardar' ? 'Guardar' : 'Retirar'}
                      </button>
                      <button onClick={() => setMovendo(null)} className="text-sm text-gray-500 hover:underline">
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setMovendo({ id: m._id, tipo: 'guardar' })}
                        className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                      >
                        + Guardar
                      </button>
                      <button
                        onClick={() => setMovendo({ id: m._id, tipo: 'retirar' })}
                        disabled={m.currentAmount === 0}
                        className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                      >
                        − Retirar
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}
