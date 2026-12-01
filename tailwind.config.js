/** @type {import('tailwindcss').Config} */
const colors = require('tailwindcss/colors');

/*
 * Tema do Contafy
 * ----------------
 * Em vez de trocar classe por classe em todas as telas, as paletas
 * antigas foram "remapeadas" para a nova identidade visual:
 *   blue   -> brand (verde-petróleo/teal)  = cor principal
 *   purple -> indigo (cor de apoio, investimentos/patrimônio)
 *   pink   -> sky
 *   gray   -> slate (cinza levemente azulado, mais elegante)
 *   red    -> rose  (vermelho menos agressivo)
 * Assim, "bg-blue-600" agora pinta com a cor principal da marca.
 */
const brand = {
  50: '#effefb',
  100: '#c8fff4',
  200: '#91fee9',
  300: '#53f5dc',
  400: '#1fe0c8',
  500: '#06c4b0',
  600: '#019e90',
  700: '#067e74',
  800: '#0a645d',
  900: '#0d534d',
  950: '#003331',
};

module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand,
        blue: brand,
        purple: colors.indigo,
        pink: colors.sky,
        gray: colors.slate,
        red: colors.rose,
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      // Cantos e sombras mais discretos = visual mais "sóbrio"/profissional
      borderRadius: {
        xl: '0.75rem',
        '2xl': '0.875rem',
        '3xl': '1rem',
      },
      boxShadow: {
        md: '0 1px 3px 0 rgb(15 23 42 / 0.06), 0 1px 2px -1px rgb(15 23 42 / 0.06)',
        lg: '0 1px 3px 0 rgb(15 23 42 / 0.07), 0 1px 2px -1px rgb(15 23 42 / 0.05)',
        xl: '0 4px 12px -2px rgb(15 23 42 / 0.08), 0 2px 6px -2px rgb(15 23 42 / 0.05)',
        '2xl': '0 12px 32px -8px rgb(15 23 42 / 0.18)',
      },
    },
  },
  plugins: [],
};
