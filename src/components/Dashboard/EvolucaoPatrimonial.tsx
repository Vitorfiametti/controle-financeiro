import { useEffect, useMemo, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { serieEvolucao } from '@/lib/utils/evolucao';
import { formatCurrency, valoresOcultos } from '@/lib/utils';

// O Chart.js só carrega as partes que a gente registra (deixa o site mais leve)
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

interface EvolucaoPatrimonialProps {
  transactions: any[];
  investments: any[];
}

type Period = 6 | 12 | 'tudo';

const CORES = {
  saldo: '#019e90', // brand
  investimentos: '#eab308', // amarelo
  patrimonio: '#6366f1', // índigo
};

/** Acompanha o modo escuro (a classe fica no <body>) para ajustar as cores dos eixos */
function useModoEscuro() {
  const [escuro, setEscuro] = useState(false);
  useEffect(() => {
    const atualizar = () => setEscuro(document.body.classList.contains('dark-mode'));
    atualizar();
    const obs = new MutationObserver(atualizar);
    obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return escuro;
}

export default function EvolucaoPatrimonial({ transactions, investments }: EvolucaoPatrimonialProps) {
  const [period, setPeriod] = useState<Period>(6);
  const escuro = useModoEscuro();

  const pontos = useMemo(
    () => serieEvolucao(transactions, investments, period),
    [transactions, investments, period]
  );

  const variacao = pontos.length >= 2 ? pontos[pontos.length - 1].patrimonio - pontos[0].patrimonio : 0;

  const corTexto = escuro ? '#94a3b8' : '#64748b';
  const corGrade = escuro ? 'rgba(148,163,184,0.12)' : 'rgba(100,116,139,0.12)';

  const data = {
    labels: pontos.map((p) => p.rotulo),
    datasets: [
      {
        label: 'Patrimônio total',
        data: pontos.map((p) => p.patrimonio),
        borderColor: CORES.patrimonio,
        backgroundColor: 'rgba(99,102,241,0.10)',
        fill: true,
        borderWidth: 2.5,
        tension: 0.3,
        pointRadius: pontos.length > 18 ? 0 : 3,
        pointHoverRadius: 5,
      },
      {
        label: 'Saldo em conta',
        data: pontos.map((p) => p.saldo),
        borderColor: CORES.saldo,
        backgroundColor: CORES.saldo,
        borderWidth: 2,
        tension: 0.3,
        pointRadius: pontos.length > 18 ? 0 : 2.5,
        pointHoverRadius: 5,
      },
      {
        label: 'Investimentos',
        data: pontos.map((p) => p.investimentos),
        borderColor: CORES.investimentos,
        backgroundColor: CORES.investimentos,
        borderWidth: 2,
        borderDash: [5, 4],
        tension: 0.3,
        pointRadius: pontos.length > 18 ? 0 : 2.5,
        pointHoverRadius: 5,
      },
    ],
  };

  const options: any = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'top',
        align: 'end',
        labels: { color: corTexto, usePointStyle: true, pointStyle: 'line', boxWidth: 24, font: { family: 'Inter', size: 12 } },
      },
      tooltip: {
        backgroundColor: '#0f172a',
        padding: 10,
        titleFont: { family: 'Inter', weight: '600' },
        bodyFont: { family: 'Inter' },
        callbacks: {
          label: (ctx: any) => ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: corTexto, font: { family: 'Inter', size: 11 } },
        border: { color: corGrade },
      },
      y: {
        grid: { color: corGrade },
        border: { display: false },
        ticks: {
          color: corTexto,
          font: { family: 'Inter', size: 11 },
          // "R$ 12 mil" em vez de "R$ 12.000,00" para o eixo ficar limpo
          // No modo privado o eixo não mostra valores
          callback: (v: number) =>
            valoresOcultos()
              ? ''
              : Math.abs(v) >= 1000
              ? `R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`
              : `R$ ${v.toLocaleString('pt-BR')}`,
        },
      },
    },
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-gray-800">📈 Evolução Patrimonial</h3>
          {pontos.length >= 2 && (
            <p className="text-sm text-gray-500 mt-0.5">
              <span className={variacao >= 0 ? 'text-green-600 font-semibold' : 'text-red-600 font-semibold'}>
                {variacao >= 0 ? '+' : ''}
                {formatCurrency(variacao)}
              </span>{' '}
              no período
            </p>
          )}
        </div>

        <div className="inline-flex rounded-lg bg-gray-100 p-1">
          {(
            [
              { id: 6, label: '6 meses' },
              { id: 12, label: '1 ano' },
              { id: 'tudo', label: 'Tudo' },
            ] as const
          ).map((p) => (
            <button
              key={String(p.id)}
              onClick={() => setPeriod(p.id)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                period === p.id ? 'bg-white text-gray-900 shadow' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {pontos.length === 0 ? (
        <div className="flex h-72 items-center justify-center text-sm text-gray-500">
          Faça seus primeiros lançamentos para ver a evolução aqui.
        </div>
      ) : (
        <div className="h-72">
          <Line data={data} options={options} />
        </div>
      )}
    </div>
  );
}
