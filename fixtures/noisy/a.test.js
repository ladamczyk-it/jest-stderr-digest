import { test } from '@jest/globals';

test('warns with one id', () => {
  console.error('Warning: item 1 failed at /home/ci/app/src/a.js');
  console.log('stdout is ignored');
});

test('warns with another id', () => {
  console.error('Warning: item 22 failed at /home/dev/app/src/b.js');
});
