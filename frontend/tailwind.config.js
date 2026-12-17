/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Geist',
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'ui-sans-serif',
          'system-ui',
          'sans-serif',
        ],
        mono: [
          'Geist Mono',
          'JetBrains Mono',
          'ui-monospace',
          'SFMono-Regular',
          'monospace',
        ],
      },
      colors: {
        dm: {
          bg: 'rgb(var(--dm-bg) / <alpha-value>)',
          surface: 'rgb(var(--dm-surface) / <alpha-value>)',
          elevated: 'rgb(var(--dm-elevated) / <alpha-value>)',
          sidebar: 'rgb(var(--dm-sidebar) / <alpha-value>)',
          canvas: 'rgb(var(--dm-canvas) / <alpha-value>)',
          muted: 'rgb(var(--dm-muted) / <alpha-value>)',
          hover: 'rgb(var(--dm-hover) / <alpha-value>)',
          border: 'rgb(var(--dm-border) / <alpha-value>)',
          'border-strong': 'rgb(var(--dm-border-strong) / <alpha-value>)',
          text: 'rgb(var(--dm-text) / <alpha-value>)',
          secondary: 'rgb(var(--dm-secondary) / <alpha-value>)',
          subtext: 'rgb(var(--dm-subtext) / <alpha-value>)',
          accent: 'rgb(var(--dm-accent) / <alpha-value>)',
          'accent-fg': 'rgb(var(--dm-accent-fg) / <alpha-value>)',
          brand: 'rgb(var(--dm-brand) / <alpha-value>)',
          'brand-fg': 'rgb(var(--dm-brand-fg) / <alpha-value>)',
          success: 'rgb(var(--dm-success) / <alpha-value>)',
          warning: 'rgb(var(--dm-warning) / <alpha-value>)',
          danger: 'rgb(var(--dm-danger) / <alpha-value>)',
          info: 'rgb(var(--dm-info) / <alpha-value>)',
        },
      },
    },
  },
  plugins: [],
};
