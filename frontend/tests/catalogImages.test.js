
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildQuestionImageIndex } from '../questionImages.js';

test('the illustrated catalog has its expected image assets', () => {
  const folder = fileURLToPath(new URL('../public/img/', import.meta.url));
  const index = buildQuestionImageIndex(folder);
  const numbers = Object.keys(index).map(Number).sort((a, b) => a - b);
  const paths = Object.values(index).flat();

  assert.equal(numbers.length, 1299);
  assert.equal(new Set(paths).size, 1232);
  assert.equal(paths.length, 1315);

  let checksum = 2166136261;
  for (const char of numbers.join(',')) {
    checksum = Math.imul(checksum ^ char.charCodeAt(0), 16777619) >>> 0;
  }

  assert.equal(checksum, 2998345223);
  assert.deepEqual(index[558], index[560]);
  assert.equal(index[1392].length, 2);
  assert.equal(index[403].length, 2);
  assert.equal(index[414].length, 2);
  assert.equal(index[417].length, 2);
  assert.equal(index[1].length, 1);
  assert.equal(index[4].length, 1);
  assert.equal(index[1024].length, 1);
});
