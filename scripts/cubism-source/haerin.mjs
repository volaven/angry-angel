// Registered alpha regions of the base art; crop coordinates are in 1024x1536 pixels.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createCanvas, ImageData, Path2D, loadImage } from '@napi-rs/canvas';
import sharp from 'sharp';
import { vectorizeRaw, ColorMode, Hierarchical, PathSimplifyMode } from '@neplex/vectorizer';
import { readPsd, writePsdBuffer } from 'ag-psd';
import { project, width, height, sha256 } from './common.mjs';

const root=join(project,'assets/haerin'), art=join(root,'art'), svg=join(root,'svg'), psd=join(root,'psd');
const runtime=join(project,'public/characters/rigs/haerin');
const preview=join(project,'public/characters/runtime');
const qa=join(project,'scripts/cubism-source/_qa');
for(const path of [svg,psd,runtime,qa,preview]) mkdirSync(path,{recursive:true});
const poses=['idle','question','sigh','contempt','ignore','correct','encourage','blush'];
const base=await loadImage(join(art,'base.png'));
assert.deepEqual([base.width,base.height],[width,height]);
const forms={
  // The root of the tail extends under the tie to keep the joint closed as it swings.
  default_Tail: [[480,0,430,455], 'M480 0 H910 V455 H665 L600 280 L578 210 C605 149 573 70 509 65 L492 63 Z'],
  default_Body: [[219,239,520,1297], 'M456 251 L508 242 L522 247 L522 260 L549 259 L548 282 L566 293 L634 277 L739 436 V1536 H219 V615 L276 599 C287 556 282 484 310 447 L316 419 L344 332 L400 317 L410 311 L416 301 L413 278 L450 257 Z'],
  // The hand, pencil, sweatshirt cuff and forearm are a single movable silhouette.
  default_Arm: [[224,182,134,424], 'M224 182 H342 V397 L316 414 L319 422 Q338 424 335 442 C334 475 348 514 352 542 C350 565 325 591 305 597 L224 609 Z'],
  Head: [[356,26,247,291], 'M356 26 L487 26 L503 40 C524 34 569 41 587 92 L597 150 L585 199 L588 275 L555 292 L526 317 L546 264 L549 236 L540 234 L521 250 Q504 265 468 276 Q461 276 453 266 L445 259 L417 233 L414 268 L420 299 L421 315 L391 289 L356 248 Z'],
};
const stage = {canvas:[512,768],files:{},poses:{}};
const settings={colorMode:ColorMode.Color,hierarchical:Hierarchical.Stacked,mode:PathSimplifyMode.Spline,
  cornerThreshold:60,spliceThreshold:45,lengthThreshold:4,maxIterations:5,pathPrecision:1,
  keyingThreshold:0,filterSpeckle:2,colorPrecision:7,layerDifference:11};
