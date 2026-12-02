// For more info, see https://github.com/storybookjs/eslint-plugin-storybook#configuration-flat-config-format
import storybook from "eslint-plugin-storybook";

import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config({ ignores: ["dist"] }, {
  extends: [js.configs.recommended, ...tseslint.configs.recommended],
  files: ["**/*.{ts,tsx}"],
  languageOptions: {
    ecmaVersion: 2020,
    globals: globals.browser,
  },
  plugins: {
    "react-hooks": reactHooks,
    "react-refresh": reactRefresh,
  },
  rules: {
    ...reactHooks.configs.recommended.rules,
    "react-refresh/only-export-components": [
      "warn",
      { allowConstantExport: true },
    ],
    // Every icon comes from src/components/icons.tsx: Lucide at one line weight, sized by role
    "no-restricted-imports": [
      "error",
      { patterns: [{ group: ["react-icons", "react-icons/*"], message: "Import icons from src/components/icons.tsx." }] },
    ],
  },
}, {
  files: ["src/components/icons.tsx"],
  rules: { "no-restricted-imports": "off" },
}, storybook.configs["flat/recommended"]);
