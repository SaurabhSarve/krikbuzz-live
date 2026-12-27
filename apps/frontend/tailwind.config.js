/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#050a14",
          900: "#0b1220",
          850: "#0f172a",
          800: "#141f36",
          700: "#1e2d4a",
          600: "#2b3f66",
        },
        emerald: {
          400: "#34d399",
          500: "#10b981",
          600: "#059669",
          700: "#047857",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      boxShadow: {
        broadcast: "0 12px 36px -12px rgba(2, 6, 23, 0.75)",
        emeraldGlow: "0 0 24px -6px rgba(16, 185, 129, 0.35)",
      },
    },
  },
  plugins: [],
};
