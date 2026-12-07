import type { Config } from 'tailwindcss';
import tailwindcssAnimate from 'tailwindcss-animate';

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: {
      center: true,
      padding: {
        DEFAULT: '1.25rem',
        sm: '1.5rem',
        lg: '2rem',
        xl: '2.5rem',
      },
      screens: {
        '2xl': '1320px',
      },
    },
    extend: {
      colors: {
        // Industrial Maintenance Intelligence Bureau Canonical Palette
        ink: {
          DEFAULT: '#0C0D0B',
          soft: '#161815',
          deep: '#060705',
        },
        graphite: {
          DEFAULT: '#161815',
          light: '#232722',
          border: '#2E332D',
        },
        bone: {
          DEFAULT: '#EDEAE2',
          canvas: '#F5F3EC',
          surface: '#FFFFFF',
          muted: '#E6E2D8',
          border: '#D8D4C8',
        },
        technical: {
          DEFAULT: '#8A8F86',
          dim: '#A1A69D',
          dark: '#545851',
          light: '#C4C8BF',
        },
        safetyAmber: {
          DEFAULT: '#FFB000',
          hover: '#E59E00',
          dark: '#996A00',
          soft: 'rgba(255, 176, 0, 0.12)',
          border: '#CC8D00',
        },
        signalGreen: {
          DEFAULT: '#4ADE80',
          hover: '#22C55E',
          dark: '#15803D',
          soft: 'rgba(74, 222, 128, 0.12)',
        },
        alarmRed: {
          DEFAULT: '#FF4D4D',
          hover: '#EF4444',
          dark: '#B91C1C',
          soft: 'rgba(255, 77, 77, 0.12)',
        },
        amber: {
          safety: '#FFB000',
          hover: '#E59E00',
          tint: 'rgba(255, 176, 0, 0.12)',
        },
        signal: {
          green: '#4ADE80',
          dark: '#15803D',
          tint: 'rgba(74, 222, 128, 0.12)',
        },
        alarm: {
          red: '#FF4D4D',
          dark: '#B91C1C',
          tint: 'rgba(255, 77, 77, 0.12)',
        },
        emeraldBrand: {
          DEFAULT: '#1C5D43',
          hover: '#164B36',
          soft: '#E9F3EE',
          border: '#C5DDD1',
        },
        stoneSurface: {
          canvas: '#F5F3EC',
          muted: '#E6E2D8',
          border: '#D8D4C8',
        },
        background: 'var(--bg-canvas)',
        foreground: 'var(--text-primary)',
        card: {
          DEFAULT: 'var(--bg-surface)',
          foreground: 'var(--text-primary)',
        },
        popover: {
          DEFAULT: 'var(--bg-surface)',
          foreground: 'var(--text-primary)',
        },
        primary: {
          DEFAULT: '#FFB000',
          foreground: '#0C0D0B',
        },
        secondary: {
          DEFAULT: 'var(--bg-muted)',
          foreground: 'var(--text-primary)',
        },
        muted: {
          DEFAULT: 'var(--bg-muted)',
          foreground: 'var(--text-muted)',
        },
        accent: {
          DEFAULT: 'var(--bg-muted)',
          foreground: 'var(--text-primary)',
        },
        destructive: {
          DEFAULT: '#FF4D4D',
          foreground: '#FFFFFF',
        },
        border: 'var(--border-subtle)',
        input: 'var(--border-strong)',
        ring: '#FFB000',
      },
      fontFamily: {
        display: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        none: '0px',
        xs: '2px',
        sm: '4px',
        DEFAULT: '4px',
        md: '6px',
        lg: '8px',
        xl: '10px',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
