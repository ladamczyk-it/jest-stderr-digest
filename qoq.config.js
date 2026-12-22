import { getNoRestrictedImportsPaths } from '@ladamczyk/qoq-oxlint-js';

const rules = {
  'eslint/no-restricted-imports': ['warn', { paths: getNoRestrictedImportsPaths() }],
};

export default {
  stats: true,
  format: { sources: ['.'] },
  knip: {
    entry: ['./src/index.ts'],
    project: ['./src/**/*.ts', './fixtures/**/*.js', './fixtures/**/*.cjs'],
    ignore: [
      '**/jest.config.js',
      'oxfmt.config.ts',
      'oxlint.config.ts',
      'qoq.config.js',
      'fixtures/**',
    ],
    ignoreDependencies: ['dotenv', '@commitlint/cli', 'ts-jest'],
  },
  lint: {
    engine: 'oxlint',
    configs: [
      { template: 'qoq-oxlint-ts', files: ['src/**/*.ts'], ignores: ['src/**/*.test.ts'], rules },
      { template: 'qoq-oxlint-ts-jest', files: ['src/**/*.test.ts'], rules },
    ],
  },
};
