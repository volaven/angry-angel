import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const read = relative => readFileSync(new URL('../../' + relative, import.meta.url));
const readModel = file => read('assets/haerin/cubism/' + file);
const model = readModel('Haerin.moc3');
const metadata = JSON.parse(readModel('validation.json'));
const { instance: { exports: api } } = await WebAssembly.instantiate(
  read('public/characters/rigs/vector/siyeon.wasm')
);
const start = api.reserve(model.length);
assert(start);
new Uint8Array(api.memory.buffer, start, model.length).set(model);
assert.equal(api.load(), 1);
const memory = api.memory.buffer;
const pointer = api.data();

const neutral = [0,0,0,0,0,0,0,1,1];
const poses = new Set();
let frames = 0;
let maxVertices = 0;
function frame(args) {
  const [pose,,,,,,,left,right] = args;
  const count = api.frame(...args);
  // The interpolator snaps opacity within 0.001 of the fully open endpoint.
  const lids = metadata.poses[pose] === 'sigh' ? [] : [left,right];
  const minimum = 4+lids.filter(openness=>openness<0.999).length;
  const maximum = 4+lids.filter(openness=>openness<1).length;
  assert(count>=minimum && count<=maximum, 'Expected a tail, body, arm, head and active eyelids');
  assert.equal(api.memory.buffer, memory);
  assert.equal(api.data(), pointer);
  const vertices = api.vertices();
  assert(vertices > 0 && vertices % 3 === 0);
  maxVertices = Math.max(maxVertices, vertices);
  frames++;
  const data = new Float32Array(memory, pointer, vertices * 6);
  for (let i = 0; i < data.length; i += 6) {
    const x=data[i], y=data[i+1], u=data[i+2], v=data[i+3], a=data[i+4], page=data[i+5];
    assert(Number.isFinite(x) && Number.isFinite(y));
    assert(u >= 0 && u <= 1 && v >= 0 && v <= 1 && a > 0 && a <= 1);
    assert.equal(page, 0);
  }
  return data;
}
assert.equal(metadata.poses.length, 8);
for (const [id, name] of metadata.poses.entries()) {
  const args = neutral.with(0, id);
  const base = frame(args).slice();
  poses.add(createHash('sha256').update(base).digest('hex'));
  for (let c = 1; c <= 6; c++) {
    const active = frame(args.with(c, 0.9));
    assert.notDeepEqual(base, active, name + ' channel ' + c);
    if (c === 6) {
      // Hair movement turns the first mesh while leaving the torso still.
      const tailEnd = 5*8*6*6;
      assert.notDeepEqual(base.subarray(0,tailEnd), active.subarray(0,tailEnd));
      assert.deepEqual(base.subarray(tailEnd,tailEnd+6*14*6*6),
        active.subarray(tailEnd,tailEnd+6*14*6*6));
    }
  }
  for (const [eyeL, eyeR] of [[0,1], [1,0], [0,0], [0.35,0.7]]) {
    frame(args.with(7,eyeL).with(8,eyeR));
  }

  // Animate the actual deployed parameter curves at every 30 Hz sample.
  const clip = JSON.parse(readModel('motions/' + name + '.motion3.json'));
  const tracks = ['ParamBreath','ParamBodyAngleZ','ParamAngleZ','ParamAngleY',
    'ParamArm','ParamHairFront','ParamEyeLOpen','ParamEyeROpen'].map(key =>
      clip.Curves.find(({Id}) => Id === key).Segments);
  for(let i=1; i<tracks[0].length; i+=3) {
    frame([id,...tracks.map(track=>track[i])]);
  }
}
assert.equal(poses.size, 8);
for (let i=0; i<1800; i++) {
  const s=Math.sin(i/30);
  frame([Math.floor(i/50)%8,(1+s)/2,s,5*s,20*s,s,-s,i%2,i%2]);
}
console.log({poses:poses.size,frames,maxVertices,bytesWithoutGrowth:memory.byteLength});
