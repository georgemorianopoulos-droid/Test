/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ib: {
          blue: '#003DA5',
          lightblue: '#0066CC',
          gold: '#C8A83C',
        },
      },
    },
  },
  plugins: [],
}
