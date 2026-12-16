import { getNoRestrictedImportsPaths } from '@ladamczyk/qoq-eslint-v9-js';

const rules = {
  'no-restricted-imports': [1, { paths: getNoRestrictedImportsPaths() }],
};

export default {
  stats: true,
  prettier: { sources: ['.'] },
  knip: {
    entry: ['./src/index.ts'],
    project: ['./src/**/*.ts', './fixtures/**/*.js', './fixtures/**/*.cjs'],
    ignore: ['**/jest.config.js', 'eslint.config.js', 'qoq.config.js', 'fixtures/**'],
    ignoreDependencies: ['dotenv', '@commitlint/cli', 'ts-jest'],
  },
  eslint: [
    { template: 'qoq-eslint-v9-ts', files: ['src/**/*.ts'], ignores: ['src/**/*.test.ts'], rules },
    { template: 'qoq-eslint-v9-ts-jest', files: ['src/**/*.test.ts'], rules },
  ],
};
