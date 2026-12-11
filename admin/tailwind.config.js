/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        navy: '#15214B',
        deep: '#12184E',
        midnight: '#121452',
        gold: '#FFC634',
        surface: 'var(--cms-surface)',
        canvas: 'var(--cms-canvas)',
        raised: 'var(--cms-raised)',
        border: 'var(--cms-border)',
        ink: 'var(--cms-ink)',
        muted: 'var(--cms-muted)',
      },
      fontFamily: {
        sans: ['Poppins', 'system-ui', 'sans-serif'],
        display: ['"Asap Condensed"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
