import { test } from '@jest/globals';

test('warns once more', () => {
  console.error('Warning: item 3 failed at /tmp/x/y.js');
});

test('deprecation', () => {
  console.warn('\u001B[33mDeprecated:\u001B[39m use bar()');
});
