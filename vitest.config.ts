import { lingui } from "@lingui/vite-plugin";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [lingui({ macroTransform: true })],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    include: [
      "src/**/*.test.{ts,tsx}",
      "tests/service-worker/**/*.test.ts",
      "visual/**/*.test.ts",
    ],
    setupFiles: ["src/test/setupI18n.ts", "src/test/setupStorage.ts"],
    exclude: ["src/components/dashboard/links/searchUtils.test.ts"],
  },
});
