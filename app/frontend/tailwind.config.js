/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1d2433",
        brand: { 50: "#eef6f5", 100: "#d5ebe8", 500: "#1f8a7e", 600: "#18756b", 700: "#135f57" },
        sun: "#f2b544",
      },
      fontFamily: { sans: ["Inter", "system-ui", "Segoe UI", "Roboto", "sans-serif"] },
    },
  },
  plugins: [],
};
