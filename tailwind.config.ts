import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { brand: { DEFAULT: "#2563EB", dark: "#1D4ED8", light: "#EFF6FF" } },
    },
  },
  plugins: [],
} satisfies Config;
