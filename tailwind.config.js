import plugin from 'tailwindcss/plugin';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // OLED surfaces
        'ios-bg':       '#000000',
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
    },
  },
  plugins: [
    plugin(({ addUtilities }) => {
      addUtilities({
        '.pb-safe': {
          paddingBottom: 'env(safe-area-inset-bottom)',
        },
        '.pb-safe-or-3': {
          paddingBottom: 'max(env(safe-area-inset-bottom), 0.75rem)',
        },
        '.font-tabular': {
          fontVariantNumeric: 'tabular-nums',
        },
      });
    }),
  ],
};
