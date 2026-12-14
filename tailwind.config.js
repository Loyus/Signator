/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./App.tsx"
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        neighbor: ['neighbor', 'Inter', 'sans-serif'], 
        fractul: ['fractul-variable', 'sans-serif'],
      },
      colors: {
        primary: '#007AFF',
        'primary-dark': '#005ecb',
        surface: '#F5F5F7',
      },
      perspective: {
        '1000': '1000px',
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-out',
        'pop': 'pop 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        'wiggle': 'wiggle 0.4s ease-in-out',
        'shake': 'shake 0.5s cubic-bezier(.36,.07,.19,.97) both',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pop: {
          '0%': { transform: 'scale(0.95)' },
          '100%': { transform: 'scale(1)' },
        },
        wiggle: {
          '0%, 100%': { transform: 'rotate(0deg)' },
          '25%': { transform: 'rotate(-8deg)' },
          '75%': { transform: 'rotate(8deg)' },
        },
        shake: {
          '0%, 100%': { transform: 'translate(0, 0)' },
          '10%, 90%': { transform: 'translate(-1px, 0)' },
          '20%, 80%': { transform: 'translate(1px, 0)' },
          '30%, 50%, 70%': { transform: 'translate(-3px, 0)' },
          '40%, 60%': { transform: 'translate(3px, 0)' },
        }
      }
    },
  },
  plugins: [],
}