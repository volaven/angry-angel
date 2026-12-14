// Append two registrations to the original three outfits, without rewriting the import PSD.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createCanvas, ImageData, Path2D, loadImage } from '@napi-rs/canvas';
import { readPsd, writePsdBuffer } from 'ag-psd';
import sharp from 'sharp';
import { project, width, height, out, sha256 } from './common.mjs';
import { tracePart } from './trace.mjs';

const art=join(out,'../art'),svg=join(out,'../svg'),qa=join(project,'scripts/cubism-source/_qa');
const runtime=join(project,'public/characters/rigs/vector'), preview=join(project,'public/characters/runtime');
for(const dir of [qa,runtime,preview])mkdirSync(dir,{recursive:true});
const psdPath=join(out,'Siyeon_vector.psd'), manifestPath=join(svg,'manifest.json');
const psd=readPsd(readFileSync(psdPath),{useImageData:true,strict:true});
const stage=JSON.parse(readFileSync(manifestPath,'utf8'));
const flat=l=>l.children?l.children.flatMap(flat):[l];
const names=['casual','aerobics'];
psd.children=psd.children.filter(g=>!names.some(k=>g.name==='Outfit_'+k));
assert.equal(psd.children.flatMap(flat).length,49);
for(const table of [stage.files,stage.poses]) for(const key of Object.keys(table))
  if(names.some(k=>key.startsWith(k+'-')||key.startsWith(k+'_')))delete table[key];

