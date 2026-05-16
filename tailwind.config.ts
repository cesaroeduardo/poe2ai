import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ember: "#d97706",
        ink: "#14110f",
        steel: "#d6d3d1",
        verdant: "#0f766e"
      }
    }
  },
  plugins: []
};

export default config;
