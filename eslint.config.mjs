import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = defineConfig([
  ...nextVitals,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",

    // Ignore backup worktrees that may contain unfinished/broken code
    "_backup_src_*/**",
    "_audit_source/**",
    "smart-audit/**",
    "odinaka-complete-source/**",
    "audit-package/**",
    ".kilo/**",
  ]),
]);

export default eslintConfig;
