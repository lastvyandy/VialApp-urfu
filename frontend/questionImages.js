import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export function buildQuestionImageIndex(directory) {
  const index = {};

  function scan(folder, parts = []) {
    for (const entry of readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.isDirectory()) {
        scan(join(folder, entry.name), [...parts, entry.name]);
        continue;
      }
      if (!entry.isFile()) continue;
      const match = /^(\d+(?:-\d+)*)(?: \(\d+\))?\.(png|jpe?g|webp)$/i.exec(entry.name);
      if (!match) continue;

      const path = ['img', ...parts, entry.name].map(encodeURIComponent).join('/');
      for (const number of new Set(match[1].split('-').map(Number))) {
        if (!Number.isSafeInteger(number) || number < 1) continue;
        (index[number] ??= []).push(path);
      }
    }
  }

  if (directory && existsSync(directory)) scan(directory);
  return index;
}
