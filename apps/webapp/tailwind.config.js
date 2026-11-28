/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        karla: ["Karla", "sans-serif"],
      },
      colors: {
        background: "#292A30",
        panel: "#222328",
        tertiary: "#C2C2C2",
        accent: {
          DEFAULT: "#FFC3C6",
        },
        lavender: {
          DEFAULT: "#E4C6FF",
        },
        danger: {
          DEFAULT: "#A46666",
          light: "#C87070",
        },
        success: "#669A68",
        warn: {
          DEFAULT: "#D4915E",
          yellow: "#C8A855",
        },
        discord: {
          DEFAULT: "#5865F2",
          hover: "#4752C4",
        },
      },
      keyframes: {
        lbIn: {
          from: { opacity: "0", transform: "scale(0.94)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        lbOut: {
          from: { opacity: "1", transform: "scale(1)" },
          to: { opacity: "0", transform: "scale(0.94)" },
        },
      },
      animation: {
        "lb-in": "lbIn 0.18s ease-out",
        "lb-out": "lbOut 0.15s ease-in forwards",
      },
    },
  },
  plugins: [],
};
