# jest-stderr-digest

![GitHub Actions Workflow Status](https://img.shields.io/github/actions/workflow/status/ladamczyk-it/jest-stderr-digest/main.yml?logo=github&style=for-the-badge)
![NPM Downloads](https://img.shields.io/npm/dm/%40ladamczyk%2Fjest-stderr-digest?logo=npm&style=for-the-badge)

![NPM Version](https://img.shields.io/npm/v/%40ladamczyk%2Fjest-stderr-digest?label=NPM%20version)
![NPM Unpacked Size](https://img.shields.io/npm/unpacked-size/%40ladamczyk%2Fjest-stderr-digest?label=Size)
![NPM License](https://img.shields.io/npm/l/%40ladamczyk%2Fjest-stderr-digest?label=License&color=blue)

[![Homepage](https://img.shields.io/github/package-json/homepage/ladamczyk-it/jest-stderr-digest?label=Homepage&color=orange&style=plastic)](https://github.com/ladamczyk-it/jest-stderr-digest#readme)
[![Author](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fladamczyk-it%2Fjest-stderr-digest%2Frefs%2Fheads%2Fmain%2Fpackage.json&query=%24.author.name&label=Author&color=orange&style=plastic)](https://adamczyk.ovh/)

A zero-stdout [Jest](https://jestjs.io) reporter that makes test `stderr` AI-readable — compressing noisy, repetitive warnings into one ranked, de-duplicated JSON digest for coding agents and CI.

Sibling to [`@ladamczyk/vitest-stderr-digest`](https://github.com/ladamczyk-it/vitest-stderr-digest) with the same JSON schema.

## Why

A green test run can still dump thousands of lines to `stderr`: React `act()` warnings, deprecation notices, prop-type errors, stray `console.error` calls inside caught paths. Humans scroll past that wall of text. **AI coding agents cannot:**

- **Context-window burn:** repeating a 30-line component stack 80 times floods the agent's context window with tens of thousands of redundant tokens and triggers early compaction.
- **Truncation blindness:** agent harnesses cap long terminal output to head + tail, hiding new warnings introduced by the current diff right in the truncated middle.
- **No prioritization:** interleaved logs with ANSI codes, absolute paths and dynamic numbers force an agent to burn turns writing throwaway scripts just to see which warning fires most or which file emitted it.
- **The `--silent` trap:** muting `stderr` saves tokens at the cost of blinding the agent to real defects (`act()` flakes, swallowed exceptions, upcoming breaking deprecations).

`@ladamczyk/jest-stderr-digest` solves this with **lossless compression of repeated diagnostics**. It captures every `stderr` console call during a run, prints nothing to the terminal, and writes **one structured JSON file** with:

- each distinct message **once**, with its first occurrence kept verbatim (full message intact);
- **how many times** it fired, ranked worst-first so the agent fixes the biggest offender first;
- **which test files** produced it, ready to open and resolve.

Point your coding agent (Claude Code, Codex, Antigravity or a CI triage bot) at one compact file instead of raw terminal logs, then re-run and watch the counts drop.

## Install

```bash
npm i -D @ladamczyk/jest-stderr-digest
```

It needs `jest` 29 or 30 and Node 22.22+, 24.15+ or 26+. The package ships both ESM and CommonJS entry points so it works in both CommonJS and `--experimental-vm-modules` ESM Jest projects.

## Usage

Add it **next to** your usual reporter. It writes a file and emits nothing to stdout or stderr, keeping agent and CI terminal output clean.

```js
// jest.config.js
export default {
  reporters: ['default', '@ladamczyk/jest-stderr-digest'],
};
```

Or in CommonJS:

```js
// jest.config.cjs
module.exports = {
  reporters: ['default', '@ladamczyk/jest-stderr-digest'],
};
```

The digest is written to `.jest/stderr-digest/report.json` under Jest's `rootDir`. Add `.jest` to `.gitignore`.

### Choosing the output file

Any of these work. The first one set wins:

```js
// 1. reporter option
reporters: ['default', ['@ladamczyk/jest-stderr-digest', { outputFile: 'reports/stderr.json' }]],

// 2. environment variable (useful for one-off CLI runs)
// JEST_STDERR_DIGEST_OUTPUT=reports/stderr.json jest

// 3. default: .jest/stderr-digest/report.json
```

Relative paths are resolved against Jest's `rootDir`.

## Output

```json
{
  "generatedAt": "2026-12-11T10:31:58.060Z",
  "totals": { "writes": 4, "uniqueMessages": 2, "files": 2 },
  "entries": [
    {
      "count": 3,
      "files": ["src/a.spec.ts", "src/b.spec.ts"],
      "message": "Warning: item 1 failed at /home/ci/app/src/a.js"
    },
    {
      "count": 1,
      "files": ["src/b.spec.ts"],
      "message": "Deprecated: use bar()"
    }
  ]
}
```

| Field                   | Meaning                                                                                         |
| ----------------------- | ----------------------------------------------------------------------------------------------- |
| `totals.writes`         | stderr console entries received from Jest in this run                                           |
| `totals.uniqueMessages` | number of entries after grouping                                                                |
| `totals.files`          | distinct test files that wrote to stderr                                                        |
| `entries[].count`       | how many writes fell into this group; entries are sorted by it, descending                      |
| `entries[].files`       | test files (relative to Jest's `rootDir`) that produced it, sorted                              |
| `entries[].message`     | the first occurrence, verbatim except that ANSI colours and surrounding whitespace are stripped |

TypeScript consumers can import the shape directly: `import type { IStderrDigest } from '@ladamczyk/jest-stderr-digest'`.

### How grouping works

Two messages fall into one group when they match after `normalize()` strips dynamic noise:

- absolute paths (`/home/ci/app/src/a.js`) become `<path>`;
- hex ids (`0xdeadbeef`) and numbers (`12ms`, `line 42`) become `#`.

Normalization applies **only to the grouping key**. The stored `entries[].message` remains verbatim so an agent gets the exact first occurrence to debug. So `Warning: item 1 failed at /home/ci/x.js` and `Warning: item 22 failed at /tmp/y.js` collapse into one `count: 2` entry without losing the original detail.

## Recipes

**Give your AI agent structured stderr context:** point `CLAUDE.md` / `AGENTS.md` or your prompt directly at the digest:

> Run `npm test`, then inspect `.jest/stderr-digest/report.json`. Fix the highest-`count` entries across the listed `files` and re-run until `totals.writes` drops to zero (or explain any intentional stderr in the test).

**Fail CI when noise grows** (with [`jq`](https://jqlang.org)):

```bash
npx jest
test "$(jq '.totals.writes' .jest/stderr-digest/report.json)" -le 50 || { echo "stderr budget exceeded"; exit 1; }
```

**Show the top 5 offenders:**

```bash
jq -r '.entries[:5][] | "\(.count)× \(.files | join(", "))\n  \(.message | split("\n")[0])"' .jest/stderr-digest/report.json
```

**Watch mode:** each re-run replaces the digest, so the file always reflects the latest run.

## What it captures and what it misses

- It captures everything Jest buffers as stderr (`console.error`, `console.warn`, and `console.assert`) in both default (`BufferedConsole`) and `--verbose` (`CustomConsole`) modes, whether called by your code, by libraries, or by the framework under test.
- It does **not** capture direct `process.stderr.write(...)` calls (including loggers that bypass `console`, such as raw stream writers) or `console.trace` (which Jest's `BufferedConsole` buffers as `'log'` and `CustomConsole` writes straight to stderr).
- Under `--silent`, Jest replaces the console with `NullConsole`, so `testResult.console` is empty and no entries are captured.
- Entries without a test path are listed under `"unknown"`.

## License

[MIT](./LICENSE)
