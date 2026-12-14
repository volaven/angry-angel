import type { Emotion, Outfit } from './model';

export const poses = ['idle','question','sigh','contempt','ignore','correct','encourage','blush',
  'history-idle','history-blush','english-idle','english-blush',
  'casual-idle','casual-blush','aerobics-idle','aerobics-blush'] as const;
export type Pose = typeof poses[number];
export function siyeonPose(outfit:Outfit,emotion:Emotion):Pose {
  return outfit==='default' ? emotion : `${outfit}-${emotion==='blush'?'blush':'idle'}`;
}
export type Actor = 'siyeon'|'haerin';
export type Cue = 'enter'|'question'|'idle'|'feedback';
export type Parameters = {
  ParamBreath:number; ParamBodyAngleZ:number; ParamAngleZ:number; ParamAngleY:number;
  ParamArm:number; ParamHairFront:number; ParamEyeLOpen:number; ParamEyeROpen:number;
};
const rest:Parameters = {ParamBreath:0.5,ParamBodyAngleZ:0,ParamAngleZ:0,ParamAngleY:0,
  ParamArm:0,ParamHairFront:0,ParamEyeLOpen:1,ParamEyeROpen:1};
export const duration:Record<Emotion,number> = {
  idle:600, question:900, correct:1000, sigh:1200, contempt:1000, ignore:1100, blush:1200, encourage:900,
};
const ease = (t:number) => (t=Math.min(1,Math.max(0,t)), t*t*(3-2*t));
const bell = (t:number, start:number, peak:number, end:number) =>
  ease((t-start)/(peak-start)) * (1-ease((t-peak)/(end-peak)));

// All time comes from the character's suspendable clock. The left eye belongs to the actor.
export function parameters(time:number,age:number,emotion:Emotion,still=false,actor:Actor='siyeon'):Parameters {
  if(still) return {...rest};
  const t=age/duration[emotion], cycle=time%16000;
  const blink=(offset:number)=>Math.max(...[2400,6710,10080,10395,14300].map(start=>{
    const ms=cycle-start-offset;
    return ease(ms/66)*(1-ease((ms-100)/115));
  }));
  const w=time*Math.PI/8000, breath=(1-Math.cos(4*w))*.5;
  let tilt=.64*Math.sin(3*w)+.2*Math.sin(7*w);
  let up=1.2*Math.sin(4*w-.8), arm=.022*Math.sin(4*w-.4), lean=.26*Math.sin(2*w);
  let blinkCue=0;
  const lift=bell(t,0,.32,.88), settle=bell(t,.36,.65,1);
  switch(emotion){
    case 'idle': tilt-=3.4*lift; lean+=.9*lift; arm+=.18*settle; break;
    case 'question': tilt-=5*lift; up+=5*lift-7*settle; arm-=.42*lift-.17*settle; lean-=.85*settle; break;
    case 'correct': up+=6*bell(t,0,.16,.34)-24*bell(t,.16,.42,.78)+4*settle;
      tilt+=2.4*lift; arm-=.34*lift; lean+=.65*settle; blinkCue=bell(t,.25,.35,.51); break;
    case 'sigh': up-=24*bell(t,.08,.55,1); tilt+=5*settle; arm+=.11*settle; lean+=1.25*settle; break;
    case 'contempt': up+=22*lift; tilt-=5.5*lift; lean-=1.3*lift; arm-=.09*settle;
      blinkCue=bell(t,.04,.12,.25); break;
    case 'ignore': tilt-=6.3*lift; up+=12*settle; lean+=1.35*lift; arm+=.1*lift;
      blinkCue=bell(t,.09,.21,.47); break;
    case 'blush': tilt+=5.2*lift-2*settle; up-=16*settle; arm-=.17*lift; lean-=.85*lift;
      blinkCue=bell(t,.22,.37,.6); break;
    case 'encourage': tilt-=3.5*lift; up-=11*settle; arm-=.19*lift+.3*bell(t,.45,.68,.93); break;
  }
  const follow=.42*bell(t,.12,.54,.85)-.17*bell(t,.54,.8,1.15);
  if(actor==='haerin'){
    // The pencil comes up before her head turns, the ponytail settles a beat later.
    const flick=bell(t,.02,.2,.45)-.42*bell(t,.2,.5,.83);
    if(emotion==='question'||emotion==='encourage')arm-=.31*flick;
    if(emotion==='correct'){tilt-=4.1*settle;arm+=.37*flick;lean-=.8*lift;}
    if(emotion==='ignore')tilt-=1.8*settle;
    if(emotion==='sigh')arm+=.34*lift;
    if(emotion==='blush')up-=5*lift;
  }
  return {ParamBreath:breath,ParamBodyAngleZ:lean,ParamAngleZ:tilt,ParamAngleY:up,
    ParamArm:arm,ParamHairFront:.14*Math.sin(4*w-.65)+.08*Math.cos(3*w)+
      (['sigh','correct','blush'].includes(emotion)?1:-1)*follow+
      (actor==='haerin'?.14*Math.sin(6*w-.9)+.18*bell(t,.5,.75,1):0),
    ParamEyeLOpen:1-Math.max(blink(9),blinkCue),ParamEyeROpen:1-Math.max(blink(0),blinkCue)};
}
