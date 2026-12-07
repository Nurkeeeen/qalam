/** @type {import('tailwindcss').Config} */
// Цвета — CSS-переменные (src/index.css): одна разметка для светлой и тёмной темы.
// Палитра «фиолетовый + коралл» (решение команды, 07.12.2026): фиолетовый — творчество, коралл — акцент.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const scale = (name, steps) => Object.fromEntries(steps.map((s) => [s, v(`${name}-${s}`)]));
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: v("ink"), soft: v("ink-soft"), mute: v("ink-mute") },
        surface: v("surface"),
        canvas: v("canvas"),
        night: "#1A1033", // всегда тёмный: тосты, затемнение под модалкой, тёмные блоки
        brand: scale("brand", STEPS),
        accent: scale("accent", STEPS),
        slate: scale("slate", STEPS), // нейтральные с фиолетовым оттенком; в тёмной теме шкала инвертируется
        sun: { DEFAULT: "#F5B53F", 50: "#FFF8EB", 100: "#FEEDC7", 600: "#C98712" },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "Segoe UI", "Roboto", "sans-serif"],
        display: ["Manrope", "Inter", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgb(26 16 51 / .04), 0 2px 8px rgb(26 16 51 / .06)",
        lift: "0 4px 6px -2px rgb(26 16 51 / .05), 0 14px 28px -6px rgb(76 29 149 / .16)",
        glow: "0 8px 24px -6px rgb(124 58 237 / .45)",
      },
      borderRadius: { xl: "0.875rem", "2xl": "1.25rem" },
      keyframes: {
        "fade-up": { from: { opacity: 0, transform: "translateY(6px)" }, to: { opacity: 1, transform: "none" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
        blink: { "0%, 80%, 100%": { opacity: 0.25 }, "40%": { opacity: 1 } },
      },
      animation: { "fade-up": "fade-up .25s ease-out both", blink: "blink 1.2s infinite both" },
    },
  },
  plugins: [],
};
