import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { useSession } from 'next-auth/react';
import { setOcultarValores } from '@/lib/utils/currency';

/**
 * Modo privado (esconder valores).
 *
 * Onde fica salvo:
 *  1. No navegador (localStorage): a tela já abre escondida, sem "piscar" os valores.
 *  2. Na conta (banco): vale em qualquer aparelho em que a pessoa entrar.
 */
interface PrivacyContextType {
  ocultar: boolean;
  alternar: () => void;
}

const PrivacyContext = createContext<PrivacyContextType>({ ocultar: false, alternar: () => {} });
const CHAVE = 'contafy:ocultarValores';

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const [ocultar, setOcultar] = useState(false);

  const aplicar = (valor: boolean) => {
    setOcultarValores(valor); // muda o formatCurrency
    setOcultar(valor); // re-renderiza as telas
    try {
      localStorage.setItem(CHAVE, valor ? '1' : '0');
    } catch {
      // navegador sem localStorage (modo anônimo antigo): segue só com a conta
    }
  };

  // 1) Valor salvo no navegador
  useEffect(() => {
    try {
      if (localStorage.getItem(CHAVE) === '1') aplicar(true);
    } catch {}
  }, []);

  // 2) Valor salvo na conta (vence o do navegador)
  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/user/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => {
        if (me && typeof me.ocultarValores === 'boolean') aplicar(me.ocultarValores);
      })
      .catch(() => {});
  }, [status]);

  const alternar = useCallback(() => {
    const novo = !ocultar;
    aplicar(novo);
    fetch('/api/user/me', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ocultarValores: novo }),
    }).catch(() => {});
  }, [ocultar]);

  // Atalho de teclado: Alt + H
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'h' || e.key === 'H')) {
        e.preventDefault();
        alternar();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [alternar]);

  return <PrivacyContext.Provider value={{ ocultar, alternar }}>{children}</PrivacyContext.Provider>;
}

export function usePrivacy() {
  return useContext(PrivacyContext);
}
