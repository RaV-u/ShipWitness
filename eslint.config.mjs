import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/.shipwitness/**",
      "**/.vitepress/cache/**",
      "**/coverage/**",
    ],
  },
  { ...eslint.configs.recommended, files: ["**/*.ts", "**/*.tsx"] },
  ...tseslint.configs.recommended,
);
