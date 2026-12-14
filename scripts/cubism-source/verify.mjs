import { readPsd } from 'ag-psd';
import Psd from '@webtoon/psd';
import { createCanvas, ImageData } from '@napi-rs/canvas';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { out, rigs, width, height, project, sha256 } from './common.mjs';

const record = JSON.parse(readFileSync(join(out, 'parts.json'), 'utf8'));
const bytes = readFileSync(join(out, record.file));
assert.equal(sha256(bytes), record.sha256);
for (const [path, hash] of Object.entries(record.sourceHashes))
  assert.equal(sha256(readFileSync(join(project, path))), hash, path);

const psd = readPsd(bytes, { useImageData: true, strict: true });
assert.deepEqual([psd.width, psd.height, psd.channels, psd.bitsPerChannel, psd.colorMode], [width, height, 4, 8, 3]);
assert.deepEqual(psd.children.filter(g => !g.hidden).map(g => g.name), ['Outfit_default']);
const layers = new Map();
function inspect(nodes, active = true) {
  for (const item of nodes) {
    const on = active && !item.hidden;
    if (item.children) { inspect(item.children, on); continue; }
    const saved = record.parts[item.name];
    assert(saved && !layers.has(item.name), item.name);
    assert.equal(on, saved.active, item.name);
    assert.equal(sha256(item.imageData.data), saved.rgba, item.name);
    assert(item.left >= 0 && item.top >= 0 && item.right <= width && item.bottom <= height);
    assert.deepEqual([item.left, item.top, item.imageData.width, item.imageData.height],
      [saved.left, saved.top, saved.width, saved.height], item.name);
    const tile = createCanvas(item.imageData.width, item.imageData.height);
    tile.getContext('2d').putImageData(new ImageData(item.imageData.data, tile.width, tile.height), 0, 0);
    layers.set(item.name, { left: item.left, top: item.top, tile });
  }
}
inspect(psd.children);
assert.equal(layers.size, 49);
const decode = Psd.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
assert.equal(decode.layers.length, layers.size);
const active = [];
for (const item of decode.layers) {
  assert.equal(sha256(await item.composite()), record.parts[item.name].rgba, item.name);
  let hidden = false;
  for (let part=item; part; part=part.parent)
    hidden ||= !!(part.isHidden ?? part.layerFrame?.layerProperties.hidden);
  if (!hidden) active.push(item.name);
}
assert.deepEqual(active, ['idle_Head', 'idle_Arm', 'default_Body']);
const check = createCanvas(1200, 1500), ctx = check.getContext('2d');
ctx.fillStyle = '#f8ebd7'; ctx.fillRect(0, 0, check.width, check.height);
let i = 0;
for (const [pose, rig] of Object.entries(rigs)) {
  const outfit = /body-(\w+)\.webp$/.exec(rig.body.src)[1];
  const canvas = createCanvas(width, height), target = canvas.getContext('2d');
  const draw = name => {
    const {tile, left, top} = layers.get(name);
    target.drawImage(tile, left, top);
  };
  draw(outfit + '_Body'); draw(pose + '_Arm'); draw(pose + '_Head');
  if (pose === 'idle') {
    // Photoshop stores a white-matted document composite, so compare alpha and opaque RGB.
    const merged = target.getImageData(0, 0, width, height).data;
    for (let p=0; p<merged.length; p+=4) {
      assert.equal(merged[p+3], psd.imageData.data[p+3]);
      if (merged[p+3] === 255) for (let c=0; c<3; c++)
        assert.equal(merged[p+c], psd.imageData.data[p+c]);
    }
  }
  const row = Math.floor(i/2)*250, col = (i%2)*600;
  ctx.fillStyle = '#241b2a'; ctx.font = '16px sans-serif'; ctx.fillText(pose, col+8, row+22);
  const [x, y, w, h] = rig.head.dest;
  const crop = [Math.round(2*x), Math.round(2*y), Math.round(w*2), Math.round(h*1.3)];
  const thumbW = crop[2]*209/crop[3];
  ctx.drawImage(canvas, ...crop, col+8, row+27, thumbW, 209);
  if (pose !== 'sigh') { draw(pose + '_LidR'); draw(pose + '_LidL'); }
  ctx.drawImage(canvas, ...crop, col+302, row+27, thumbW, 209);
  i++;
}
writeFileSync(join(out, 'blink-review.png'), check.toBuffer('image/png'));
console.log('Checked two PSD decoders, 49 RGBA hashes, visible default composite, all poses and eye patches.');
