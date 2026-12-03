import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  webServer: {
    command:
      "pnpm --filter use-broadcast-ts build && pnpm build && pnpm exec vite --host 127.0.0.1 --port 4175",
    url: "http://127.0.0.1:4175/use-broadcast/",
    reuseExistingServer: !process.env.CI,
  },
  use: { baseURL: "http://127.0.0.1:4175/use-broadcast/" },
});
