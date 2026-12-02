import { DURATION, EASING, LAYER, RADIUS, SHADOW } from "./src/lib/tokens.ts";

const ms = (n) => `${n}ms`;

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
          heading: "rgb(194 194 194 / 0.65)", // table headers, side menu section names, secondary lines, card titles
          icon: "rgb(194 194 194 / 0.5)", // resting edit icon
          edge: "rgb(194 194 194 / 0.35)", // text field and date button edge (Brian's pick, under 3 to 1)
        },
        // The same pink as every Saku message and card in Discord
        accent: {
          DEFAULT: "#FFC3C5",
          edge: "rgb(255 195 197 / 0.7)", // focused field edge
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
        info: "#7FA3C8",
        discord: {
          DEFAULT: "#5865F2",
          hover: "#4752C4",
        },
      },
      spacing: {
        18: "4.5rem", // section and card header bars
      },
      borderRadius: RADIUS,
      boxShadow: SHADOW,
      zIndex: Object.fromEntries(Object.entries(LAYER).map(([k, v]) => [k, String(v)])),
      transitionDuration: {
        DEFAULT: ms(DURATION.fast),
        ...Object.fromEntries(Object.entries(DURATION).map(([k, v]) => [k, ms(v)])),
      },
      transitionTimingFunction: {
        DEFAULT: EASING,
      },
      // A toast's time left: the bar shrinks toward its left end. The dashboard graph draws in from the left.
      keyframes: {
        countdown: {
          from: { transform: "scaleX(1)" },
          to: { transform: "scaleX(0)" },
        },
        draw: {
          from: { clipPath: "inset(0 100% 0 0)" },
          to: { clipPath: "inset(0 0 0 0)" },
        },
      },
      animation: {
        countdown: "countdown linear forwards",
        draw: `draw ${ms(DURATION.draw)} ${EASING} backwards`,
      },
    },
  },
  plugins: [],
};
