import { defineConfig, devices } from "@playwright/test";

const desktop = { viewport: { width: 1280, height: 800 } };
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Leaves room for everything else running on the computer
  workers: process.env.CI ? 2 : "50%",
  reporter: process.env.CI ? [["github"], ["list"]] : "line",
  timeout: 20_000,
  use: { baseURL: "http://localhost:4811", trace: "retain-on-failure" },
  projects: [
    { name: "chrome", use: { ...devices["Desktop Chrome"], ...desktop } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], ...desktop } },
    { name: "safari", use: { ...devices["Desktop Safari"], ...desktop } },
    { name: "android", use: devices["Pixel 7"] },
    { name: "iphone", use: devices["iPhone 14"] },
  ],
  webServer: {
    command: "bun e2e/server.ts",
    url: "http://localhost:4811/plain",
    reuseExistingServer: false,
  },
});
