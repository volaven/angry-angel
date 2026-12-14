import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import Psd from '@webtoon/psd';
import { readPsd } from 'ag-psd';
import { width, height, project, sha256, out } from './common.mjs';

const read=(...args)=>readFileSync(join(out,...args));
const manifest=JSON.parse(read('../svg/manifest.json'));
const bytes=read('Siyeon_vector.psd');
const psd=readPsd(bytes,{useImageData:true,strict:true});
const layers=l=>l.children?l.children.flatMap(layers):[l];
const decoded=new Map(layers(psd).map(l=>[l.name,l]));
const independent=Psd.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
assert.deepEqual([psd.width,psd.height,decoded.size,independent.layers.length],[width,height,67,67]);
assert.deepEqual(psd.children.filter(g=>!g.hidden).map(g=>g.name),['Outfit_default']);
for(const l of independent.layers) {
  const src=decoded.get(l.name);
  assert.equal(sha256(await l.composite()),sha256(src.imageData.data),l.name);
}
const expected=new Set();
function verifyPart(name,ref){
  const part=decoded.get(name);
  assert(part,name);
  assert.deepEqual([part.left,part.top,part.imageData.width,part.imageData.height],ref.rect.map(x=>x*2),name);
  const canonical=decoded.get(ref.asset);
  assert.equal(sha256(part.imageData.data),sha256(canonical.imageData.data),name);
  expected.add(ref.asset);
}
const poses=Object.keys(manifest.poses);
assert.deepEqual(poses.slice(12),['casual-idle','casual-blush','aerobics-idle','aerobics-blush']);
for(const [i,id] of poses.entries()){
  const p=manifest.poses[id];
  const costume=id.includes('-')?id.split('-')[0]:'default';
  assert.deepEqual(p.lids.length,id==='sigh'?0:2);
  verifyPart(costume+'_Body',p.body);
  verifyPart(id+'_Head',p.head);
  verifyPart(id+'_Arm',p.arm);
  p.lids.forEach((r,i)=>verifyPart(id+'_Lid'+'RL'[i],r));
  const exp=JSON.parse(read('../cubism/expressions/'+id+'.exp3.json'));
  assert.equal(exp.Parameters.find(k=>k.Id==='ParamPose').Value,i);
  const thumb=await sharp(join(project,'public/characters/runtime/'+id+'.webp')).metadata();
  assert.deepEqual([thumb.width,thumb.height,thumb.hasAlpha],[640,960,true]);
}
assert.deepEqual([...expected].sort(),Object.keys(manifest.files).sort());
for(const [id,info] of Object.entries(manifest.files)){
  const svg=read('../svg/'+id+'.svg').toString('utf8').replaceAll('\r\n','\n');
  assert.equal(sha256(svg),info.svgSha256,id);
  assert.ok(!svg.includes('<image') && info.paths>0 && svg.match(/<path /g).length===info.paths);
  const image=readFileSync(join(project,'public/characters/rigs/vector',id+'.webp'));
  assert.equal(sha256(image),info.textureSha256,id);
}
console.log('Verified',decoded.size,'PSD layers with two decoders,',expected.size,'vector pairs and',poses.length,'sprites.');
