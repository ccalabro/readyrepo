import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    exclude: ["test/fixtures/**"],
    // Git scans on windows-latest often take longer than Vitest's 5s default.
    testTimeout: 30_000,
  },
});
