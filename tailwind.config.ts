import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { brand: { DEFAULT: "#0B5CAD", dark: "#073F78", light: "#E8F1FB" } },
    },
  },
  plugins: [],
} satisfies Config;
