import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const MIN_BYTES = 350 * 1024;
const MAX_RATIO = 0.85;

function webpFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return webpFiles(path);
    return entry.isFile() && /\.webp$/i.test(entry.name) ? [path] : [];
  });
}

function encodeWebp(input, output) {
  const result = spawnSync('cwebp', [
    '-quiet', '-q', '88', '-m', '4', '-sharp_yuv', '-metadata', 'all',
    input, '-o', output,
  ], { encoding: 'utf8' });
  if (result.error) throw result.error;
  return result.status === 0;
}

export function optimizeImages(directory, encode = encodeWebp) {
  const files = webpFiles(resolve(directory));
  const stats = { files: files.length, optimized: 0, skipped: 0, beforeBytes: 0, afterBytes: 0 };
  for (const file of files) {
    const original = statSync(file).size;
    stats.beforeBytes += original;
    let finalSize = original;
    if (original >= MIN_BYTES) {
      const temporary = file + '.optimized.tmp';
      try {
        if (encode(file, temporary) && existsSync(temporary)) {
          const size = statSync(temporary).size;
          if (size > 0 && size <= original * MAX_RATIO) {
            renameSync(temporary, file);
            finalSize = size;
            stats.optimized++;
          }
        }
      } finally {
        rmSync(temporary, { force: true });
      }
      if (finalSize === original) stats.skipped++;
    }
    stats.afterBytes += finalSize;
  }
  return stats;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw new Error('Usage: node optimize-images.mjs <image-directory>');
  const stats = optimizeImages(process.argv[2]);
  const mib = bytes => (bytes / 1024 ** 2).toFixed(2);
  console.log(`WebP: ${stats.files} files; ${stats.optimized} optimized; ${stats.skipped} large originals retained.`);
  console.log(`Images: ${mib(stats.beforeBytes)} MiB -> ${mib(stats.afterBytes)} MiB.`);
}
