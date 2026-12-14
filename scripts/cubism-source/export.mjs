// Pack the original head/arm atlas regions without flattening the editable parts.
import { createCanvas } from '@napi-rs/canvas';
import { writePsdBuffer } from 'ag-psd';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { project, out, rigs, width, height, source, getImage, sha256 } from './common.mjs';

const eyes = JSON.parse(readFileSync(join(out, '../eyes.json'), 'utf8'));
const merged = createCanvas(width, height);
const files = {}, parts = {};
const psdName = 'Siyeon_import.psd';
let nextId = 1;
const group = (name, children, hidden = false) =>
  ({ name, id: nextId++, hidden, children, opened: !hidden, blendMode: 'pass through' });

function layer(name, canvas, left, top, info, active, hidden = false) {
  const { width: w, height: h } = canvas;
  if (active && !hidden) merged.getContext('2d').drawImage(canvas, left, top);
  const imageData = canvas.getContext('2d').getImageData(0, 0, w, h);
  parts[name] = { ...info, left, top, width: w, height: h, active: active && !hidden, rgba: sha256(imageData.data) };
  return { name, id: nextId++, left, top, imageData, hidden, blendMode: 'normal' };
}

async function atlasPart(name, part, active, bone) {
  const img = await getImage(part);
  const file = source(part);
  files[file] ??= sha256(readFileSync(join(project, file)));
  const [left, top, w, h] = part.dest.map(v => Math.round(v * 2));
  const canvas = createCanvas(w, h), ctx = canvas.getContext('2d');
  if (part.flip) { ctx.translate(w, 0); ctx.scale(-1, 1); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, ...part.rect, 0, 0, w, h);
  return layer(name, canvas, left, top, { bone, file, sourceRect: part.rect, flip: !!part.flip }, active);
}

// Offsets in open-head source pixels, after normalizing the closed cell to that size.
// Only the two eyelids change during a blink, keeping the hair and face immobile.
const offsets = {
  ignore: [[0, 3], [-1, 2]],
  encourage: [[0, 1], [0, 1]],
  'english-idle': [[0, 1], [0, 1]],
};
async function closedEye(pose, part, rect, index) {
  const side = index === 0 ? 'R' : 'L'; // character's side, not viewer's
  const [x, y, w, h] = rect;
  const [du, dv] = offsets[pose]?.[index] ?? [0, 0];
  const [sx, sy, sw, sh] = part.blink;
  const [, , rw, rh] = part.rect;
  const [left, top, dw, dh] = part.dest.map(v => Math.round(v * 2));
  const startX = Math.floor(dw*x/rw), startY = Math.floor(dh*y/rh);
  const pw = Math.ceil(dw*(x+w)/rw) - startX;
  const ph = Math.ceil(dh*(y+h)/rh) - startY;
  const canvas = createCanvas(pw, ph), ctx = canvas.getContext('2d');
  const sourceRect = [sx + (x+du)*sw/rw, sy + (y+dv)*sh/rh, w*sw/rw, h*sh/rh];
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(await getImage(part), ...sourceRect, 0, 0, pw, ph);
  // A 1.5 source-pixel edge falloff softens the overlap with the original skin.
  const feather = Math.min(dw/rw, dh/rh) * 1.5;
  const pixels = ctx.getImageData(0, 0, pw, ph);
  for (let j=0; j<ph; j++) for (let i=0; i<pw; i++) {
    const edge = Math.min(i, j, pw-1-i, ph-1-j) + 0.5;
    const a = Math.min(1, edge / feather);
    pixels.data[(j*pw+i)*4+3] *= a*a*(3-2*a);
  }
  ctx.putImageData(pixels, 0, 0);
  return layer(pose + '_Lid' + side, canvas, left + startX, top + startY, {
    bone: 'head', parameter: 'ParamEye' + side + 'Open', opacityAtMin: 1, opacityAtMax: 0,
    file: source(part), sourceRect,
  }, false, true);
}

const outfits = [];
for (const costume of ['default', 'history', 'english']) {
  const list = Object.entries(rigs).filter(([, rig]) => source(rig.body).endsWith('body-' + costume + '.png'));
  assert(list.length);
  const body = await atlasPart(costume + '_Body', list[0][1].body, costume === 'default', 'body');
  const poses = [];
  for (const [pose, rig] of list) {
    const active = pose === 'idle';
    const arm = await atlasPart(pose + '_Arm', rig.arm, active, 'shoulder');
    const head = await atlasPart(pose + '_Head', rig.head, active, 'head');
    const lids = await Promise.all(eyes[pose].map((rect, i) => closedEye(pose, rig.head, rect, i)));
    assert.equal(lids.length, pose === 'sigh' ? 0 : 2);
    poses.push(group('Pose_' + pose, [arm, group(pose + '_Face', [head, ...lids])], pose !== list[0][0]));
  }
  outfits.push(group('Outfit_' + costume, [body, ...poses], costume !== 'default'));
}

const imageData = merged.getContext('2d').getImageData(0, 0, width, height);
const binary = writePsdBuffer({
  width, height, children: outfits, imageData, bitsPerChannel: 8,
}, { noBackground: true });
mkdirSync(out, { recursive: true });
writeFileSync(join(out, psdName), binary);
const manifest = {
  file: psdName, width, height, bytes: binary.length, sha256: sha256(binary),
  sourceCommit: '3a9a51396ef904f72899bd400eab1ce732733e6d',
  sourceHashes: files, parts,
};
writeFileSync(join(out, 'parts.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(Object.keys(parts).length, 'editable parts,', binary.length, 'bytes');
