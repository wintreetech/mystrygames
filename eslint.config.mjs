import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypes from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypes,
  globalIgnores([".next/**", ".corepack/**", ".local-mysteryvault/**", "src/generated/**", "test-results/**", "playwright-report/**", "next-env.d.ts"]),
]);
