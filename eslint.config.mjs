import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".claude/**",
    ".kilo/**",
    ".playwright-cli/**",
    "hive/**",
    "palace/**",
  ]),
  {
    // Diagnostic scripts copied into the container and run with bare `node`
    // (no bundler) — CommonJS require() is the point, not an accident.
    files: ["scripts/check-*.js", "scripts/debug-*.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  {
    // Promoted to errors in eslint-config-next@16.5.3 across pre-existing
    // client components; keep as warnings for gradual cleanup.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
    },
  },
]);

export default eslintConfig;
