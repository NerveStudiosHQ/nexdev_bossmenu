/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx,js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          0:   '#000000',
          50:  '#0a0a0a',
          100: '#141414',
          200: '#1f1f1f',
          300: '#2a2a2a',
          400: '#3a3a3a',
          500: '#5a5a5a',
          600: '#8a8a8a',
          700: '#b5b5b5',
          800: '#dadada',
          900: '#f5f5f5',
          1000: '#ffffff',
        },
      },
      fontFamily: {
        sans:    ['Inter', 'system-ui', 'sans-serif'],
        display: ['Inter', 'system-ui', 'sans-serif'],
        mono:    ['Inter', 'system-ui', 'sans-serif'],
      },
      letterSpacing: {
        tightest: '0',
        tighter:  '0',
        tight:    '0',
        normal:   '0',
        wide:     '0',
        wider:    '0',
        widest:   '0',
      },
      boxShadow: {
        panel: '0 30px 80px -20px rgba(0,0,0,0.85), 0 0 0 1px rgba(255,255,255,0.06)',
      },
      keyframes: {
        'fade-in':   { from: { opacity: 0, transform: 'scale(0.96)' }, to:   { opacity: 1, transform: 'scale(1)' } },
        'fade-out':  { from: { opacity: 1, transform: 'scale(1)' },    to:   { opacity: 0, transform: 'scale(0.96)' } },
        'pulse-bar': { '0%,100%': { opacity: 0.6 }, '50%': { opacity: 1 } },
      },
      animation: {
        'fade-in':   'fade-in 180ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        'fade-out':  'fade-out 180ms cubic-bezier(0.4, 0, 0.6, 1) forwards',
        'pulse-bar': 'pulse-bar 1.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
