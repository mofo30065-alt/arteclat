import { defineConfig } from "vitest/config";

// Tests d'intégration contre le projet Supabase (réseau). Variables lues depuis .env.local.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    testTimeout: 20_000,
  },
});
