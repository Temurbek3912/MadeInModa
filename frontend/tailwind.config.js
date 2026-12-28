/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        moda: {
          black:    '#0A0A0A',
          white:    '#FAFAFA',
          gray:     '#707070',
          'gray-light': '#F5F5F5',
          'gray-border': '#E8E8E8',
          rose:     '#C4647A',
          'rose-light': '#F0D4DC',
          'rose-dark': '#7A3348',
          'rose-fill': '#9C4058',
          gold:     '#B8964A',
          'gold-light': '#F0E0B8',
          'gold-fill': '#7D6329',
        },
      },
      fontFamily: {
        sans:  ['var(--font-sans)', 'Helvetica Neue', 'Arial', 'sans-serif'],
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
      },
      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '1rem', letterSpacing: '0.1em' }],
        xs:    ['0.75rem',  { lineHeight: '1.2rem', letterSpacing: '0.05em' }],
      },
      spacing: {
        '18': '4.5rem',
        '22': '5.5rem',
        '88': '22rem',
        '100': '25rem',
        '128': '32rem',
      },
      transitionTimingFunction: {
        'moda': 'cubic-bezier(0.25, 0.1, 0.25, 1)',
      },
      animation: {
        'fade-up':    'fadeUp 0.6s cubic-bezier(0.25, 0.1, 0.25, 1) forwards',
        'fade-in':    'fadeIn 0.4s ease forwards',
        'slide-in':   'slideIn 0.4s cubic-bezier(0.25, 0.1, 0.25, 1) forwards',
        'ticker':     'ticker 30s linear infinite',
      },
      keyframes: {
        fadeUp:   { from: { opacity: '0', transform: 'translateY(16px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        fadeIn:   { from: { opacity: '0' }, to: { opacity: '1' } },
        slideIn:  { from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } },
        ticker:   { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(-50%)' } },
      },
      aspectRatio: {
        '3/4':  '3 / 4',
        '4/5':  '4 / 5',
        '2/3':  '2 / 3',
      },
    },
  },
  plugins: [],
}
