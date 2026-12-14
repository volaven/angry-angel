import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import Psd from '@webtoon/psd';
import { readPsd } from 'ag-psd';
import { width, height, project, sha256 } from './common.mjs';

const root=join(project,'assets/haerin');
const svg=join(root,'svg');
const stage=JSON.parse(readFileSync(join(svg,'manifest.json'),'utf8'));
const bin=readFileSync(join(root,'psd/Haerin_vector.psd'));
const file=readPsd(bin,{useImageData:true,strict:true});
assert.deepEqual([file.width,file.height,file.channels,file.bitsPerChannel,file.colorMode],[width,height,4,8,3]);
const ungroup=node=>node.children?node.children.flatMap(ungroup):[node];
const decoded=new Map(file.children.flatMap(ungroup).map(layer=>[layer.name,layer]));
assert.equal(decoded.size,25);
const refs=new Map();
assert.deepEqual(stage.canvas,[512,768]);
assert.deepEqual(Object.keys(stage.poses),['idle','question','sigh','contempt','ignore','correct','encourage','blush']);
for(const [pose,rig] of Object.entries(stage.poses)){
  assert.equal(rig.head.asset,pose+'_Head');
  assert.deepEqual(rig.lids.map(r=>r.asset),pose==='sigh'?[]:[pose+'_LidR',pose+'_LidL']);
  for(const ref of [rig.tail,rig.body,rig.arm,rig.head,...rig.lids]) refs.set(ref.asset,ref.rect);
  const thumb=await sharp(join(project,'public/characters/runtime/haerin-'+pose+'.webp')).metadata();
  assert.deepEqual([thumb.width,thumb.height,thumb.hasAlpha],[640,960,true]);
}
assert.deepEqual([...refs.keys()].sort(),Object.keys(stage.files).sort());
const independent=Psd.parse(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength));
assert.equal(independent.layers.length,25);
const visible=[];
for(const l of independent.layers){
  const name=l.name, match=decoded.get(name), meta=stage.files[name];
  assert.equal(sha256(await l.composite()),sha256(match.imageData.data),name);
  let off=false;
  for(let parent=l;parent;parent=parent.parent) off||=!!(parent.isHidden??parent.layerFrame?.layerProperties.hidden);
  if(!off)visible.push(name);
  const paths=readFileSync(join(svg,name+'.svg'),'utf8');
  assert.equal(sha256(paths),meta.svgSha256);
  assert.ok(meta.paths>0 && !paths.includes('<image'));
  assert.equal(paths.match(/<path /g).length,meta.paths);
  const texture=readFileSync(join(project,'public/characters/rigs/haerin',name+'.webp'));
  assert.equal(sha256(texture),meta.textureSha256);
  const size=await sharp(texture).metadata();
  assert.equal(size.hasAlpha,true);
  assert.deepEqual([match.left,match.top,match.imageData.width,match.imageData.height],refs.get(name).map(n=>n*2));
  assert.deepEqual([size.width,size.height],[match.imageData.width,match.imageData.height]);
}
assert.deepEqual(visible,['idle_Head','default_Arm','default_Body','default_Tail']);
console.log('Haerin: verified 25 PSD layers and SVG / WebP pairs, 8 full images, default visibility and canvas bounds.');
