import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { optimizeImages } from '../scripts/optimize-images.mjs';

test('optimizes only worthwhile large images and retains original filenames', () => {
  const root = mkdtempSync(join(tmpdir(), 'vialapp-images-'));
  try {
    const large = Buffer.alloc(400 * 1024, 42);
    const small = Buffer.alloc(40 * 1024, 7);
    mkdirSync(join(root, 'nested'));
    writeFileSync(join(root, 'small.webp'), small);
    writeFileSync(join(root, '558-560.webp'), large);
    writeFileSync(join(root, 'unchanged.webp'), large);
    writeFileSync(join(root, 'failed.webp'), large);
    writeFileSync(join(root, 'nested', '1392.webp'), large);
    const attempts = [];
    const stats = optimizeImages(root, (input, output) => {
      attempts.push(basename(input));
      if (basename(input) === 'failed.webp') {
        writeFileSync(output, 'partial output');
        return false;
      }
      writeFileSync(output, Buffer.alloc(basename(input) === 'unchanged.webp' ? 390 * 1024 : 200 * 1024));
      return true;
    });
    assert.equal(stats.files, 5);
    assert.equal(stats.optimized, 2);
    assert.equal(stats.skipped, 2);
    assert.equal(stats.beforeBytes - stats.afterBytes, 400 * 1024);
    assert.ok(!attempts.includes('small.webp'));
    assert.deepEqual(readFileSync(join(root, 'small.webp')), small);
    assert.deepEqual(readFileSync(join(root, 'unchanged.webp')), large);
    assert.deepEqual(readFileSync(join(root, 'failed.webp')), large);
    assert.equal(readFileSync(join(root, '558-560.webp')).length, 200 * 1024);
    assert.deepEqual(readdirSync(join(root, 'nested')), ['1392.webp']);
    assert.ok(readdirSync(root).every(name => !name.endsWith('.tmp')));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
