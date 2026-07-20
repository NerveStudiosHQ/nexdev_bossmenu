/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx,js,jsx}'],
  theme: {
    extend: {
      colors: {
        // The monochrome accent (formerly hard "white") is driven by a CSS
        // variable so server owners can recolor it via Config.UI.AccentColor.
        // Every text-white / bg-white / border-white/[x] utility follows this.
        white: 'rgb(var(--ox-accent-rgb, 255 255 255) / <alpha-value>)',
        // Readable foreground that sits ON an accent fill (primary buttons,
        // badges). Black for light accents, white for dark — computed at runtime.
        'accent-fg': 'rgb(var(--ox-accent-fg, 9 9 11) / <alpha-value>)',
        // Neutral grays remapped onto the Mantine dark scale so text-zinc-*
        // utilities pick up the shared nexdev palette.
        zinc: {
          100: '#e4e5e8',
          200: '#c1c2c5',
          300: '#c1c2c5',
          400: '#909296',
          500: '#6b6e75',
          600: '#5c5f66',
          700: '#373a40',
          800: '#2c2e33',
          900: '#1a1b1e',
        },
        ox: {
          bg: '#141517',
          surface: '#1a1b1e',
          card: '#25262b',
          elevated: '#2c2e33',
          hover: '#2c2e33',
          active: '#373a40',
          // Solid Mantine borders — no alpha washes.
          border: '#2c2e33',
          'border-light': '#373a40',
          'border-bright': '#5c5f66',
          dim: '#909296',
          muted: '#909296',
          subtle: '#c1c2c5',
          text: '#c1c2c5',
          // "bright" = the accent itself (headings / key labels theme with it).
          bright: 'rgb(var(--ox-accent-rgb, 255 255 255) / <alpha-value>)',
          accent: 'rgb(var(--ox-accent-rgb, 255 255 255) / <alpha-value>)',
          'accent-dim': '#25262b',
          'accent-glow': '#373a40',
          danger: '#f87171',
          'danger-dim': '#2b1d1f',
          'danger-glow': '#6e3a3e',
          success: '#4ade80',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        ox: '8px',
        'ox-lg': '12px',
        'ox-sm': '6px',
      },
      boxShadow: {
        panel: '0 20px 60px rgba(0,0,0,0.65)',
        modal: '0 20px 60px rgba(0,0,0,0.65)',
        card: '0 1px 3px rgba(0,0,0,0.35)',
        'card-hover': '0 14px 30px -16px rgba(0,0,0,0.70)',
      },
      keyframes: {
        'fade-in':    { from: { opacity: '0' }, to: { opacity: '1' } },
        'slide-up':   { from: { opacity: '0', transform: 'translateY(12px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        'scale-in':   { from: { opacity: '0', transform: 'scale(0.94)' }, to: { opacity: '1', transform: 'scale(1)' } },
        'float':      { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-4px)' } },
      },
      animation: {
        'fade-in':   'fade-in 0.18s ease-out',
        'slide-up':  'slide-up 0.30s cubic-bezier(0.16, 1, 0.3, 1)',
        'scale-in':  'scale-in 0.26s cubic-bezier(0.16, 1, 0.3, 1)',
        'float':     'float 3s ease-in-out infinite',
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
};
