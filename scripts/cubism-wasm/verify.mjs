import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const read = file => readFileSync(new URL(file, import.meta.url));
const binary = read('../../public/characters/rigs/vector/siyeon.wasm');
const model = read('../../assets/siyeon-live2d/cubism/Siyeon.moc3');
const meta = JSON.parse(read('../../assets/siyeon-live2d/cubism/validation.json'));
const manifest = JSON.parse(read('../../assets/siyeon-live2d/svg/manifest.json'));
const { module, instance: { exports: api } } = await WebAssembly.instantiate(binary);
assert.deepEqual(WebAssembly.Module.imports(module), []);
assert.equal(Buffer.from(api.memory.buffer, api.notices(), api.notices_len()).toString(), read('NOTICES.txt').toString());
function load(moc) {
  const ptr = api.reserve(moc.length);
  assert.ok(ptr);
  new Uint8Array(api.memory.buffer, ptr, moc.length).set(moc);
  return api.load();
}

const rest = [0, 0, 0, 0, 0, 0, 0, 1, 1];
assert.equal(load(model.subarray(0, 13)), 0);
assert.equal(api.frame(...rest), 0);
assert.equal(load(model), 1);
const memory = api.memory.buffer;
const base = api.data();
const readFrame = () => new Float32Array(memory, api.data(), api.vertices() * 6);
const poses = new Set();
const pages = new Set();
let maxVertices = 0;
assert.deepEqual(meta.poses, Object.keys(manifest.poses));
assert.equal(meta.parameters.find(p => p.id === 'ParamPose').max, meta.poses.length - 1);
for (const [pose, name] of meta.poses.entries()) {
  const params = rest.with(0, pose);
  assert.equal(api.frame(...params), 3, name);
  const neutral = readFrame().slice();
  assert(neutral.length > 0 && neutral.length % 18 === 0);
  poses.add(createHash('sha256').update(neutral).digest('hex'));
  for (let i=1; i<7; i++) {
    assert.equal(api.frame(...params.with(i, 0.9)), 3);
    assert.notDeepEqual(readFrame(), neutral, name + ' channel ' + i);
  }
  for (const [eyeL, eyeR] of [[1,1], [0,1], [1,0], [0,0], [0.3,0.8]]) {
    const closed = name === 'sigh' ? 0 : Number(eyeL<1) + Number(eyeR<1);
    assert.equal(api.frame(...params.with(7, eyeL).with(8, eyeR)), 3 + closed, name);
    const values = readFrame();
    assert(values.every(Number.isFinite));
    maxVertices = Math.max(maxVertices, api.vertices());
    assert.deepEqual(values.subarray(0,neutral.length), neutral);
    for (let i=0; i<values.length; i+=6) {
      const [x, y, u, v, a, page] = values.subarray(i, i+6);
      assert(x >= -0.01 && x <= 512.01 && y >= -0.01 && y <= 768.01, name + ' bounds');
      assert(u >= 0 && u <= 1 && v >= 0 && v <= 1 && a > 0 && a <= 1);
      assert(meta.textureSizes[page]);
      pages.add(page);
    }
    if (closed === 2) {
      // Eyelid order is L, R. Left and right are from the character's perspective.
      const offset = neutral.length;
      assert(values[offset] > values[offset+36]);
      assert(Math.abs(values[offset+4] - (1-eyeL)) < 0.002);
      assert(Math.abs(values[offset+40] - (1-eyeR)) < 0.002);
    }
  }
}
assert.equal(poses.size, meta.poses.length);
assert.equal(pages.size, meta.textureSizes.length);
for (let n=0; n<1800; n++) {
  const t = n/30;
  const wave = Math.sin(t);
  assert(api.frame(Math.floor(n/50)%meta.poses.length, (1+wave)/2, wave, wave*5, wave*3, wave, -wave, n%2, n%2));
  assert.equal(api.data(), base);
  assert.equal(api.memory.buffer, memory);
}
assert.equal(load(model.subarray(0, 128)), 0);
assert.equal(api.vertices(), 0);
assert.equal(load(model), 1);
assert.equal(api.frame(...rest), 3);
console.log(JSON.stringify({
  poses: poses.size, controls: rest.length, framesWithoutGrowth: 1800,
  maxVertices, linearMemoryBytes: memory.byteLength, moduleBytes: binary.length,
  moduleSHA256: createHash('sha256').update(binary).digest('hex'),
  mocSHA256: createHash('sha256').update(model).digest('hex'),
}, null, 2));
