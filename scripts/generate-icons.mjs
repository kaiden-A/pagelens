import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'public', 'icon', 'icon.svg');
const svg = await readFile(source);

for (const size of [16, 32, 48, 96, 128]) {
  const output = path.join(root, 'public', 'icon', `${size}.png`);
  await sharp(svg)
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toFile(output);
  console.log(`wrote ${path.relative(root, output)}`);
}
