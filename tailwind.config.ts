import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Plus Jakarta Sans',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      colors: {
        brand: {
          DEFAULT: 'var(--brand)',
          dark: 'var(--brand-dark)',
          hover: 'var(--brand-hover)',
          soft: 'var(--brand-soft)',
          line: 'var(--brand-line)',
          ink: 'var(--brand-ink)',
        },
        background: 'var(--surface)',
        foreground: 'var(--text)',
        surface: {
          DEFAULT: 'var(--surface)',
          2: 'var(--surface-2)',
          elevated: 'var(--elevated)',
        },
        ink: {
          DEFAULT: 'var(--ink)',
          2: 'var(--ink-2)',
        },
        muted: {
          DEFAULT: 'var(--surface-2)',
          foreground: 'var(--muted)',
        },
        border: 'var(--line)',
        input: 'var(--line-strong)',
        ring: 'var(--brand)',
        card: {
          DEFAULT: 'var(--card-bg)',
          foreground: 'var(--text)',
        },
        popover: {
          DEFAULT: 'var(--elevated)',
          foreground: 'var(--text)',
        },
        primary: {
          DEFAULT: 'var(--brand)',
          foreground: 'var(--on-brand)',
        },
        secondary: {
          DEFAULT: 'var(--surface-2)',
          foreground: 'var(--ink)',
        },
        destructive: {
          DEFAULT: 'var(--danger)',
          foreground: '#ffffff',
        },
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: '10px',
        lg: 'var(--radius)',
        xl: 'var(--radius-lg)',
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        DEFAULT: 'var(--shadow)',
        lg: 'var(--shadow-lg)',
      },
    },
  },
  plugins: [animate],
};

export default config;
