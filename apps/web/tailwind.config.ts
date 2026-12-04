import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["selector", '[data-theme="dark"]'],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // Every admin colour is a theme token (see globals.css), so light and dark mode share one set of class names.
      colors: {
        bg: { DEFAULT: "rgb(var(--c-bg) / <alpha-value>)", panel: "rgb(var(--c-panel) / <alpha-value>)", raised: "rgb(var(--c-raised) / <alpha-value>)" },
        border: { DEFAULT: "rgb(var(--c-border) / <alpha-value>)", subtle: "rgb(var(--c-border-subtle) / <alpha-value>)" },
        accent: {
          cyan: "rgb(var(--c-cyan) / <alpha-value>)",
          cyanDim: "rgb(var(--c-cyan-dim) / <alpha-value>)",
          purple: "rgb(var(--c-purple) / <alpha-value>)",
          purpleDim: "rgb(var(--c-purple-dim) / <alpha-value>)",
        },
        text: { DEFAULT: "rgb(var(--c-text) / <alpha-value>)", dim: "rgb(var(--c-text-dim) / <alpha-value>)", faint: "rgb(var(--c-text-faint) / <alpha-value>)" },
        status: {
          success: "rgb(var(--c-success) / <alpha-value>)",
          warning: "rgb(var(--c-warning) / <alpha-value>)",
          danger: "rgb(var(--c-danger) / <alpha-value>)",
          info: "rgb(var(--c-info) / <alpha-value>)",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.25rem",
      },
      boxShadow: {
        panel: "var(--shadow-panel)",
        glow: "0 0 0 1px rgb(var(--c-cyan) / 0.15), 0 0 24px -4px rgb(var(--c-cyan) / 0.25)",
      },
    },
  },
  plugins: [],
};

export default config;
