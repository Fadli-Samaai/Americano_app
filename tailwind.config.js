import plugin from 'tailwindcss/plugin';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Canvas
        'ios-bg':       '#05070B',
        // Glass surfaces (reference values — actual glass uses bg-white/opacity)
        'ios-card':     '#1C1C1E',
        'ios-surface':  '#2C2C2E',
        'ios-elevated': '#3A3A3C',
        // System accents
        'ios-blue':     '#0A84FF',
        'ios-green':    '#30D158',
        'ios-red':      '#FF453A',
        'ios-orange':   '#FF9F0A',
        'ios-yellow':   '#FFD60A',
        // Labels
        'ios-l1':       '#FFFFFF',
        'ios-l2':       '#8E8E93',
        'ios-l3':       '#636366',
        'ios-l4':       '#48484A',
      },
      borderColor: {
        'ios-sep': 'rgba(255,255,255,0.08)',
      },
      backdropSaturate: {
        150: '1.5',
        180: '1.8',
      },
    },
  },
  plugins: [
    plugin(({ addUtilities }) => {
      addUtilities({
        // ── Liquid Glass surfaces ──────────────────────────────────────────
        '.glass-card': {
          background:       'rgba(255,255,255,0.06)',
          backdropFilter:   'blur(40px) saturate(1.5)',
          WebkitBackdropFilter: 'blur(40px) saturate(1.5)',
          border:           '1px solid rgba(255,255,255,0.12)',
          borderRadius:     '24px',
          boxShadow:        'inset 0 1px 0 0 rgba(255,255,255,0.22), 0 12px 32px -8px rgba(0,0,0,0.6)',
        },
        '.glass-pill': {
          background:       'rgba(255,255,255,0.10)',
          backdropFilter:   'blur(24px) saturate(1.8)',
          WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
          border:           '1px solid rgba(255,255,255,0.18)',
          borderRadius:     '9999px',
          boxShadow:        'inset 0 1px 0 0 rgba(255,255,255,0.32), 0 8px 20px rgba(0,0,0,0.35)',
        },
        '.glass-btn-primary': {
          background:       'rgba(10,132,255,0.85)',
          backdropFilter:   'blur(24px) saturate(1.8)',
          WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
          border:           '1px solid rgba(255,255,255,0.25)',
          borderRadius:     '9999px',
          boxShadow:        'inset 0 1px 0 0 rgba(255,255,255,0.45), 0 8px 24px -4px rgba(10,132,255,0.45)',
        },
        '.glass-btn-green': {
          background:       'rgba(48,209,88,0.85)',
          backdropFilter:   'blur(24px) saturate(1.8)',
          WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
          border:           '1px solid rgba(255,255,255,0.25)',
          borderRadius:     '9999px',
          boxShadow:        'inset 0 1px 0 0 rgba(255,255,255,0.45), 0 8px 24px -4px rgba(48,209,88,0.4)',
        },
        '.glass-nav': {
          background:       'rgba(255,255,255,0.08)',
          backdropFilter:   'blur(40px) saturate(1.8)',
          WebkitBackdropFilter: 'blur(40px) saturate(1.8)',
          border:           '1px solid rgba(255,255,255,0.16)',
          borderRadius:     '9999px',
          boxShadow:        'inset 0 1px 0 0 rgba(255,255,255,0.25), 0 16px 40px rgba(0,0,0,0.6)',
        },
        // ── Safe area / nav clearance ─────────────────────────────────────
        '.pb-nav': {
          paddingBottom: 'max(7rem, calc(5rem + env(safe-area-inset-bottom)))',
        },
        '.pb-safe': {
          paddingBottom: 'env(safe-area-inset-bottom)',
        },
        // ── Typography ────────────────────────────────────────────────────
        '.font-tabular': {
          fontVariantNumeric: 'tabular-nums',
        },
      });
    }),
  ],
};
