import { defineConfig, loadEnv } from "vite";
import path from "node:path";

// Separate config for the live accuracy test, so `npm test` never spends money.
export default defineConfig(({ mode }) => ({
  resolve: { alias: { "@": path.resolve(import.meta.dirname) } },
  test: {
    include: ["eval/**/*.eval.ts"],
    testTimeout: 600_000,
    // Always print the report, even when run by an AI coding tool (which otherwise hides logs).
    silent: false,
    reporters: ["default"],
    // Load ANTHROPIC_API_KEY and ANTHROPIC_MODEL from .env.local (all keys, not just VITE_ ones).
    env: loadEnv(mode, import.meta.dirname, ""),
  },
}));
