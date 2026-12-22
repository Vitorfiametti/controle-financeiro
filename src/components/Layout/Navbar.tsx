import Link from 'next/link';
import { useRouter } from 'next/router';
import { signOut, useSession } from 'next-auth/react';
import { useState } from 'react';
import Image from 'next/image';
import { useThemeContext } from '@/context/ThemeContext';
import { usePrivacy } from '@/context/PrivacyContext';
import Avisos from './Avisos';

/* Ícones em SVG (traço fino), no lugar dos emojis: visual mais profissional */
const icons = {
  dashboard: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
  lancamento: 'M12 4v16m8-8H4',
  investimentos: 'M3 17l6-6 4 4 8-8M14 7h7v7',
  historico: 'M12 8v4l3 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z',
  perfil: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  configuracoes:
    'M10.3 4.3c.4-1.8 3-1.8 3.4 0a1.7 1.7 0 002.6 1.1c1.5-.9 3.3.8 2.4 2.4a1.7 1.7 0 001 2.5c1.9.5 1.9 3.1 0 3.5a1.7 1.7 0 00-1 2.6c.9 1.5-.9 3.3-2.4 2.4a1.7 1.7 0 00-2.6 1c-.4 1.9-3 1.9-3.4 0a1.7 1.7 0 00-2.6-1c-1.5.9-3.3-.9-2.4-2.4a1.7 1.7 0 00-1-2.6c-1.9-.4-1.9-3 0-3.5a1.7 1.7 0 001-2.5c-.9-1.6.9-3.3 2.4-2.4a1.7 1.7 0 002.6-1.1zM15 12a3 3 0 11-6 0 3 3 0 016 0z',
  contas: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4',
  recorrencias: 'M4 4v5h.6m14.8 2A8 8 0 004.6 9m0 0H9m11 11v-5h-.6m0 0a8 8 0 01-15.4-2m15.4 2H15',
  metas: 'M12 21a9 9 0 100-18 9 9 0 000 18zm0-4a5 5 0 100-10 5 5 0 000 10zm0-4a1 1 0 100-2 1 1 0 000 2z',
  relatorio: 'M9 17v-6m3 6V7m3 10v-3M5 21h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2z',
  cartoes: 'M3 7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7zm0 3h18M7 15h3',
  sair: 'M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1',
  sol: 'M12 3v1m0 16v1m9-9h-1M4 12H3m15.4 6.4l-.7-.7M6.3 6.3l-.7-.7m12.8 0l-.7.7M6.3 17.7l-.7.7M16 12a4 4 0 11-8 0 4 4 0 018 0z',
  lua: 'M20.4 15.4A9 9 0 018.6 3.6 9 9 0 1020.4 15.4z',
  menu: 'M4 6h16M4 12h16M4 18h16',
  olho: 'M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7S2.5 12 2.5 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  olhoFechado: 'M3 3l18 18M10.6 5.1A9.8 9.8 0 0112 5c6 0 9.5 7 9.5 7a17 17 0 01-3.3 4.2M6.6 6.6C4 8.4 2.5 12 2.5 12s3.5 7 9.5 7a9.5 9.5 0 004.2-1M9.9 9.9a3 3 0 004.2 4.2',
  fechar: 'M6 18L18 6M6 6l12 12',
};

export function Icon({ path, className = 'w-5 h-5' }: { path: string; className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  );
}

const menuPrincipal = [
  { label: 'Painel', href: '/dashboard', icon: icons.dashboard },
  { label: 'Lançamentos', href: '/lancamento', icon: icons.lancamento },
  { label: 'Investimentos', href: '/investimentos', icon: icons.investimentos },
  { label: 'Contas e cartões', href: '/contas-e-cartoes', icon: icons.cartoes },
  { label: 'Contas a pagar', href: '/contas', icon: icons.contas },
  { label: 'Recorrências', href: '/recorrencias', icon: icons.recorrencias },
  { label: 'Metas', href: '/metas', icon: icons.metas },
  { label: 'Relatório do mês', href: '/relatorio', icon: icons.relatorio },
  { label: 'Histórico', href: '/historico', icon: icons.historico },
];

const menuConta = [
  { label: 'Meu Perfil', href: '/perfil', icon: icons.perfil },
  { label: 'Configurações', href: '/configuracoes', icon: icons.configuracoes },
];

export const pageTitles: Record<string, { title: string; subtitle: string }> = {
  '/dashboard': { title: 'Painel', subtitle: 'Visão geral das suas finanças' },
  '/lancamento': { title: 'Lançamentos', subtitle: 'Registre receitas e despesas' },
  '/investimentos': { title: 'Investimentos', subtitle: 'Aplicações, resgates e rentabilidade' },
  '/contas-e-cartoes': { title: 'Contas e cartões', subtitle: 'Saldo por conta, faturas e transferências' },
  '/contas': { title: 'Contas a pagar e a receber', subtitle: 'Lançamentos com vencimento futuro' },
  '/recorrencias': { title: 'Recorrências', subtitle: 'Receitas e despesas que se repetem todo mês' },
  '/metas': { title: 'Metas', subtitle: 'Acompanhe quanto falta para seus objetivos' },
  '/relatorio': { title: 'Relatório do mês', subtitle: 'Como foi o mês comparado ao anterior' },
  '/historico': { title: 'Histórico', subtitle: 'Todas as movimentações registradas' },
  '/perfil': { title: 'Meu Perfil', subtitle: 'Seus dados e estatísticas' },
  '/configuracoes': { title: 'Configurações', subtitle: 'Conta, categorias, fornecedores e formas de pagamento' },
};

