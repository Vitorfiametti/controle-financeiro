import { ReactNode, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { Sidebar, Topbar, pageTitles } from './Navbar';
import Loading from '../Common/Loading';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [menuAberto, setMenuAberto] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin');
    }
  }, [status, router]);

  if (status === 'loading') {
    return <Loading />;
  }

  if (!session) {
    return null;
  }

  const titulo = pageTitles[router.pathname]?.title;

  return (
    <div className="min-h-screen">
      <Head>
        <title>{titulo ? `${titulo} · Contafy` : 'Contafy'}</title>
      </Head>

      <Sidebar open={menuAberto} onClose={() => setMenuAberto(false)} />

      {/* Conteúdo ocupa toda a largura restante ao lado do menu */}
      <div className="lg:pl-64 flex min-h-screen flex-col">
        <Topbar onMenu={() => setMenuAberto(true)} />
        <main className="flex-1 w-full px-4 py-6 sm:px-6 lg:px-8 animate-fade-in">{children}</main>
        <footer className="px-4 sm:px-6 lg:px-8 py-4 text-xs text-slate-400">
          © {new Date().getFullYear()} Contafy · Controle financeiro pessoal
        </footer>
      </div>
    </div>
  );
}
