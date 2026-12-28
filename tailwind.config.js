/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          'Inter',
          'system-ui',
          'sans-serif'
        ],
        mono: ['"Fira Code"', 'monospace']
      },
      colors: {
        // From css/tokens.css. A DEFAULT keeps Tailwind's shades of that name.
        page: 'var(--page)',
        card: 'var(--card)',
        fill: 'var(--fill)',
        seg: 'var(--seg)',
        sheet: 'var(--sheet)',
        ink: 'var(--ink)',
        sub: 'var(--sub)',
        faint: 'var(--faint)',
        tint: 'var(--tint)',
        primary: 'var(--primary)',
        'on-primary': 'var(--on-primary)',
        orange: { DEFAULT: 'var(--orange)', bg: 'var(--orange-bg)' },
        green: { DEFAULT: 'var(--green)', bg: 'var(--green-bg)' },
        rose: { DEFAULT: 'var(--rose)', bg: 'var(--rose-bg)' },
        off: { DEFAULT: 'var(--off)', ink: 'var(--off-ink)' },
        optional: 'var(--optional)',
        blue: { DEFAULT: 'var(--blue)' },
        sep: 'var(--sep)',
        glass: 'var(--glass)',
        volt: {
          DEFAULT: '#38bdf8',
          400: '#7dd3fc',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          glow: 'rgba(56, 189, 248, 0.25)'
        },
        slate: {
          850: '#131c2e',
          925: '#0b1120',
          950: '#060a12'
        }
      }
    }
  },
  plugins: []
};
