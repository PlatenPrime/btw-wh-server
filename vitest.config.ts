import { defineConfig } from "vitest/config";
import type { CoverageOptions } from "vitest/node";

const coverageConfig: CoverageOptions = {
  provider: "v8",
  reporter: ["text", "json", "html"],
  include: ["src/modules/**"],
  exclude: ["node_modules/", "dist/", "src/test/", "**/*.d.ts", "**/*.config.*", "**/__tests__/**"],
  thresholds: {
    lines: 80,
    functions: 80,
    statements: 80,
    branches: 70,
  },
};

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    env: {
      NODE_ENV: "test",
    },
    coverage: coverageConfig,
    globalSetup: "./src/test/globalTeardown.ts",
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: [
            "src/__tests__/**/*.test.ts",
            "src/config/__tests__/**/*.test.ts",
            "src/logging/__tests__/**/*.test.ts",
            "src/test/__tests__/**/*.test.ts",
            "src/utils/__tests__/**/*.test.ts",
            "src/scripts/**/__tests__/**/*.test.ts",
            "chrome-extensions/**/*.test.ts",
          ],
          setupFiles: ["./src/test/setup-env.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"],
          exclude: [
            "node_modules",
            "dist",
            ".idea",
            ".git",
            ".cache",
            "src/__tests__/**",
            "src/config/__tests__/**",
            "src/logging/__tests__/**",
            "src/test/__tests__/**",
            "src/utils/__tests__/**",
            "src/scripts/**",
            "chrome-extensions/**",
          ],
          setupFiles: ["./src/test/setup.ts"],
          maxWorkers: 1,
          fileParallelism: false,
        },
      },
    ],
  },
});
