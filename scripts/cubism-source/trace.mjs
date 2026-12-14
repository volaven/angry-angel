import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import sharp from 'sharp';
import { vectorizeRaw, ColorMode, Hierarchical, PathSimplifyMode } from '@neplex/vectorizer';
import { sha256 } from './common.mjs';

const settings={colorMode:ColorMode.Color,hierarchical:Hierarchical.Stacked,mode:PathSimplifyMode.Spline,
  cornerThreshold:60,spliceThreshold:45,lengthThreshold:4,maxIterations:5,pathPrecision:1,
  keyingThreshold:0,filterSpeckle:2,colorPrecision:7,layerDifference:11};

export async function tracePart(name,canvas,{qa,svg,runtime,scale,detail=false}){
  const {width:w,height:h}=canvas;
  const eye=name.includes("_Lid");
  const source=canvas.getContext('2d').getImageData(0,0,w,h).data;
  const opts={...settings,...(detail?{layerDifference:7,filterSpeckle:3,colorPrecision:7,lengthThreshold:3}:{}),...(eye?{filterSpeckle:1}:{})};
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
  return {rendered,stats:{paths:text.match(/<path /g).length,svgSha256:sha256(buf),textureSha256:sha256(texture)}};
}
