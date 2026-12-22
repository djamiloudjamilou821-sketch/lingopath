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
        emerald: {
          50: "#ecfdf5",
          100: "#d1fae5",
          400: "#34d399",
          500: "#58cc02",
          600: "#46a302",
          700: "#398802",
        },
        coral: {
          50: "#fff1f2",
          100: "#ffe4e6",
          400: "#ff6b6b",
          500: "#ff4b4b",
          600: "#e03a3a",
        },
        amber: {
          50: "#fffbeb",
          100: "#fef3c7",
          400: "#ffc800",
          500: "#ff9600",
          600: "#e08100",
        },
        sky: {
          50: "#f0f9ff",
          100: "#e0f2fe",
          400: "#49c0f8",
          500: "#1cb0f6",
          600: "#1899d6",
        },
      },
      fontFamily: {
        sans: ["var(--font-nunito)", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        "tactile-green": "0 4px 0 #46a302",
        "tactile-blue": "0 4px 0 #1899d6",
        "tactile-red": "0 4px 0 #d93535",
        "tactile-gold": "0 4px 0 #d9a400",
        "tactile-gray": "0 4px 0 #d1d5db",
        "tactile-card": "0 2px 0 #e5e7eb",
      },
      keyframes: {
        "pulse-ring": {
          "0%, 100%": { transform: "scale(1)", opacity: "0.9" },
          "50%": { transform: "scale(1.12)", opacity: "0.4" },
        },
        "bounce-in": {
          "0%": { transform: "scale(0.85)", opacity: "0" },
          "70%": { transform: "scale(1.04)", opacity: "1" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
      },
      animation: {
        "pulse-ring": "pulse-ring 2s ease-in-out infinite",
        "bounce-in": "bounce-in 0.35s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
