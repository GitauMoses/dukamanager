import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        // Warm light surface (not pure white)
        bone: {
          50: "#f8f4ea",
          100: "#f1ebd8",
          200: "#e6decb",
          300: "#d4cab0",
        },
        // Near-black with green undertone
        ink: {
          50: "#e7ebe7",
          400: "#5b6862",
          500: "#3a463f",
          700: "#1a221d",
          800: "#10160f",
          900: "#0a0f0a",
        },
        // Signature accent — electric lime
        lime: {
          DEFAULT: "#d4f227",
          400: "#dff558",
          500: "#d4f227",
          600: "#b5d319",
          700: "#8ba80c",
        },
        // Warm terracotta — primary accent (replaces lime)
        terra: {
          50:  "#fef2ed",
          100: "#fce4d8",
          200: "#f5c4a8",
          300: "#ea9570",
          400: "#e0622d",
          500: "#c94f1e",
          600: "#a83e15",
          700: "#7f2d0e",
        },
        // Legacy clay alias
        clay: {
          400: "#d97a52",
          500: "#c7522a",
          600: "#a13e1d",
        },
        // Kenyan forest green
        forest: {
          400: "#40916c",
          500: "#2d6a4f",
          600: "#1b4332",
        },
      },
      letterSpacing: {
        tightest: "-0.04em",
      },
      keyframes: {
        scan: { "0%, 100%": { top: "4px" }, "50%": { top: "calc(100% - 4px)" } },
      },
      animation: {
        scan: "scan 2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
