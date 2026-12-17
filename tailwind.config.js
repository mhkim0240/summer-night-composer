/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        night: {
          950: '#070b16',
          900: '#0c1224',
          800: '#151c34',
          700: '#222b4a',
          600: '#31406a',
        },
        amber: {
          200: '#ffe6b8',
          300: '#f3c98a',
          400: '#e2a84e',
          500: '#c8882e',
        },
        moon: {
          100: '#f4f7ff',
          200: '#d5def8',
          300: '#a9b8e6',
          400: '#7e91cf',
        },
      },
      boxShadow: {
        glow: '0 0 24px rgba(226, 168, 78, 0.25)',
      },
    },
  },
  plugins: [],
};
