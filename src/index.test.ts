import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

import StderrDigestReporter, {
  normalize,
  type IJestConsoleEntry,
  type IStderrDigest,
} from './index.ts';

import type { Reporter } from '@jest/reporters';

const entry = (message: string, type = 'error'): IJestConsoleEntry => ({ message, type });

let root: string;
const run = (
  reporter: StderrDigestReporter,
  suites: { path: string; console?: IJestConsoleEntry[] }[]
) => {
  reporter.onRunStart();
  suites.forEach((suite) =>
    reporter.onTestResult(
      { path: suite.path ? join(root, suite.path) : '' },
      { console: suite.console }
    )
  );
  reporter.onRunComplete();
};

const read = (path: string) => JSON.parse(readFileSync(join(root, path), 'utf-8')) as IStderrDigest;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'jest-stderr-digest-unit-'));
});

afterEach(() => {
  delete process.env['JEST_STDERR_DIGEST_OUTPUT'];
});

describe('normalize', () => {
  it('replaces absolute paths, hex ids and numbers', () => {
    expect(normalize('at /home/a/b.js:12 id 0xDEADbeef')).toBe('at <path>:# id #');
  });
});

describe('StderrDigestReporter', () => {
  it('writes to .jest/stderr-digest/report.json by default, grouping and ranking messages', () => {
    const reporter: Reporter = new StderrDigestReporter({ rootDir: root });
    expect(reporter).toBeDefined();

    run(reporter as StderrDigestReporter, [
      {
        path: 'b.spec.ts',
        console: [
          entry('once', 'warn'),
          entry('took 300ms', 'error'),
          entry('ignored log', 'log'),
          entry('ignored info', 'info'),
          entry('ignored debug', 'debug'),
        ],
      },
      {
        path: 'a.spec.ts',
        console: [
          entry('\u001B[31mtook 12ms\u001B[39m', 'error'),
          entry('AssertionError: bad', 'assert'),
          entry('   \n', 'error'),
        ],
      },
      {
        path: '',
        console: [entry('no file', 'error')],
      },
      {
        path: 'empty.spec.ts',
      },
    ]);

    const digest = read('.jest/stderr-digest/report.json');
    expect(digest.totals).toStrictEqual({ writes: 5, uniqueMessages: 4, files: 3 });
    expect(digest.entries[0]).toStrictEqual({
      count: 2,
      files: ['a.spec.ts', 'b.spec.ts'],
      message: 'took 300ms',
    });
    expect(digest.entries.map((item) => item.message)).toContain('AssertionError: bad');
    expect(digest.entries.map((item) => item.files)).toContainEqual(['unknown']);
  });

  it('prefers the reporter option over JEST_STDERR_DIGEST_OUTPUT and the default path', () => {
    process.env['JEST_STDERR_DIGEST_OUTPUT'] = 'from-env.json';

    const fromOption = new StderrDigestReporter({ rootDir: root }, { outputFile: 'option.json' });
    run(fromOption, [{ path: 'a.spec.ts', console: [entry('x')] }]);
    expect(read('option.json').totals.writes).toBe(1);

    const fromEnv = new StderrDigestReporter({ rootDir: root });
    run(fromEnv, [{ path: 'a.spec.ts', console: [entry('x')] }]);
    expect(read('from-env.json').totals.writes).toBe(1);

    process.env['JEST_STDERR_DIGEST_OUTPUT'] = '   ';
    const fromDefault = new StderrDigestReporter({ rootDir: root });
    run(fromDefault, [{ path: 'a.spec.ts', console: [entry('x')] }]);
    expect(read('.jest/stderr-digest/report.json').totals.writes).toBe(1);
  });

  it('starts a fresh digest on every run, as in watch mode', () => {
    const reporter = new StderrDigestReporter({ rootDir: root });
    run(reporter, [{ path: '', console: [entry('first')] }]);
    run(reporter, [{ path: '', console: [entry('second')] }]);

    expect(read('.jest/stderr-digest/report.json').entries).toStrictEqual([
      { count: 1, files: ['unknown'], message: 'second' },
    ]);
  });
});
