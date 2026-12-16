# jest-stderr-digest

A Jest reporter (`src/index.ts`, default-exported class) that collects stderr console output into a ranked, de-duplicated JSON digest.

- Gate: `npm run qoq:check` (fix with `npm run qoq:fix`); tests: `npm test`; build: `npm run build` (plain `tsc`, dual ESM in `lib/esm` and CJS in `lib/cjs`).
- Use house naming: `I`-prefixed interfaces, `T`-prefixed types, explicit return types, `toStrictEqual` in tests.
- `src/e2e.test.ts` runs real Jest on `fixtures/noisy`; keep it in sync with the "What it captures and what it misses" README section.
- Artifacts go under `<rootDir>/.jest/stderr-digest/` by default, overridable via reporter options `{ outputFile }` or `JEST_STDERR_DIGEST_OUTPUT`.
- Release: semantic-release from `main`, run locally (`npm run publish:full`), set up the same way as `~/Desktop/projects/cli-template`. Never publish without the owner's approval.
