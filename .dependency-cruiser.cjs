/**
 * THE TEETH 🦷 — isolation rules, enforced at build time.
 *
 * Layer law (dependencies point ONE way, toward contracts/):
 *   src/app       → src/connect + src/contracts + src/app (presentation glue)
 *   src/connect   → everything (the ONE composition root)
 *   src/modules   → src/contracts ONLY (deps are injected by connect)
 *   src/adapters  → src/contracts ONLY
 *   src/contracts → nothing outside src/contracts
 */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      comment: "No import cycles, ever.",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "modules-are-isolated",
      comment:
        "A module may not import another module. If A needs B, A declares it as a dependency and src/connect.ts injects it.",
      severity: "error",
      from: { path: "^src/modules/" },
      to: { path: "^src/modules/" },
    },
    {
      name: "modules-touch-only-contracts",
      comment: "Modules may import shared shapes from contracts/ — nothing else in src/.",
      severity: "error",
      from: { path: "^src/modules/" },
      to: { path: "^src/", pathNot: "^src/contracts/" },
    },
    {
      name: "adapters-touch-only-contracts",
      comment: "Adapters implement ports from contracts/; they never reach into modules or app.",
      severity: "error",
      from: { path: "^src/adapters/" },
      to: { path: "^src/", pathNot: "^src/contracts/" },
    },
    {
      name: "app-goes-through-connect",
      comment: "Routes/UI never import modules or adapters directly — only wire() from src/connect.ts.",
      severity: "error",
      from: { path: "^src/app/" },
      to: { path: "^src/(modules|adapters)/" },
    },
    {
      name: "only-app-imports-connect",
      comment: "No file imports the connection file except the app edge.",
      severity: "error",
      from: { path: "^src/(modules|adapters|contracts)/" },
      to: { path: "^src/connect" },
    },
    {
      name: "contracts-import-nothing",
      comment: "contracts/ is the bottom layer — it imports nothing outside itself.",
      severity: "error",
      from: { path: "^src/contracts/" },
      to: { path: "^src/", pathNot: "^src/contracts/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
  },
};
