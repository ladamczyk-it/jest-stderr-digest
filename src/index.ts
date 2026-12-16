import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';

interface IEntry {
  count: number;
  message: string;
  files: Set<string>;
}

export interface IStderrDigestOptions {
  /** Where to write the digest, relative to the Jest `rootDir`. Wins over `JEST_STDERR_DIGEST_OUTPUT`. */
  outputFile?: string;
}

export interface IStderrDigest {
  generatedAt: string;
  totals: { writes: number; uniqueMessages: number; files: number };
  entries: { count: number; files: string[]; message: string }[];
}

export interface IJestGlobalConfig {
  rootDir: string;
}

export interface IJestConsoleEntry {
  type: string;
  message: string;
}

export interface IJestTest {
  path: string;
}

export interface IJestTestResult {
  console?: IJestConsoleEntry[] | undefined;
}

const OUTPUT_KEY = 'stderr-digest';
const OUTPUT_ENV = 'JEST_STDERR_DIGEST_OUTPUT';
const DEFAULT_OUTPUT = `.jest/${OUTPUT_KEY}/report.json`;
const STDERR_TYPES = new Set(['error', 'warn', 'assert']);
// eslint-disable-next-line no-control-regex
const ANSI = /\u001B\[[0-9;]*m/g;

/** Groups messages that differ only by absolute paths, hex ids or numbers. */
export const normalize = (message: string): string =>
  message.replaceAll(/(?:\/[\w.@-]+){2,}/g, '<path>').replaceAll(/0x[\da-f]+|\d+/gi, '#');

/**
 * Collects every stderr console entry made during a Jest run and writes a de-duplicated JSON
 * digest, sorted by count. Messages that differ only by numbers, hex ids or absolute paths are
 * grouped; the first occurrence is kept in full, uncropped.
 */
export default class StderrDigestReporter {
  private readonly entries = new Map<string, IEntry>();
  private raw = 0;

  constructor(
    private readonly globalConfig?: IJestGlobalConfig,
    private readonly options: IStderrDigestOptions = {}
  ) {}

  // Watch mode reruns reuse the instance: each run gets a fresh digest.
  onRunStart(): void {
    this.entries.clear();
    this.raw = 0;
  }

  onTestResult(test: IJestTest, testResult: IJestTestResult): void {
    for (const log of testResult.console ?? []) {
      if (!STDERR_TYPES.has(log.type)) {
        continue;
      }

      const message = log.message.replace(ANSI, '').trim();
      if (!message) {
        continue;
      }

      const key = normalize(message);
      const entry = this.entries.get(key) ?? { count: 0, message, files: new Set<string>() };
      entry.count += 1;
      entry.files.add(this.fileOf(test));
      this.entries.set(key, entry);
      this.raw += 1;
    }
  }

  onRunComplete(): void {
    const entries = [...this.entries.values()]
      .sort((a, b) => b.count - a.count)
      .map(({ count, message, files }) => ({ count, files: [...files].sort(), message }));
    const files = new Set(entries.flatMap((entry) => entry.files));

    const digest: IStderrDigest = {
      generatedAt: new Date().toISOString(),
      totals: { writes: this.raw, uniqueMessages: entries.length, files: files.size },
      entries,
    };

    const output = this.outputFile();
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, `${JSON.stringify(digest, null, 2)}\n`, 'utf-8');
  }

  private get root(): string {
    return this.globalConfig?.rootDir ?? process.cwd();
  }

  private outputFile(): string {
    const rawEnv = process.env[OUTPUT_ENV]?.trim();
    const envOutput = rawEnv && rawEnv.length > 0 ? rawEnv : undefined;
    const path = this.options.outputFile ?? envOutput ?? DEFAULT_OUTPUT;
    return resolve(this.root, path);
  }

  private fileOf(test: IJestTest): string {
    return test.path ? relative(this.root, test.path) : 'unknown';
  }
}
