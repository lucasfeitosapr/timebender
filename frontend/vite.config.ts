import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vitest/config";

// Backend address must match backend/timebender/config.py (DEFAULT_HOST, DEFAULT_PORT).
const BACKEND = "http://127.0.0.1:8765";

export default defineConfig({
  plugins: [svelte()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: { "/api": BACKEND },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