const registered = {};
function region(kind) {
  const [[x,y,w,h],path]=forms[kind], canvas=createCanvas(w,h), ctx=canvas.getContext('2d');
  ctx.translate(-x,-y);ctx.clip(new Path2D(path));ctx.drawImage(base,0,0);
  return {canvas,x,y};
}
let lid=1;
async function part(name, {canvas,x,y}, hidden=false){
  const {width:w,height:h}=canvas;
  const body=name.endsWith('_Body'), eye=name.includes('_Lid'), head=name.endsWith('_Head');
  const source=canvas.getContext('2d').getImageData(0,0,w,h).data;
  const scale=body?1:eye?2:head?1.6:1.2;
  const opts={...settings,...(body?{layerDifference:16,filterSpeckle:4,colorPrecision:6}:{}),...(eye?{filterSpeckle:1}:{})};
  const hash=sha256(Buffer.concat([Buffer.from(source),Buffer.from(JSON.stringify([w,h,scale,opts]))]));
  const cache=join(qa,hash+'.svg');
  let text;
  if(existsSync(cache)) text=readFileSync(cache,'utf8');
  else{
    const {data:raw,info}=await sharp(Buffer.from(source),{raw:{width:w,height:h,channels:4}})
      .resize(Math.round(w*scale),Math.round(h*scale),{fit:'fill'}).raw().toBuffer({resolveWithObject:true});
    for(let a=3;a<raw.length;a+=4)raw[a]=raw[a]<105?0:255;
    const trace=await vectorizeRaw(raw,{width:info.width,height:info.height},opts);
    const paths=trace.match(/<path d="[^"]+"[^>]*\/>/g);
    assert(paths?.length>0,name);
    text='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+info.width+' '+info.height+
      '" preserveAspectRatio="none"><g id="PART">\n'+paths.join('\n')+'\n</g></svg>\n';
    writeFileSync(cache,text);
  }
  text=text.replace('id="PART"','id="'+name+'"');
  const buf=Buffer.from(text);writeFileSync(join(svg,name+'.svg'),buf);
  const rendered=await sharp(buf,{density:144}).resize(w,h,{fit:'fill'}).ensureAlpha().raw().toBuffer();
  const texture=await sharp(rendered,{raw:{width:w,height:h,channels:4}}).webp({quality:96,alphaQuality:100,smartSubsample:true}).toBuffer();
  writeFileSync(join(runtime,name+'.webp'),texture);
  stage.files[name]={paths:text.match(/<path /g).length,source:eye?'assets/haerin/art/expressions.png':'assets/haerin/art/base.png',
    svgSha256:sha256(buf),textureSha256:sha256(texture)};
  if(head && name!=='idle_Head')stage.files[name].expressionSource='assets/haerin/art/expressions.png';
  const imageData=new ImageData(new Uint8ClampedArray(rendered),w,h);
  const tile=createCanvas(w,h);tile.getContext('2d').putImageData(imageData,0,0);
  const layer={name,id:lid++,left:x,top:y,imageData,hidden,blendMode:'normal'};
  registered[name]={tile,layer,ref:{asset:name,rect:[x/2,y/2,w/2,h/2]}};
  console.log(name,stage.files[name].paths,'paths');
  return layer;
}
function composite(parts){
  const canvas=createCanvas(width,height),ctx=canvas.getContext('2d');
  for(const name of parts){
    const {tile,layer}=registered[name];
    ctx.drawImage(tile,layer.left,layer.top);
  }
  return canvas;
}
const shared=['default_Tail','default_Body','default_Arm'];
const children=[];
for (const name of shared) children.push(await part(name,region(name)));
const sheet=await loadImage(join(art,'expressions.png'));
assert.deepEqual([sheet.width,sheet.height],[1024,1536]);
function expression(tile,i,path) {
  const {canvas,x,y}=tile;
  const ctx=canvas.getContext('2d');
  ctx.save();
  ctx.setTransform(1,0,0,1,-x,-y);
  ctx.clip(new Path2D(path));
  // Heads are on a 480 px stride. Alignment by iris centers, nose and lip center.
  ctx.drawImage(sheet,(i%2)*480,Math.floor(i/2)*384,435,384,318,31,435*.64,384*.655);
  ctx.restore();
  return tile;
}
const face='M418 152 L438 130 L461 128 L491 146 L538 157 L550 175 L545 206 L529 229 L492 250 L472 259 L458 255 L436 234 L423 215 L420 195 Z';
const eyes=[
  ['_LidR',416,165,48,38,'M416 166 L438 170 L458 178 L464 198 L447 203 L421 194 Z'],
  ['_LidL',491,185,60,33,'M491 192 L514 186 L551 188 L542 215 L500 218 L491 206 Z']
];
const sheetQA=createCanvas(247*4,291*4), qc=sheetQA.getContext('2d');
for(const [i,pose] of poses.entries()) {
  const name=pose+'_Head', head=region('Head');
  if(i>0) expression(head,i,face);
  const layers=[await part(name,head)], lids=[];
  if(pose!=='sigh') for(const [suffix,x,y,w,h,path] of eyes){
    const eye=pose+suffix;
    layers.push(await part(eye,expression({canvas:createCanvas(w,h),x,y},2,path),true));
    lids.push(eye);
  }
  children.push({name:'Pose_'+pose,id:lid++,hidden:i!==0,children:layers});
  stage.poses[pose]={body:registered.default_Body.ref,tail:registered.default_Tail.ref,arm:registered.default_Arm.ref,
    head:registered[name].ref,lids:lids.map(x=>registered[x].ref),
    neck:[243,130],shoulder:[146,265],hand:[150,159],tailPivot:[268,25]};
  const full=composite([...shared,name]);
  await sharp(full.toBuffer('image/png')).resize(640,960).webp({quality:92}).toFile(join(preview,'haerin-'+pose+'.webp'));
  for(const [j,scan] of [full,composite([...shared,name,...lids])].entries())
    qc.drawImage(scan,356,26,247,291,247*(i%4),291*(2*Math.floor(i/4)+j),247,291);
}
writeFileSync(join(svg,'manifest.json'),JSON.stringify(stage,null,2)+'\n');
writeFileSync(join(qa,'haerin-review.png'),sheetQA.toBuffer('image/png'));
const merged=composite([...shared,'idle_Head']);
writeFileSync(join(qa,'haerin-body.png'),merged.toBuffer('image/png'));
const bytes=writePsdBuffer({width,height,children,imageData:merged.getContext('2d').getImageData(0,0,width,height),bitsPerChannel:8},{noBackground:true});
writeFileSync(join(psd,'Haerin_vector.psd'),bytes);
const flat=l=>l.children?l.children.flatMap(flat):[l];
const layers=readPsd(bytes,{useImageData:true,strict:true}).children.flatMap(flat);
assert.equal(layers.length,25);
for(const layer of layers){
  const source=registered[layer.name].layer;
  assert.equal(sha256(layer.imageData.data),sha256(source.imageData.data));
  assert.equal(!!layer.hidden,!!source.hidden);
}
console.log('Validated',layers.length,'layers:',bytes.length,'bytes');
