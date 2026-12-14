import { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';

interface InvestmentFormProps {
  onSubmit: (data: any) => Promise<void>;
  editingInvestment?: any;
  onCancelEdit?: () => void;
  /** Instituições já usadas, para sugerir enquanto digita */
  instituicoesSugeridas?: string[];
}

export const CATEGORIAS_INVESTIMENTO = [
  { nome: 'Tesouro Direto', icone: '🏛️' },
  { nome: 'CDB', icone: '🏦' },
  { nome: 'LCI/LCA', icone: '🏠' },
  { nome: 'Poupança', icone: '🐷' },
  { nome: 'Ações', icone: '📈' },
  { nome: 'Fundos Imobiliários', icone: '🏢' },
  { nome: 'Fundos de Investimento', icone: '📊' },
  { nome: 'Criptomoedas', icone: '🪙' },
  { nome: 'Previdência Privada', icone: '🧓' },
  { nome: 'Outro', icone: '💼' },
];

export const iconeCategoria = (nome: string) =>
  CATEGORIAS_INVESTIMENTO.find((c) => c.nome === nome)?.icone || '💼';

/** Data de hoje no formato do input (AAAA-MM-DD), no fuso do usuário */
const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const labelCls = 'block text-sm font-medium text-gray-700 mb-1.5';
const inputCls = 'w-full px-3.5 py-2.5 border-2 border-gray-300 rounded-xl bg-white';

export default function InvestmentForm({
  onSubmit,
  editingInvestment,
  onCancelEdit,
  instituicoesSugeridas = [],
}: InvestmentFormProps) {
  const [tipo, setTipo] = useState<'aplicacao' | 'resgate'>('aplicacao');
  const [categoria, setCategoria] = useState('');
  const [instituicao, setInstituicao] = useState('');
  const [valor, setValor] = useState('');
  const [rentabilidade, setRentabilidade] = useState('');
  const [data, setData] = useState(hojeISO());
  const [observacao, setObservacao] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (editingInvestment) {
      setTipo(editingInvestment.tipo);
      setCategoria(editingInvestment.categoria);
      setInstituicao(editingInvestment.instituicao);
      setValor(String(editingInvestment.valor));
      setRentabilidade(editingInvestment.rentabilidade ? String(editingInvestment.rentabilidade) : '');
      // A data pode vir como "2026-12-09T12:00:00.000Z": o input só aceita "2026-12-09"
      setData(String(editingInvestment.data || '').slice(0, 10) || hojeISO());
      setObservacao(editingInvestment.observacao || '');
    } else {
      resetForm();
    }
  }, [editingInvestment]);

  const resetForm = () => {
    setTipo('aplicacao');
    setCategoria('');
    setInstituicao('');
    setValor('');
    setRentabilidade('');
    setData(hojeISO());
    setObservacao('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!categoria || !instituicao.trim() || !valor || !data) {
      toast.error('Preencha tipo de investimento, instituição, valor e data');
      return;
    }
    if (parseFloat(valor) <= 0) {
      toast.error('O valor precisa ser maior que zero');
      return;
    }

    setLoading(true);
    try {
      await onSubmit({
        tipo,
        categoria,
        instituicao: instituicao.trim(),
        valor: parseFloat(valor),
        rentabilidade: parseFloat(rentabilidade) || 0,
        data,
        observacao,
      });
      if (!editingInvestment) resetForm();
    } catch {
      // a página já mostra o erro
    } finally {
      setLoading(false);
    }
  };

  const editando = Boolean(editingInvestment);

  return (
    <div className={`bg-white rounded-2xl shadow-lg p-6 ${editando ? 'ring-2 ring-yellow-400' : ''}`}>
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-base font-semibold text-gray-800">{editando ? 'Editar operação' : 'Nova operação'}</h3>
        {editando && (
          <button type="button" onClick={onCancelEdit} className="text-sm font-medium text-gray-500 hover:text-gray-800">
            Cancelar
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Aplicação x Resgate */}
        <div className="grid grid-cols-2 rounded-xl bg-gray-100 p-1">
          {(
            [
              { id: 'aplicacao', label: '↑ Aplicação', ativo: 'text-green-600' },
              { id: 'resgate', label: '↓ Resgate', ativo: 'text-blue-700' },
            ] as const
          ).map((op) => (
            <button
              key={op.id}
              type="button"
              onClick={() => setTipo(op.id)}
              className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                tipo === op.id ? `bg-white shadow ${op.ativo}` : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              {op.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-gray-500 -mt-2">
          {tipo === 'aplicacao'
            ? 'Dinheiro que saiu da conta e foi investido.'
            : 'Dinheiro que saiu do investimento e voltou para a conta.'}
        </p>

        <div>
          <label className={labelCls}>Tipo de investimento</label>
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)} className={inputCls} required>
            <option value="">Selecione</option>
            {CATEGORIAS_INVESTIMENTO.map((c) => (
              <option key={c.nome} value={c.nome}>
                {c.icone} {c.nome}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelCls}>Instituição</label>
          <input
            type="text"
            list="instituicoes-sugeridas"
            value={instituicao}
            onChange={(e) => setInstituicao(e.target.value)}
            className={inputCls}
            placeholder="Ex.: Nubank, XP, Banco do Brasil"
            required
          />
          <datalist id="instituicoes-sugeridas">
            {instituicoesSugeridas.map((i) => (
              <option key={i} value={i} />
            ))}
          </datalist>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Valor</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-gray-400">R$</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                inputMode="decimal"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                className={`${inputCls} pl-10 font-semibold tabular`}
                placeholder="0,00"
                required
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>Data</label>
            <input type="date" value={data} onChange={(e) => setData(e.target.value)} className={inputCls} required />
          </div>
        </div>

        <div>
          <label className={labelCls}>
            Rendimento <span className="font-normal text-gray-400">(opcional)</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-gray-400">R$</span>
            <input
              type="number"
              step="0.01"
              inputMode="decimal"
              value={rentabilidade}
              onChange={(e) => setRentabilidade(e.target.value)}
              className={`${inputCls} pl-10 tabular`}
              placeholder="0,00"
            />
          </div>
          <p className="text-xs text-gray-500 mt-1">Quanto rendeu (lucro) ou perdeu (use valor negativo).</p>
        </div>

        <div>
          <label className={labelCls}>
            Observações <span className="font-normal text-gray-400">(opcional)</span>
          </label>
          <textarea
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            className={`${inputCls} resize-none`}
            rows={2}
            placeholder="Ex.: vence em 2028, 110% do CDI"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {loading ? 'Salvando...' : editando ? 'Salvar alterações' : tipo === 'aplicacao' ? 'Registrar aplicação' : 'Registrar resgate'}
        </button>
      </form>
    </div>
  );
}