function getUserInitials(name?: string | null) {
  if (!name) return 'U';
  const names = name.trim().split(' ');
  if (names.length >= 2) return `${names[0][0]}${names[names.length - 1][0]}`.toUpperCase();
  return name[0].toUpperCase();
}

/* ================= Menu lateral ================= */
export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { data: session } = useSession();

  const NavLink = ({ item }: { item: { label: string; href: string; icon: string } }) => {
    const ativo = router.pathname === item.href;
    return (
      <Link
        href={item.href}
        onClick={onClose}
        className={`group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
          ativo
            ? 'bg-brand-500/15 text-brand-300'
            : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
        }`}
      >
        <span className={`${ativo ? 'text-brand-400' : 'text-slate-500 group-hover:text-slate-300'}`}>
          <Icon path={item.icon} />
        </span>
        {item.label}
        {ativo && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-400" />}
      </Link>
    );
  };

  return (
    <>
      {/* Fundo escuro no celular quando o menu está aberto */}
      <div
        onClick={onClose}
        className={`fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-sm lg:hidden transition-opacity ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-950 border-r border-slate-800/80 transition-transform duration-200 lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800/80">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <Image src="/logo-contafy-icone.png" alt="" width={98} height={110} className="h-8 w-auto" priority />
            <span className="text-lg font-bold tracking-tight text-white">
              Conta<span className="text-brand-400">fy</span>
            </span>
          </Link>
          <button onClick={onClose} className="lg:hidden text-slate-400 hover:text-white" aria-label="Fechar menu">
            <Icon path={icons.fechar} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          <div>
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Menu</p>
            <div className="space-y-1">
              {menuPrincipal.map((item) => (
                <NavLink key={item.href} item={item} />
              ))}
            </div>
          </div>
          <div>
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Conta</p>
            <div className="space-y-1">
              {menuConta.map((item) => (
                <NavLink key={item.href} item={item} />
              ))}
            </div>
          </div>
        </nav>

        {/* Usuário no rodapé do menu */}
        <div className="border-t border-slate-800/80 p-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
              {getUserInitials(session?.user?.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-100">{session?.user?.name || 'Usuário'}</p>
              <p className="truncate text-xs text-slate-500">{session?.user?.email}</p>
            </div>
            <button
              onClick={() => signOut({ callbackUrl: '/' })}
              className="rounded-md p-1.5 text-slate-500 hover:bg-white/5 hover:text-rose-400"
              title="Sair"
            >
              <Icon path={icons.sair} className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

/* ================= Barra superior ================= */
export function Topbar({ onMenu }: { onMenu: () => void }) {
  const router = useRouter();
  const { theme, toggleTheme } = useThemeContext();
  const { ocultar, alternar } = usePrivacy();
  const [agora] = useState(() => new Date());
  const info = pageTitles[router.pathname] || { title: 'Contafy', subtitle: '' };
  const dark = theme === 'dark';

  const dataHoje = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });

  return (
    <header
      className={`sticky top-0 z-20 flex h-16 items-center gap-4 border-b px-4 sm:px-6 lg:px-8 backdrop-blur ${
        dark ? 'bg-[#0b1120]/85 border-slate-800' : 'bg-white/85 border-slate-200'
      }`}
    >
      <button
        onClick={onMenu}
        className={`lg:hidden rounded-md p-2 ${dark ? 'text-slate-300 hover:bg-white/5' : 'text-slate-600 hover:bg-slate-100'}`}
        aria-label="Abrir menu"
      >
        <Icon path={icons.menu} />
      </button>

      <div className="min-w-0">
        <h1 className={`truncate text-lg font-semibold leading-tight ${dark ? 'text-slate-100' : 'text-slate-900'}`}>
          {info.title}
        </h1>
        {info.subtitle && (
          <p className={`hidden sm:block truncate text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>{info.subtitle}</p>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <span className={`hidden md:block text-sm capitalize ${dark ? 'text-slate-400' : 'text-slate-500'}`}>{dataHoje}</span>

        <Link
          href="/lancamento"
          className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-700 transition-colors"
        >
          <Icon path={icons.lancamento} className="w-4 h-4" />
          Novo lançamento
        </Link>

        <Avisos dark={dark} />

        <button
          onClick={alternar}
          className={`rounded-lg border p-2 transition-colors ${
            ocultar
              ? 'border-brand-500 bg-brand-500/10 text-brand-600'
              : dark
              ? 'border-slate-700 text-slate-300 hover:bg-white/5'
              : 'border-slate-200 text-slate-600 hover:bg-slate-100'
          }`}
          title={ocultar ? 'Mostrar valores (Alt+H)' : 'Esconder valores (Alt+H)'}
          aria-label={ocultar ? 'Mostrar valores' : 'Esconder valores'}
          aria-pressed={ocultar}
        >
          <Icon path={ocultar ? icons.olhoFechado : icons.olho} className="w-[18px] h-[18px]" />
        </button>

        <button
          onClick={toggleTheme}
          className={`rounded-lg border p-2 transition-colors ${
            dark ? 'border-slate-700 text-slate-300 hover:bg-white/5' : 'border-slate-200 text-slate-600 hover:bg-slate-100'
          }`}
          title={dark ? 'Modo claro' : 'Modo escuro'}
        >
          <Icon path={dark ? icons.sol : icons.lua} className="w-[18px] h-[18px]" />
        </button>
      </div>
    </header>
  );
}

export default Sidebar;
