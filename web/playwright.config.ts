import { defineConfig } from "@playwright/test";

/* The tests use the real app with the example API. Both start by themselves. Servers that already run are used as they are. */
export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  use: { baseURL: "http://localhost:5173", viewport: { width: 1440, height: 900 }, locale: "en", contextOptions: { reducedMotion: "reduce" } },
  webServer: [
    { command: "uvicorn api.main:app --port 8000", cwd: "..", url: "http://localhost:8000/v1/org", reuseExistingServer: true },
    { command: "npm run dev", url: "http://localhost:5173", reuseExistingServer: true, env: { VITE_API: "http://localhost:8000", VITE_STUB_ORGS: "lake-schools,savanna-vets,mountain-water" } },
  ],
});
