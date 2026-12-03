import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    coverage: {
      include: ["packages/core/src/**/*.ts"],
      thresholds: { lines: 90 },
    },
  },
});
