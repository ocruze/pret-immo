import { defineConfig, devices } from "@playwright/test";

const PORT = 4318;
const BASE_URL = `http://127.0.0.1:${PORT}/pret-immo/`;

export default defineConfig({
    testDir: "./e2e",
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: [["list"], ["html", { open: "never" }]],
    use: {
        baseURL: BASE_URL,
        locale: "fr-FR",
        trace: "retain-on-failure",
    },
    projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
    webServer: {
        // Always build first, so the tests never run against an old `dist`.
        // Without `--bypass-lock`, Vite refuses to start when another preview of the project runs.
        command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${PORT} --strictPort --bypass-lock`,
        url: BASE_URL,
        reuseExistingServer: false,
        timeout: 180_000,
    },
});
