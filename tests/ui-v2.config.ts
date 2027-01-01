import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "ui-v2.spec.ts",
  workers: 1,
  reporter: "list",
  use: { browserName: "chromium" },
});
