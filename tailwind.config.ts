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
        bg: "#090b08",
        surface: "#10130f",
        card: "#151913",
        muted: "#20261d",
        border: "#3a4136",
        cream: "#e6e7d9",
        "muted-fg": "#9aa08e",
        terracotta: "#d65723",
        alert: "#ff6a3d",
        periwinkle: "#4B5BAB",
        lime: "#c7ff5a",
        amber: "#ffcf5c",
      },
      fontFamily: {
        pixel: ["var(--font-pixel)", "monospace"],
        serif: ["var(--font-fraunces)", "Georgia", "serif"],
        mono: ["var(--font-jetbrains)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        brutal: "3px 3px 0px 0px #000000",
        "brutal-lg": "5px 5px 0px 0px #000000",
        "brutal-accent": "3px 3px 0px 0px #d65723",
      },
    },
  },
  plugins: [],
};

export default config;
