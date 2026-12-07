import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildQuestionImageIndex } from '../questionImages.js';

test('indexes individual and shared question images', () => {
  const folder = mkdtempSync(join(tmpdir(), 'vialapp-images-'));
  try {
    for (const name of ['10.png', '558-560-561-562-581.png', '1390-1392.jpeg', '1392.jpeg', '1395 (1).jpeg', '800.webp', 'readme.txt']) {
      writeFileSync(join(folder, name), '');
    }
    mkdirSync(join(folder, 'more images'));
    writeFileSync(join(folder, 'more images', '1735-1735.PNG'), '');

    const index = buildQuestionImageIndex(folder);
    assert.deepEqual(index[10], ['img/10.png']);
    assert.deepEqual(index[558], index[581]);
    assert.equal(index[559], undefined);
    assert.deepEqual(new Set(index[1392]), new Set(['img/1390-1392.jpeg', 'img/1392.jpeg']));
    assert.deepEqual(index[1395], ['img/1395%20(1).jpeg']);
    assert.deepEqual(index[800], ['img/800.webp']);
    assert.deepEqual(index[1735], ['img/more%20images/1735-1735.PNG']);
    assert.equal(Object.keys(index).length, 11);
    assert.deepEqual(buildQuestionImageIndex(join(folder, 'missing')), {});
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
