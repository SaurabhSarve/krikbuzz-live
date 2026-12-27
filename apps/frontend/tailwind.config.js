/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#070b14",
          900: "#0d1322",
          850: "#11192c",
          800: "#162038",
          700: "#1f2d4a",
          600: "#2e4166",
        },
        accent: {
          DEFAULT: "#16e07a",
          hover: "#34e88c",
          muted: "#0f2e24",
        },
        live: {
          DEFAULT: "#ef4444",
          soft: "#361419",
        },
        cyan: {
          400: "#22d3ee",
          500: "#06b6d4",
        },
        emerald: {
          400: "#34d399",
          500: "#10b981",
          600: "#059669",
          700: "#047857",
        },
      },
      fontFamily: {
        display: ["Outfit", "Inter", "system-ui", "sans-serif"],
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 8px 28px -12px rgba(2, 6, 23, 0.72)",
        cardHover: "0 14px 36px -12px rgba(2, 6, 23, 0.85)",
        accentBtn: "0 6px 20px -6px rgba(22, 224, 122, 0.45)",
      },
      borderRadius: {
        card: "1rem",
        control: "0.75rem",
      },
      keyframes: {
        scoreFlash: {
          "0%": { transform: "scale(1.06)", color: "#16e07a" },
          "100%": { transform: "scale(1)", color: "#ffffff" },
        },
        liveDot: {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.45", transform: "scale(0.85)" },
        },
      },
      animation: {
        scoreFlash: "scoreFlash 380ms cubic-bezier(0.22, 1, 0.36, 1)",
        liveDot: "liveDot 1.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
