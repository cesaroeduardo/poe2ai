import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    fontFamily: {
      sans: ["var(--font-geist)", "Arial", "Helvetica", "sans-serif"],
      heading: ["var(--font-geist)", "Arial", "Helvetica", "sans-serif"],
      logo: ["var(--font-logo)", "Georgia", "serif"],
      poe: ["var(--font-geist)", "Arial", "Helvetica", "sans-serif"],
    },
    extend: {
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      colors: {
        /* shadcn + TUFFUI semantic tokens — RGB channels allow Tailwind v3 alpha modifiers */
        background: "var(--background)",
        foreground: "rgb(var(--foreground-rgb) / <alpha-value>)",
        card: { DEFAULT: "var(--card)", foreground: "var(--card-foreground)" },
        surface: {
          DEFAULT: "rgb(var(--surface-rgb) / <alpha-value>)",
          inset: "rgb(var(--surface-inset-rgb) / <alpha-value>)",
          raised: "rgb(var(--surface-raised-rgb) / <alpha-value>)",
        },
        brand: {
          DEFAULT: "rgb(var(--brand-rgb) / <alpha-value>)",
          foreground: "var(--brand-foreground)",
        },
        positive: "rgb(var(--positive-rgb) / <alpha-value>)",
        negative: "rgb(var(--negative-rgb) / <alpha-value>)",
        warning: "rgb(var(--warning-rgb) / <alpha-value>)",
        popover: { DEFAULT: "var(--popover)", foreground: "var(--popover-foreground)" },
        primary: { DEFAULT: "var(--primary)", foreground: "var(--primary-foreground)" },
        secondary: { DEFAULT: "var(--secondary)", foreground: "var(--secondary-foreground)" },
        muted: {
          DEFAULT: "var(--muted)",
          foreground: "rgb(var(--muted-foreground-rgb) / <alpha-value>)",
        },
        accent: { DEFAULT: "var(--accent)", foreground: "var(--accent-foreground)" },
        destructive: { DEFAULT: "var(--destructive)", foreground: "var(--destructive-foreground)" },
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",

        poe: {
          base:            "#0c0c0c",
          raised:          "#191919",
          overlay:         "#121212",
          border:          "rgba(255,255,255,0.08)",
          "border-subtle": "rgba(255,255,255,0.05)",

          text:     "#f5f5f5",
          muted:    "#a1a1aa",
          rust:     "#71717a",
          disabled: "#52525b",

          gold:           "#ffffff",
          "gold-bright":  "#e4e4e7",
          "gold-dim":     "#d4d4d8",
          "gold-surface": "#252525",

          crimson:           "#ff453a",
          "crimson-bright":  "#ff6961",
          "crimson-surface": "rgba(255,69,58,0.15)",

          teal:           "#30d158",
          "teal-surface": "rgba(48,209,88,0.15)",
        },
        // Legacy aliases — kept during migration
        ink:     "#09090b",
        ember:   "#ffffff",
        steel:   "#a1a1aa",
        verdant: "#34d399",
      },
      letterSpacing: {
        "poe-wide":   "0.02em",
        "poe-wider":  "0.04em",
        "poe-widest": "0.06em",
      },
      boxShadow: {
        "poe-sm":   "0 2px 8px rgba(0,0,0,0.45)",
        "poe-md":   "0 8px 28px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.04)",
        "poe-lg":   "0 16px 48px rgba(0,0,0,0.68), inset 0 1px 0 rgba(255,255,255,0.06)",
        "poe-gold": "0 0 28px rgba(255,255,255,0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