let id=100;
const group=(name,children,hidden=false)=>({name,id:id++,hidden,children,opened:!hidden,blendMode:'pass through'});
const expression=await loadImage(join(art,'expression.png'));
const review=createCanvas(4*360,2*290), rc=review.getContext('2d');
const refs=new Map();
async function part(name,canvas,x,y,source,scale,hidden=false) {
  const {rendered,stats}=await tracePart(name,canvas,{qa,svg,runtime,scale,detail:name.endsWith('_Head')});
  const w=canvas.width,h=canvas.height;
  const imageData=new ImageData(new Uint8ClampedArray(rendered),w,h);
  const tile=createCanvas(w,h);tile.getContext('2d').putImageData(imageData,0,0);
  const layer={name,id:id++,left:x,top:y,imageData,hidden,blendMode:'normal'};
  stage.files[name]={...stats,source:'assets/siyeon-live2d/art/'+source+'.png'};
  if(name.endsWith('-blush_Head')) stage.files[name].expressionSource='assets/siyeon-live2d/art/expression.png';
  refs.set(name,{tile,layer,ref:{asset:name,rect:[x/2,y/2,w/2,h/2]}});
  console.log(name,stats.paths);
  return layer;
}
// Folded arms pivot at the elbow. The rear arm, torso and hand on the book stay together.
// The overlap under each joint contains an extra margin for breathing and turning.
const sleeves={
  casual:'M367 589 C388 630 432 585 472 582 Q498 577 510 607 C536 590 542 628 552 627 Q568 617 579 635 L621 636 L633 651 Q663 634 679 653 Q701 666 689 681 Q695 694 680 699 L676 706 Q672 716 624 702 L616 717 L560 713 Q530 746 473 726 L439 702 Q401 707 392 669 Q348 651 367 589 Z',
  aerobics:'M397 575 L456 566 L470 607 Q510 615 559 633 L567 629 L625 639 L630 646 Q659 636 680 651 Q699 666 687 676 L683 693 L672 700 Q671 718 626 694 L619 698 L560 691 L554 682 Q482 678 434 665 L421 636 Z'
};
const hairline='M311 60 H647 L645 281 L601 321 Q595 347 609 379 L551 348 L517 321 L510 333 L448 306 L433 337 Q415 365 364 382 L350 347 L310 341 Z';
const lids=[
  ['R',464,215,58,37,'M466 219 L491 219 L514 227 L521 247 L498 251 L472 242 Z'],
  ['L',540,231,44,32,'M541 247 L555 234 L582 231 L576 245 L565 260 L542 259 Z']
];
function drawFace(ctx,clip,blink=false) {
  ctx.save();
  ctx.clip(new Path2D(clip));
  // Match the ear, inner eye corners and tip of the nose on the two reference drawings.
  ctx.drawImage(expression,0,blink?768:0,1024,768,396,157,234,176);
  ctx.restore();
}
const face='M466 217 L491 218 L515 227 L531 245 L552 235 L581 232 L563 266 L546 285 L536 302 L510 302 L468 273 Z';
for(const [i,key] of names.entries()){
  const source=await loadImage(join(art,key+'.png'));
  assert.deepEqual([source.width,source.height],[width,height]);
  const region=(x,y,w,h,path,blush=false)=>{
    const canvas=createCanvas(w,h),c=canvas.getContext('2d');
    c.translate(-x,-y);c.clip(new Path2D(path));c.drawImage(source,0,0);
    if(blush)drawFace(c,face);
    return canvas;
  };
  const body=await part(key+'_Body',region(255,255,520,1281,
    'M255 338 L347 351 L387 286 L426 258 L503 300 L531 313 L562 280 L604 274 L639 330 L775 441 V1536 H255 Z'),255,255,key,1.5);
  const arm=await part(key+'-idle_Arm',region(343,554,370,192,sleeves[key]),343,554,key,1.7);
  const eyes=[];
  for(const [side,x,y,w,h,path] of lids){
    const canvas=createCanvas(w,h),ctx=canvas.getContext('2d');ctx.translate(-x,-y);
    drawFace(ctx,path,true);
    eyes.push(await part(key+'-idle_Lid'+side,canvas,x,y,'expression',3,true));
  }
  const children=[body];
  for(const [j,emotion] of ['idle','blush'].entries()) {
    const pose=key+'-'+emotion;
    const head=await part(pose+'_Head',region(310,60,340,325,hairline,j===1),310,60,key,2);
    const copy=l=>j===0?l:{...l,name:l.name.replace('-idle_','-blush_'),id:id++};
    children.push(group('Pose_'+pose,[copy(arm),head,...eyes.map(copy)],j===1));
    const ref=l=>refs.get(l.name).ref;
    stage.poses[pose]={body:ref(body),arm:ref(arm),head:ref(head),lids:eyes.map(ref),
      neck:[247,163],shoulder:[218,318],hand:[332,337]};
    const full=createCanvas(width,height),ctx=full.getContext('2d');
    const paint=l=>ctx.drawImage(refs.get(l.name).tile,l.left,l.top);
    [body,arm,head].forEach(paint);
    await sharp(full.toBuffer('image/png')).resize(640,960).webp({quality:94}).toFile(join(preview,pose+'.webp'));
    const left=(i*2+j)*360;
    rc.drawImage(full,310,70,360,290,left,0,360,290);
    eyes.forEach(paint);
    rc.drawImage(full,310,70,360,290,left,290,360,290);
  }
  psd.children.push(group('Outfit_'+key,children,true));
}
const bytes=writePsdBuffer(psd,{noBackground:true});
const check=readPsd(bytes,{useImageData:true,strict:true}).children.flatMap(flat);
assert.equal(check.length,67);
assert.equal(new Set(check.map(l=>l.name)).size,67);
for(const [i,l] of psd.children.flatMap(flat).entries()){
  assert.equal(l.name,check[i].name);
  assert.equal(sha256(l.imageData.data),sha256(check[i].imageData.data));
}
assert.equal(Object.keys(stage.poses).length,16);
writeFileSync(psdPath,bytes);
writeFileSync(manifestPath,JSON.stringify(stage,null,2)+'\n');
writeFileSync(join(qa,'wardrobe-faces.png'),review.toBuffer('image/png'));
console.log('Validated',check.length,'PSD layers;',Object.keys(stage.files).length,'unique vector layers.');
