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
        /* shadcn semantic tokens — reference CSS variables */
        background: "var(--background)",
        foreground: "var(--foreground)",
        card: { DEFAULT: "var(--card)", foreground: "var(--card-foreground)" },
        popover: { DEFAULT: "var(--popover)", foreground: "var(--popover-foreground)" },
        primary: { DEFAULT: "var(--primary)", foreground: "var(--primary-foreground)" },
        secondary: { DEFAULT: "var(--secondary)", foreground: "var(--secondary-foreground)" },
        muted: { DEFAULT: "var(--muted)", foreground: "var(--muted-foreground)" },
        accent: { DEFAULT: "var(--accent)", foreground: "var(--accent-foreground)" },
        destructive: { DEFAULT: "var(--destructive)", foreground: "var(--destructive-foreground)" },
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",

        poe: {
          base:            "#050303",
          raised:          "#120908",
          overlay:         "#1e0f0c",
          border:          "#3a2118",
          "border-subtle": "#24130f",

          text:     "#f4dfc7",
          muted:    "#b39b8f",
          rust:     "#8f6250",
          disabled: "#5a4740",

          gold:           "#ff5a2e",
          "gold-bright":  "#ffb066",
          "gold-dim":     "#b82f1b",
          "gold-surface": "#30110b",

          crimson:           "#9f1f14",
          "crimson-bright":  "#ff3d22",
          "crimson-surface": "#2a0806",

          teal:           "#d67839",
          "teal-surface": "#2a1408",
        },
        // Legacy aliases — kept during migration
        ink:     "#050303",
        ember:   "#ff5a2e",
        steel:   "#b39b8f",
        verdant: "#d67839",
      },
      letterSpacing: {
        "poe-wide":   "0.08em",
        "poe-wider":  "0.14em",
        "poe-widest": "0.18em",
      },
      boxShadow: {
        "poe-sm":   "0 1px 3px rgba(0,0,0,0.6)",
        "poe-md":   "0 4px 12px rgba(0,0,0,0.72), 0 0 0 1px rgba(255,90,46,0.08)",
        "poe-lg":   "0 8px 32px rgba(0,0,0,0.82), 0 0 0 1px rgba(255,90,46,0.1)",
        "poe-gold": "0 0 24px rgba(255,90,46,0.2)",
      },
    },
  },
  plugins: [],
};

export default config;
