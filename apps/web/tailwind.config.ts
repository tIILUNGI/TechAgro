import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          forest: "#123B2A",
          green: "#2F7D4A",
          gold: "#D4A84B",
          lime: "#A5D66F",
          surface: "#F4F6F1",
          ink: "#26332B",
          muted: "#6B7C72",
          line: "#DCE5DD",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        panel: "0 1px 2px rgba(18, 59, 42, 0.04), 0 8px 24px rgba(18, 59, 42, 0.04)",
      },
    },
  },
  plugins: [],
};
export default config;
