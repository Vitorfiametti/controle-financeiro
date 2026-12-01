import '@/styles/globals.css'
import type { AppProps } from 'next/app'
import { SessionProvider } from 'next-auth/react'
import { ThemeProvider } from '@/context/ThemeContext'
import { Toaster } from 'react-hot-toast'

export default function App({ 
  Component, 
  pageProps: { session, ...pageProps } 
}: AppProps) {
  return (
    <SessionProvider session={session}>
      <ThemeProvider>
        <Component {...pageProps} />
        
        {/* 🎨 Toasts no canto superior direito */}
        <Toaster
          position="top-right"
          reverseOrder={false}
          gutter={8}
          toastOptions={{
            // Duração padrão: 4 segundos
            duration: 4000,
            
            // Estilo padrão
            style: {
              borderRadius: '10px',
              fontSize: '14px',
              fontWeight: '500',
              padding: '12px 16px',
              maxWidth: '500px',
              boxShadow: '0 8px 24px rgba(15, 23, 42, 0.18)',
            },
            
            // Toast de SUCESSO (verde) ✅
            success: {
              duration: 3000,
              style: {
                background: '#059669',
                color: '#ffffff',
              },
              iconTheme: {
                primary: '#ffffff',
                secondary: '#059669',
              },
            },
            
            // Toast de ERRO (vermelho) ❌
            error: {
              duration: 5000,
              style: {
                background: '#e11d48',
                color: '#ffffff',
              },
              iconTheme: {
                primary: '#ffffff',
                secondary: '#e11d48',
              },
            },
            
            // Toast de LOADING (azul) ⏳
            loading: {
              style: {
                background: '#0f172a',
                color: '#ffffff',
              },
            },
          }}
        />
      </ThemeProvider>
    </SessionProvider>
  )
}