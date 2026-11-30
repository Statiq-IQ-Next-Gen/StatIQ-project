# Dependency security status

Audit date: 30 November 2026. Audits used `npm audit --json` and `npm audit --omit=dev --json` at the repository root and in `statiq-ai-backend`.

## Counts

| Package set | Before | After semver-compatible lockfile updates | Production before → after |
|---|---:|---:|---:|
| Root | 23 (13 moderate, 7 high, 3 critical) | 11 (5 moderate, 4 high, 2 critical) | 8 → 4 |
| Backend | 18 (8 moderate, 8 high, 2 critical) | 8 (5 moderate, 3 high, 0 critical) | 14 → 4 |

The production audit counts include transitive dependencies and must not be added to the all-dependency totals. The semver-compatible remediation updated the lockfiles only and did not force major upgrades. The original values are from the Task 3 checkpoint; the post-update values are fresh npm audit results.

GitHub Actions run [46447434630](https://github.com/Statiq-IQ-Next-Gen/StatIQ-project/actions/runs/46447434630) on `1e422705cc2296d7f4d3f200d9c5102cf2fa4c58` performed clean installs: root reported four moderate findings, and backend reported zero. The root findings remain development-only. That run did not execute separate `npm audit --omit=dev` commands; the last production-only audit snapshot remains zero for both packages.

The subsequent final run [46448653137](https://github.com/Statiq-IQ-Next-Gen/StatIQ-project/actions/runs/46448653137) on `a047b0907fd8e37a6642bf538f7c49589ef609b2` confirmed the same clean-install counts after the body-reader test was committed: four moderate root findings (dev-only) and zero backend findings.

## Updates applied

| Application | Dependency | Locked result | Audit effect |
|---|---|---:|---|
| Root | `next` | 16.4.6 | Removed root production critical Next.js advisories |
| Root | `zod` | 4.6.7 | Cleared current Zod advisory |
| Backend | `next` | 15.5.29 | Removed backend production critical Next.js advisories |
| Backend | `@modelcontextprotocol/sdk` | 1.32.2 | Cleared current MCP SDK advisories |
| Both | Compatible transitives | Lockfile-resolved | Reduced additional moderate/high advisories |

## Remaining production findings

The table below reflects the stale Task 4 snapshot and is superseded by Task 5's latest successful audit snapshot above. The current package manifests resolve root/backend Drizzle ORM to `^0.45.4` and Zod to `^4.6.7`; root Vitest is `^4.1.12`. Do not use the old package versions below as the current dependency state.

| Application | Package | Severity | Finding / range | Status |
|---|---|---|---|---|
| Root | `drizzle-orm` 0.44.7 | High | SQL injection through improperly escaped SQL identifiers; affected `<0.45.2` | npm offers 0.45.4 only as a major-version change under zero-major semver. Root source search found no `sql.raw` or `sql.identifier` use; current exploitability is not fully established. Review upgrade compatibility before changing the ORM. |
| Root | `@chroma-core/default-embed` 0.1.9 / `@huggingface/transformers` / `sharp` | High | Vulnerabilities inherited through the embedding/image-processing chain; npm reports no available fix | Required AI functionality was retained. Assess whether untrusted image input reaches the affected code and identify an upstream patched release. |
| Backend | `drizzle-orm` 0.36.4 | High | Same identifier escaping advisory, affected `<0.45.2` | Major-version upgrade required; evaluate against the MySQL schema and query patterns. |
| Backend | `postcss` (transitive through Next.js) | High | XSS and source-map file disclosure advisories | Current safe audit fix points to Next.js 16.4.6, a breaking major upgrade for the backend's Next 15 application. Identify a compatible upstream patch or evaluate the major migration. |
| Backend | `zod` 3.25.76 | High | Memory exhaustion in oversized constrained collections; affected `<4.6.6` | npm offers Zod 4.6.7 only as a major-version change. Evaluate API schema compatibility before upgrading. |

Root all-dependency audit also retains two critical Vitest-related findings, which are development-only; the proposed fix is a Vitest major upgrade. The root development tree retains moderate `drizzle-kit`/esbuild findings whose npm suggested fix is a breaking downgrade and was not applied. Backend development findings include the same `drizzle-kit`/esbuild chain. No blanket `--force` update was used.

## Validation and release decision

Task 5 validation on 30 November 2026 passed root lint, root typecheck, 82 tests, root production build, backend typecheck, and backend production build against the locally installed dependency trees. The backend build emitted a Next ESLint plugin configuration warning; root build emitted a Chroma dynamic dependency warning. A clean `npm ci` and fresh audit were not run because registry DNS was unavailable. The previous GitHub Actions evidence remains run [46407830600](https://github.com/Statiq-IQ-Next-Gen/StatIQ-project/actions/runs/46407830600) on commit `29b4eac537145f59522242a079593a70b81c890f`; it does not cover Task 5 edits.

There are unresolved high-severity production findings in both applications. Task 4 therefore remains blocked from production release until remediation or documented evidence demonstrates that the remaining high advisories are not exploitable in the deployed paths. Do not merge or deploy this candidate yet.
