import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

import { describe, expect, it } from '@jest/globals';

import type { IStderrDigest } from './index.ts';

const execFileAsync = promisify(execFile);
const packageRoot = resolve(import.meta.dirname, '..');
const fixtureRoot = resolve(packageRoot, 'fixtures/noisy');
const jestBin = resolve(packageRoot, 'node_modules/jest/bin/jest.js');
const cjsReporter = resolve(packageRoot, 'lib/cjs/index.js');
const esmEntry = resolve(packageRoot, 'lib/esm/index.js');

describe('StderrDigestReporter in a real Jest run', () => {
  it('writes a ranked digest of console stderr output and loads cleanly in both CJS and ESM', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'jest-stderr-digest-e2e-'));
    const outputFile = join(tempDir, 'digest.json');
    const configPath = join(tempDir, 'jest.config.cjs');

    writeFileSync(
      configPath,
      `module.exports = ${JSON.stringify({
        rootDir: fixtureRoot,
        testEnvironment: 'node',
        testMatch: ['**/*.test.js'],
        reporters: [[packageRoot, { outputFile }]],
      })};\n`,
      'utf-8'
    );

    const { stdout } = await execFileAsync(
      process.execPath,
      ['--experimental-vm-modules', jestBin, '--config', configPath, '--watchAll=false'],
      { cwd: packageRoot }
    );

    expect(stdout).toBe('');

    const digest = JSON.parse(readFileSync(outputFile, 'utf-8')) as IStderrDigest;
    expect(digest.totals).toStrictEqual({ writes: 4, uniqueMessages: 2, files: 2 });
    expect(digest.entries).toHaveLength(2);
    expect(digest.entries[0]).toStrictEqual({
      count: 3,
      files: ['a.test.js', 'b.test.js'],
      message: expect.stringMatching(/^Warning: item \d+ failed at /) as unknown as string,
    });
    expect(digest.entries[1]).toStrictEqual({
      count: 1,
      files: ['b.test.js'],
      message: 'Deprecated: use bar()',
    });

    const require = createRequire(import.meta.url);
    const cjsMod = require(cjsReporter) as { default: unknown; normalize: unknown };
    const esmMod = (await import(esmEntry)) as { default: unknown; normalize: unknown };
    expect(typeof cjsMod.default).toBe('function');
    expect(typeof cjsMod.normalize).toBe('function');
    expect(typeof esmMod.default).toBe('function');
    expect(typeof esmMod.normalize).toBe('function');
  });
});
