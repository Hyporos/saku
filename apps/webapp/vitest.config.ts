import { defineConfig } from "vitest/config";

// Unit tests for pure logic only: plain node, no browser, no stories
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
