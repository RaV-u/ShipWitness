import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      include: ["packages/core/src/**/*.ts"],
      thresholds: { lines: 90 },
    },
  },
});
