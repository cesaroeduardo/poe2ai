import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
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
          base:            "#0a0804",
          raised:          "#110d0a",
          overlay:         "#1a1410",
          border:          "#2a1f14",
          "border-subtle": "#1c1510",

          text:     "#f1e4c2",
          muted:    "#9d9d9d",
          rust:     "#837053",
          disabled: "#4a4540",

          gold:           "#c8a862",
          "gold-bright":  "#e8c87a",
          "gold-dim":     "#a88842",
          "gold-surface": "#2a1f0a",

          crimson:           "#8b1a1a",
          "crimson-bright":  "#c0392b",
          "crimson-surface": "#1a0808",

          teal:           "#0f766e",
          "teal-surface": "#0a1a18",
        },
        // Legacy aliases — kept during migration
        ink:     "#0a0804",
        ember:   "#c8a862",
        steel:   "#9d9d9d",
        verdant: "#0f766e",
      },
      fontFamily: {
        poe: ["FontinRegular", "Verdana", "Arial", "Helvetica", "sans-serif"],
      },
      letterSpacing: {
        "poe-wide":   "0.08em",
        "poe-wider":  "0.14em",
        "poe-widest": "0.18em",
      },
      boxShadow: {
        "poe-sm":   "0 1px 3px rgba(0,0,0,0.6)",
        "poe-md":   "0 4px 12px rgba(0,0,0,0.7), 0 0 0 1px rgba(200,168,98,0.06)",
        "poe-lg":   "0 8px 32px rgba(0,0,0,0.8), 0 0 0 1px rgba(200,168,98,0.08)",
        "poe-gold": "0 0 24px rgba(200,168,98,0.15)",
      },
    },
  },
  plugins: [],
};

export default config;
