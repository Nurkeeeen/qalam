/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#16202e", soft: "#475467", mute: "#667085" },
        brand: {
          50: "#ecf8f6", 100: "#d2efea", 200: "#a6ded5", 300: "#6fc6b9",
          400: "#3ba99a", 500: "#1f8a7e", 600: "#18756b", 700: "#135f57", 800: "#0f4b45", 900: "#0b3833",
        },
        sun: { DEFAULT: "#f2b544", 50: "#fff8eb", 100: "#feedc7", 600: "#c98712" },
        canvas: "#f7f8f6",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "Segoe UI", "Roboto", "sans-serif"],
        display: ["Manrope", "Inter", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(16,24,40,.04), 0 2px 8px rgba(16,24,40,.06)",
        lift: "0 4px 6px -2px rgba(16,24,40,.05), 0 12px 24px -4px rgba(16,24,40,.10)",
      },
      borderRadius: { xl: "0.875rem", "2xl": "1.25rem" },
      keyframes: {
        "fade-up": { from: { opacity: 0, transform: "translateY(6px)" }, to: { opacity: 1, transform: "none" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
      },
      animation: { "fade-up": "fade-up .25s ease-out both" },
    },
  },
  plugins: [],
};
