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
        // Contrast picks (decision 24): ratios are against `panel`; edges also against `background`.
        tertiary: {
          DEFAULT: "#C2C2C2",
          heading: "rgb(194 194 194 / 0.65)", // table headers, side menu section names, "Loading..."
          icon: "rgb(194 194 194 / 0.5)", // resting edit icon
          edge: "rgb(194 194 194 / 0.35)", // text field and date button edge (Brian's pick, under 3 to 1)
          "edge-off": "rgb(194 194 194 / 0.1)", // disabled field edge
        },
        accent: {
          DEFAULT: "#FFC3C6",
          edge: "rgb(255 195 198 / 0.7)", // focused field edge
        },
        lavender: {
          DEFAULT: "#E4C6FF",
        },
        danger: {
          DEFAULT: "#A46666",
          light: "#C87070",
          icon: "rgb(164 102 102 / 0.9)", // resting delete icon
          text: "#CA7272", // all red text; also an invalid field's edge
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
