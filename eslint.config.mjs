import globals from "globals";
import tseslint from "typescript-eslint";
import eslintReact from "@eslint-react/eslint-plugin";
import { defineConfig } from "eslint/config";

export default defineConfig([
  { files: ["**/*.{js,jsx,ts,tsx}"], languageOptions: { globals: globals.browser } },
  tseslint.configs.recommended,
  eslintReact.configs["recommended-typescript"],
]);
