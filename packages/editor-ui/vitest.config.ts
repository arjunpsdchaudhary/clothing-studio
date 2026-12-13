import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * Workspace packages are aliased to their source entry points so tests never
 * depend on build output. Without this, `pnpm -r test` only passes after
 * `pnpm -r build`, which makes a clean CI run impossible.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@clothing-studio/design-types": fileURLToPath(
        new URL("../design-types/src/index.ts", import.meta.url)
      ),
      "@clothing-studio/canvas-core": fileURLToPath(
        new URL("../canvas-core/src/index.ts", import.meta.url)
      )
    }
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"]
  }
});
