/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Higgsfield-like near-black surface palette
        ink: {
          950: '#08080a',
          900: '#0c0c0f',
          850: '#121216',
          800: '#17171c',
          700: '#1f1f26',
          600: '#2a2a33',
          500: '#3a3a45',
        },
        accent: {
          DEFAULT: '#ffffff',
          muted: '#a1a1aa',
        },
        brand: {
          // subtle electric accent used sparingly (CTAs, focus)
          DEFAULT: '#6e56cf',
          glow: '#8b6ff0',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.25rem',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.5s ease-out both',
        shimmer: 'shimmer 1.6s infinite',
      },
    },
  },
  plugins: [],
};
