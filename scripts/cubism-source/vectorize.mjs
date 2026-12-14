// Trace the registered, editable atlas layers. No raster data is embedded in SVG.
import { readPsd, writePsdBuffer } from 'ag-psd';
import { createCanvas, ImageData } from '@napi-rs/canvas';
import { vectorizeRaw, ColorMode, Hierarchical, PathSimplifyMode } from '@neplex/vectorizer';
import sharp from 'sharp';
import { join } from 'node:path';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { out, rigs, width, height, project, sha256 } from './common.mjs';

const art=join(out,'..','svg'), run=join(project,'public/characters/rigs/vector');
for(const folder of [art,run]) mkdirSync(folder,{recursive:true});
const record=JSON.parse(readFileSync(join(out,'parts.json'),'utf8'));
const psd=readPsd(readFileSync(join(out,record.file)),{useImageData:true,strict:true});
const merged=createCanvas(width,height), ctx=merged.getContext('2d');
const files={}, seen=new Map(), poses={};
const drawable = layer => layer.children ? layer.children.flatMap(drawable) : [layer];
const data=psd.children.flatMap(drawable);
const settings={colorMode:ColorMode.Color, hierarchical:Hierarchical.Stacked, mode:PathSimplifyMode.Spline,
  cornerThreshold:60, spliceThreshold:45, lengthThreshold:4, maxIterations:5, pathPrecision:1,
  keyingThreshold:0, filterSpeckle:2, colorPrecision:7, layerDifference:11};
for(const layer of data) {
  const name=layer.name, part=record.parts[name], {width:w,height:h}=part;
  let id=seen.get(part.rgba);
  if (!id) {
    id=name;
    seen.set(part.rgba,id);
    const body=name.endsWith('_Body'), lid=name.includes('_Lid');
    const scale=body?1:lid?2:1.5;
    const input=Buffer.from(layer.imageData.data);
    const {data:raw,info}=await sharp(input,{raw:{width:w,height:h,channels:4}})
        .resize(Math.round(w*scale),Math.round(h*scale),{fit:'fill'}).raw().toBuffer({resolveWithObject:true});
    for(let a=3;a<raw.length;a+=4) raw[a]=raw[a]<110?0:255;
    const trace=await vectorizeRaw(raw,{width:info.width,height:info.height},
        {...settings,...(body?{layerDifference:16,filterSpeckle:4,colorPrecision:6}:{}),...(lid?{filterSpeckle:1}:{})});
    const paths=trace.match(/<path d="[^"]+"[^>]*\/>/g);
    assert(paths?.length>0,id);
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+
      '" viewBox="0 0 '+info.width+' '+info.height+'" preserveAspectRatio="none"><g id="'+id+'">\n'+paths.join('\n')+'\n</g></svg>\n';
    writeFileSync(join(art,id+'.svg'),svg);
    const rendered=await sharp(Buffer.from(svg),{density:144}).resize(w,h,{fit:'fill'}).ensureAlpha().raw().toBuffer();
    const image=sharp(rendered,{raw:{width:w,height:h,channels:4}});
    const texture=await image.webp({quality:96,alphaQuality:100,smartSubsample:true}).toBuffer();
    writeFileSync(join(run,id+'.webp'),texture);
    files[id]={paths:paths.length,source:part.file,svgSha256:sha256(Buffer.from(svg)),textureSha256:sha256(texture)};
    console.log(id,paths.length,'paths',texture.length,'bytes');
    layer.imageData.data.set(rendered);
  } else layer.imageData.data.set(data.find(d=>d.name===id).imageData.data);
  if (part.active) {
    const tile=createCanvas(w,h);
    tile.getContext('2d').putImageData(new ImageData(layer.imageData.data,w,h),0,0);
    ctx.drawImage(tile,layer.left,layer.top);
  }
}
for(const [pose,rig] of Object.entries(rigs)) {
  const costume=rig.body.src.match(/body-(\w+)\.webp/)[1];
  const layer=name=>{
    const p=record.parts[name];
    return {asset:seen.get(p.rgba),rect:[p.left/2,p.top/2,p.width/2,p.height/2]};
  };
  const xy=pair=>[Math.round(pair[0]*512),Math.round(pair[1]*768)];
  poses[pose]={body:layer(costume+'_Body'),arm:layer(pose+'_Arm'),head:layer(pose+'_Head'),
    lids:pose==='sigh'?[]:['R','L'].map(side=>layer(pose+'_Lid'+side)),neck:xy(rig.neck),shoulder:xy(rig.shoulder),hand:xy(rig.hand)};
}
const manifest={sourceCommit:record.sourceCommit,canvas:[512,768],files,poses};
writeFileSync(join(art,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
psd.imageData=ctx.getImageData(0,0,width,height);
const bytes=writePsdBuffer(psd,{noBackground:true});
writeFileSync(join(out,'Siyeon_vector.psd'),bytes);
const reread=readPsd(bytes,{useImageData:true,strict:true}).children.flatMap(drawable);
assert.equal(reread.length,49);
for(const [i,l] of reread.entries()) assert.equal(sha256(l.imageData.data),sha256(data[i].imageData.data));
console.log('Verified',reread.length,'PSD layers from',seen.size,'unique SVG path groups.');
