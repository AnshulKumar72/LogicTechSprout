/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#0B8175',
          dark: '#11766A',
          deep: '#1C2A3A',
          accent: '#16A394',
          lavender: '#F5EDDC',
          border: '#E9E2D6',
          ink: '#151821',
          muted: '#71717A',
          success: '#16856E',
          warning: '#F59E0B',
          danger: '#DC2626',
          info: '#2563EB',
        },
        violet: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
          300: '#5EEAD4',
          400: '#2DD4BF',
          500: '#14B8A6',
          600: '#0D9488',
          700: '#0F766E',
          800: '#115E59',
          900: '#134E4A',
          950: '#042F2E',
        },
      },
      boxShadow: {
        card: '0 12px 32px rgba(37, 45, 54, 0.07)',
        soft: '0 18px 50px rgba(28, 42, 58, 0.17)',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
