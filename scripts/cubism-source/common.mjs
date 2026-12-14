import { createCanvas, loadImage, ImageData } from '@napi-rs/canvas';
import { initializeCanvas } from 'ag-psd';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, basename } from 'node:path';

initializeCanvas(createCanvas, (width, height) => new ImageData(width, height));
export const project = fileURLToPath(new URL('../../', import.meta.url));
export const out = join(project, 'assets/siyeon-live2d/psd');
export const rigs = JSON.parse(readFileSync(join(project, 'src/character-rigs.json'), 'utf8'));
export const sha256 = data => createHash('sha256').update(data).digest('hex');
export const width = 1024, height = 1536;
export const source = part => 'assets/character-v2/' + basename(part.src, '.webp') + '.png';
const images = new Map();
export async function getImage(part) {
  const filename = source(part);
  if (!images.has(filename)) images.set(filename, loadImage(join(project, filename)));
  return images.get(filename);
}
