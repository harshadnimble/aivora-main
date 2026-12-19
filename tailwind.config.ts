import type { Config } from "tailwindcss";
import type { PluginAPI } from "tailwindcss/types/config";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        sidebar: "#141618",
        surface: {
          DEFAULT: "#202326",
          hover: "#282B2E",
        },
        aivora: {
          bg: "#17191B",
          sidebar: "#141618",
          card: "#202326",
          hover: "#282B2E",
          border: "#303336",
          accent: "#D9F238",
          success: "#35C98A",
          error: "#F16C6C",
        },
        card: {
          DEFAULT: "var(--card)",
          foreground: "var(--card-foreground)",
        },
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--primary-foreground)",
        },
        secondary: {
          DEFAULT: "var(--secondary)",
          foreground: "var(--secondary-foreground)",
        },
        muted: {
          DEFAULT: "var(--muted-bg)",
          foreground: "var(--muted-foreground)",
        },
        accent: {
          DEFAULT: "var(--accent-bg)",
          foreground: "var(--accent-foreground)",
        },
        destructive: {
          DEFAULT: "var(--destructive)",
          foreground: "var(--destructive-foreground)",
        },
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
      },
      borderRadius: {
        "4xl": "2rem",
      },
      boxShadow: {
        "2xs": "0 1px 1px rgba(28, 26, 22, 0.03)",
        xs: "0 1px 2px rgba(28, 26, 22, 0.05)",
        "elevated-lg":
          "0 4px 12px rgba(28, 26, 22, 0.05), 0 24px 48px -18px rgba(28, 26, 22, 0.16)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Inter", "system-ui", "sans-serif"],
        display: ["var(--font-sans)", "Inter", "system-ui", "sans-serif"],
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        "blob-spin": {
          "0%": { transform: "rotate(0deg) scale(1)" },
          "50%": { transform: "rotate(180deg) scale(1.15)" },
          "100%": { transform: "rotate(360deg) scale(1)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.5s cubic-bezier(0.16, 1, 0.3, 1) both",
        "fade-in": "fade-in 0.6s ease both",
        shimmer: "shimmer 1.5s infinite",
        "blob-spin": "blob-spin 18s linear infinite",
      },
    },
  },
  plugins: [
    function ({ addVariant }: PluginAPI) {
      addVariant("data-pressed", '&[data-state="on"], &[data-pressed]');
    },
  ],
};

export default config;
