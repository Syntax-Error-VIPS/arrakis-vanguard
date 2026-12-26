/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: '#120E0B',
        espresso: '#241812',
        sandstone: {
          light: '#C58B58',
          DEFAULT: '#9B683C',
          dark: '#B88252',
        },
        obsidian: '#120E0B',
        espresso: '#241812',
        ochre: '#B88252',
        amber: {
          600: '#E07A2C',
          700: '#E86321',
        },
        cream: '#F5E6D3',
      },
    },
  },
  plugins: [],
}
