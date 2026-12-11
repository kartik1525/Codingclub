const semanticColor = (name) =>
  `color-mix(in srgb, var(--bbs-${name}) calc(<alpha-value> * 100%), transparent)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    screens: {
      sm: '40rem',
      md: '48rem',
      lg: '64rem',
      xl: '80rem',
      '2xl': '96rem',
    },
    extend: {
      colors: {
        'bbs-bg': semanticColor('bg'),
        'bbs-surface': semanticColor('surface'),
        'bbs-raised': semanticColor('raised'),
        'bbs-hover': semanticColor('hover'),
        'bbs-border': semanticColor('border'),
        'bbs-border-light': semanticColor('border-light'),
        'bbs-border-focus': semanticColor('border-focus'),
        'bbs-text': semanticColor('text'),
        'bbs-muted': semanticColor('muted'),
        'bbs-dim': semanticColor('dim'),
        'bbs-accent': semanticColor('accent'),
        'bbs-accent-hover': semanticColor('accent-hover'),
        'bbs-accent-light': semanticColor('accent-light'),
        'bbs-accent-dim': semanticColor('accent-dim'),
        'bbs-on-accent': semanticColor('on-accent'),
      },
      fontFamily: {
        sans: ['var(--font-ui)'],
        display: ['var(--font-display)'],
        mono: ['var(--font-mono)'],
      },
      maxWidth: {
        container: 'var(--container-width)',
      },
    },
  },
  plugins: [],
};
