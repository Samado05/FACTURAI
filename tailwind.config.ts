import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef6ff",
          100: "#d9eaff",
          200: "#bcdbff",
          300: "#8dc3ff",
          400: "#57a3ff",
          500: "#2e83ff",
          600: "#1665e6",
          700: "#114fb8",
          800: "#13448f",
          900: "#143b73",
        },
      },
    },
  },
  plugins: [],
};

export default config;
