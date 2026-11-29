# Dependency decisions

Audit date: 2026-06-21 (re-run and update this file on every dependency change).

Method:

1. `pnpm view <pkg> version license dependencies` — licence and transitive surface.
2. `pnpm audit` and `pnpm audit --prod` — advisory scan.
3. OSV.dev advisory check for the resolved versions.
4. `.npmrc` enforces `ignore-scripts=true`, `save-exact=true` so no package runs
   install scripts and versions are pinned.
5. Registry metadata review for maintainer count and last publish.

Package manager is **pnpm 10** (pinned via `packageManager` in `package.json`).
`pnpm-lock.yaml` is committed; there is no `package-lock.json`. pnpm's strict
node_modules layout also means a package cannot import something it never
declared — a class of bug npm's hoisting hides.

Current status: **`pnpm audit` reports 0 vulnerabilities (runtime and dev).**

## Accepted

| Package | Version | Licence | Runtime deps | Rationale |
| ------- | ------- | ------- | ------------ | --------- |
| `astronomy-engine` | 2.1.19 | MIT | 0 | Sun position. Zero dependencies, actively maintained, azimuth already reported clockwise from north. Verified against analytic solar-noon altitudes. |
| `zod` | 4.6.7 | MIT | 0 | Validates every route JSON at load. A malformed geometry file must fail loudly, not produce plausible-but-wrong seat advice. |
| `happy-dom` | dev only | MIT | 0 | Runs `src/ui/app.ts` against a real DOM in tests. 7 packages, dev-only, never shipped. |
| `astro` | 7.4.13 | MIT | build-time | Static site generation. No runtime server. |
| `maplibre-gl` | not yet added | BSD-3-Clause | 16 | Deferred: the v1 UI has no map. Re-audit before adding. |

## Rejected or deferred

| Package | Why |
| ------- | --- |
| `suncalc` | Works and has zero deps, but **declares no licence in its npm metadata**, so its terms cannot be confirmed from the registry alone. `astronomy-engine` is MIT, higher accuracy, and gives sunrise/sunset from the same library. |
| `@react-three/drei` | MIT, but pulls a large transitive tree (three-stdlib, troika, camera-controls, meshline). Largest attack surface in the proposed stack for a handful of helpers. 3D is deferred; revisit and deep-import only what is needed. |
| `deck.gl` | MIT, but brings luma.gl and math.gl for a 3D route view that MapLibre covers at a fraction of the footprint. |
| `vitest` < 5 | `pnpm audit` flagged 6 advisories including a **critical** tinypool prototype-pollution-to-RCE and a vite/esbuild dev-server advisory. Upgraded to 5.1.2 rather than accepting them, even though they were dev-only. |

## Notes

- 3D (Three.js cabin, deck.gl route view) is out of scope for v1. When it returns,
  re-run this gate: `three` itself is MIT with **zero** runtime dependencies,
  which is a good sign, but the surrounding ecosystem is where the risk lives.
- Map tiles are not yet chosen. Keyless PMTiles/self-hosted is preferred so the
  build carries no secret and no rate limit.
