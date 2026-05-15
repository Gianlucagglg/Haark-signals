/** @type {import('tailwindcss').Config} */
module.exports = {
  mode: "jit",
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx,html}"],
  theme: {
    extend: {
      colors: {
        haark: {
          blue: "#192A56",
          "blue-soft": "#243A77",
          yellow: "#FFB600",
          "yellow-soft": "#FFD062",
          ink: "#1A1F2E",
          slate: "#4A5468",
          mist: "#8A93A6",
          line: "#E5E8EF",
          panel: "#F7F8FB",
        },
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "system-ui",
          "Segoe UI",
          "Helvetica",
          "Arial",
          "sans-serif",
        ],
      },
      boxShadow: {
        panel: "0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.06)",
        card: "0 1px 2px rgba(15, 23, 42, 0.04)",
      },
      borderRadius: {
        panel: "14px",
      },
    },
  },
  plugins: [],
};
