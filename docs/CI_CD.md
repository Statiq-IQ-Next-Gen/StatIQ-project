# CI/CD

## Current workflow

`.github/workflows/ci.yml` runs on pull requests targeting `main`, pushes to `main`, and manual dispatch. It uses read-only GitHub token permissions and contains separate jobs for the root Next.js app, `statiq-ai-backend`, the root migration system on disposable MySQL 8.4, and `nextgen-engine`.

- Web: `npm ci`, lint, TypeScript, Vitest, and production build.
- API: `npm ci`, TypeScript, and production build.
- Database: provisions ephemeral MySQL 8.4; checks health; applies canonical migrations to a fresh database; checks schema presence; uses a synthetic row to verify repeat-migration preservation; checks that an unowned non-empty database is refused without schema modification; then checks status and schema presence again.
- Python engine: install `nextgen-engine/requirements.txt`, compile the entry modules, and run `pip check`.

The first Actions run exposed an upstream `onnxruntime-node@1.21.0` postinstall failure: a CPU-only runner tried downloading the optional CUDA archive and received HTTP 404. Root web/database jobs now set the package-supported `ONNXRUNTIME_NODE_INSTALL_CUDA=skip` variable, retaining CPU inference and skipping only CUDA EP setup; the root Docker build uses the same setting. The `esankhyiki-mcp` gitlink also has no `.gitmodules` URL, so checkout cleanup emits a warning and the clean clone cannot fetch that source. No URL was fabricated. API has no test command configured. Never use production credentials in CI. The root MySQL rehearsal is limited to the disposable CI service and its guard rejects all other hosts/database names.

Railway native deployment is preferred over a second deploy pipeline. Enable deployment only after the intended branch is on GitHub, required checks pass, service-specific watch paths include shared inputs, and database/schema readiness is demonstrated. Do not bypass failed checks.\n
