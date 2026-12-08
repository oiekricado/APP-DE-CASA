const path = require('node:path');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    path.join(__dirname, 'web/index.html'),
    path.join(__dirname, 'web/src/**/*.{ts,tsx}'),
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FDFBF7',
          100: '#FAF5EC',
          200: '#F3E9DB',
          300: '#EADCC8',
        },
        ink: '#26231F',
        muted: '#7C7468',
        line: '#ECE2D4',
        brand: {
          50: '#EFF6F2',
          100: '#DDEDE4',
          200: '#BFDCCE',
          300: '#93C3AF',
          400: '#5FA68C',
          500: '#2F6B58',
          600: '#27594A',
          700: '#20483C',
          800: '#193A31',
          900: '#132E27',
        },
        clay: {
          100: '#F8E7DE',
          300: '#E3AE92',
          400: '#D98A66',
          500: '#C2643F',
          600: '#A85333',
        },
        amber: {
          100: '#FCF0D9',
          400: '#F0B85A',
          500: '#E8A33D',
          600: '#C9862A',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(38,35,31,0.04), 0 12px 32px -18px rgba(38,35,31,0.22)',
        lift: '0 2px 4px rgba(38,35,31,0.05), 0 18px 40px -20px rgba(38,35,31,0.28)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'sheet-in': {
          '0%': { opacity: '0', transform: 'translateY(24px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.35s ease-out both',
        'sheet-in': 'sheet-in 0.25s ease-out both',
      },
    },
  },
  plugins: [],
};
