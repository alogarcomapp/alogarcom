/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './App.tsx',
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './hooks/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        primary: '#0F6E56',
        'primary-dark': '#085041',
        'primary-light': '#E1F5EE',
        accent: '#EF9F27',
        'accent-light': '#FAEEDA',
      },
    },
  },
  plugins: [],
};
