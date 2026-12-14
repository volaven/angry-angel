import type {Emotion} from './model';
import {duration, parameters, poses, type Cue, type Pose, type Actor} from './siyeon-motion';
import {createMesh} from './siyeon-mesh';
import {drawSkeleton,loadLayers} from './siyeon-skeleton';

type Request={actor?:Actor;pose:string;event:Cue;key:string;reduced:boolean;emotion?:Emotion};
type Renderer=Awaited<ReturnType<typeof createMesh>>;
const historyKey='siyeon-exam.motion.v1';

/** Presentation only. One clock and one model for the lifetime of the game. */
export class CharacterDirector {
 readonly element=document.createElement('div');
 private canvas=document.createElement('canvas');
 private fallback=new Image();
 private request:Request|null=null;
 private seen=new Set<string>();
 private mesh?:Renderer;
 private meshes=new Map<Actor,Promise<Renderer|null>>();
 private actor:Actor='siyeon';
 private layers?:Awaited<ReturnType<typeof loadLayers>>;
 private pose:Pose='idle';
 private guide=false;
 private raf=0;
 private paused=true;
 private clock=0;
 private last=0;
 private lastPaint=0;
 private cueAt=-10000;
 private media=matchMedia('(prefers-reduced-motion: reduce)');
 private loadVersion=0;

 constructor(private remember=true){
  if(remember)try{this.seen=new Set(JSON.parse(sessionStorage.getItem(historyKey)||'[]'));}catch{this.seen=new Set();}
  this.element.className='character-stage';
  this.element.dataset.rig='fallback';
  this.fallback.alt='문제요정 시연';this.fallback.draggable=false;
  this.canvas.setAttribute('aria-hidden','true');
  this.element.append(this.fallback,this.canvas);
  this.fallback.onerror=()=>{if(!this.fallback.src.endsWith('/characters/idle.png'))this.fallback.src='/characters/idle.png';};
  new ResizeObserver(()=>this.resize()).observe(this.element);
  this.media.addEventListener('change',()=>{this.setPaused(this.paused);this.paint();});
 }
 detach(){this.element.remove();}
 showBones(value:boolean){this.guide=value;this.element.dataset.bones=String(value);this.paint();}
 mount(slot:HTMLElement,request:Request){
  slot.replaceWith(this.element);
  const data=this.element.dataset;
  const actor=request.actor??'siyeon';
  const changed=this.request?.pose!==request.pose||this.actor!==actor;
  if(actor!==this.actor)this.mesh=undefined;
  this.actor=actor;
  data.actor=actor;
  this.fallback.alt=actor==='haerin'?'재수생 해린':'문제요정 시연';
  const changedKey=this.request?.key!==request.key;
  this.request=request;
  this.pose=poses.find(p=>p===request.pose)??'idle';
  data.pose=this.pose;
  if(!this.seen.has(request.key)){
   this.seen.add(request.key);
   if(this.seen.size>256)this.seen.delete(this.seen.values().next().value!);
   if(this.remember)try{sessionStorage.setItem(historyKey,JSON.stringify([...this.seen]));}catch{/* Optional visual history */}
   this.cueAt=this.reduced?-10000:this.clock;
   data.cue=request.event;
   data.phase=this.reduced?'idle':request.event;
   data.events=String(Number(data.events||0)+1);
  }else if(changedKey){
   this.cueAt=-10000;
   data.phase='idle';
  }
  if(changed)this.load();
  this.resize();
  this.setPaused(document.hidden||innerHeight>=innerWidth);
 }
 private get reduced(){return !!this.request?.reduced||this.media.matches;}
 setPaused(value:boolean){
  this.paused=value;this.element.dataset.paused=String(value);
  cancelAnimationFrame(this.raf);this.raf=0;this.last=0;
  if(!value&&!this.reduced&&this.element.isConnected)this.raf=requestAnimationFrame(this.tick);
 }
 private load(){
  const version=++this.loadVersion;
  const actor=this.actor;
  this.fallback.src='/characters/runtime/'+(actor==='haerin'?'haerin-':'')+this.pose+'.webp';
  if(this.mesh)return;
  this.layers=undefined;
  const data=this.element.dataset;
  data.loading='true';data.rig='fallback';data.renderer='static';
  // The inexpensive local layers can start playing while the GPU prepares the atlas.
  // Reuse both model instances, even when rapidly switching partners during decoding.
  if(!this.meshes.has(actor))this.meshes.set(actor,createMesh(actor).catch(()=>null));
  this.meshes.get(actor)!.then(render=>{
   if(!render||version!==this.loadVersion)return;
   this.mesh=render;this.layers=undefined;this.paint();
  });
  loadLayers(actor,this.pose).then(images=>{
   if(version!==this.loadVersion||this.mesh)return;
   this.layers=images;
   this.paint();
  }).catch(()=>{if(version===this.loadVersion&&!this.mesh)data.loading='false';});
 }
 private resize(){
  const r=this.element.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
  const w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
  if(w&&h&&(w!==this.canvas.width||h!==this.canvas.height)){this.canvas.width=w;this.canvas.height=h;}
  this.paint();
 }
 private tick=(time:number)=>{
  if(this.paused||!this.element.isConnected)return;
  if(this.last)this.clock+=Math.min(80,time-this.last);
  this.last=time;
  if(time-this.lastPaint>32){this.paint();this.lastPaint=time;}
  this.raf=requestAnimationFrame(this.tick);
 };
 private paint(){
  const ctx=this.canvas.getContext('2d'),r=this.request;
  if(!ctx||!r||(!this.layers&&!this.mesh))return;
  const w=this.canvas.width,h=this.canvas.height;
  const bust=innerHeight<=600&&document.body.dataset.screen==='play';
  const partner=this.actor==='haerin';
  const scale=bust?Math.min(w/(partner?394:366),h/235):Math.min(w/512,h/(partner?784:768));
  const emotion=r.emotion??'idle',age=this.clock-this.cueAt;
  const p=Math.min(1,Math.max(0,age/duration[emotion]));
  const params=parameters(this.clock,age,emotion,this.reduced,this.actor);
  const spark=!this.reduced&&r.event==='feedback'&&['correct','blush'].includes(emotion)?p:0;
  const entry=!this.reduced&&r.event==='enter'?48*(1-p)**3:0;
  const data=this.element.dataset;
  if(p===1&&data.phase!=='idle')data.phase='idle';
  ctx.clearRect(0,0,w,h);
  ctx.save();
  ctx.translate((w-512*scale)/2+entry*scale,bust?(partner?14*scale:0):h-768*scale);
  ctx.scale(scale,scale);
  try{
   this.mesh?.(ctx,this.pose,params);
   if(!this.mesh||this.guide||spark)drawSkeleton(ctx,this.actor,this.pose,params,this.mesh?null:this.layers!,this.guide,spark);
  }catch{
   if(this.mesh){this.mesh=undefined;this.meshes.set(this.actor,Promise.resolve(null));this.load();}
   else {this.layers=undefined;data.rig='fallback';data.renderer='static';}
   return;
  }finally{ctx.restore();}
  const renderer=this.mesh?'moc3':'layers';
  if(data.renderer!==renderer){data.renderer=renderer;data.rig='ready';data.loading='false';}
 }
}
