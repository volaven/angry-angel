import { parameters, poses, duration } from '../src/siyeon-motion.ts';
import { mkdirSync,writeFileSync } from 'node:fs';
import {join} from 'node:path';

const haerin=process.argv.includes('--haerin');
const root=haerin?'assets/haerin/cubism':'assets/siyeon-live2d/cubism';
const cast=haerin?poses.slice(0,8):poses;
function emit(folder,name,content) {
  mkdirSync(join(root,folder),{recursive:true});
  writeFileSync(join(root,folder,name),JSON.stringify(content)+'\n');
}
for(const [index,pose] of cast.entries()){
  emit('expressions',pose+'.exp3.json',{Type:'Live2D Expression',FadeInTime:0,FadeOutTime:0,
    Parameters:[{Id:'ParamPose',Value:index,Blend:'Overwrite'}]});
}
for(const [name,ms] of Object.entries(duration)){
  const loop=name==='idle', seconds=loop?16:ms/1000, fps=30;
  const samples=Array.from({length:Math.round(seconds*fps)+1},(_,i)=>{
    const t=i/fps;
    return parameters(t*1000,loop?3000:t*1000,name,false,haerin?'haerin':'siyeon');
  });
  const curves=Object.keys(samples[0]).map(Id=>{
    const Segments=[0,+samples[0][Id].toFixed(5)];
    for(let i=1;i<samples.length;i++)Segments.push(0,+(i/fps).toFixed(6),+samples[i][Id].toFixed(5));
    return {Target:'Parameter',Id,Segments};
  });
  emit('motions',name+'.motion3.json',{Version:3,Meta:{Duration:seconds,Fps:fps,Loop:loop,
    AreBeziersRestricted:true,CurveCount:curves.length,TotalSegmentCount:curves.length*(samples.length-1),
    TotalPointCount:curves.length*samples.length,UserDataCount:0,TotalUserDataSize:0,
    FadeInTime:.08,FadeOutTime:.14},Curves:curves,UserData:[]});
}
console.log('Saved',cast.length,'expressions and',Object.keys(duration).length,'motion tracks.');
