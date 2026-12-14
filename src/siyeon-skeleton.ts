import manifest from '../assets/siyeon-live2d/svg/manifest.json';
import partner from '../assets/haerin/svg/manifest.json';
import type {Parameters,Pose,Actor} from './siyeon-motion';

export const models=manifest.poses;
type Layer={asset:string;rect:number[]};
type Model={body:Layer;head:Layer;arm:Layer;lids:Layer[];neck:Point;shoulder:Point;hand:Point;tail?:Layer;tailPivot?:Point};
function parts(actor:Actor,pose:Pose):Model{
  if(actor==='haerin')return partner.poses[pose as keyof typeof partner.poses]??partner.poses.idle;
  return models[pose];
}
type Point=number[];
type Images=Map<string,HTMLImageElement>;
const toRad=Math.PI/180;
export async function loadLayers(actor:Actor,pose:Pose) {
  const model=parts(actor,pose), images:Images=new Map();
  await Promise.all([model.body,model.arm,model.head,...model.lids,model.tail].map(async part=>{
    if(!part)return;
    const img=new Image();
    img.src='/characters/rigs/'+(actor==='haerin'?'haerin':'vector')+'/'+part.asset+'.webp';
    await img.decode();
    images.set(part.asset,img);
  }));
  return images;
}

function pivot(ctx:CanvasRenderingContext2D,[x,y]:Point,degrees:number) {
  ctx.translate(x,y);ctx.rotate(degrees*toRad);ctx.translate(-x,-y);
}

// Low-power fallback and landmark overlay use the same stage coordinates and
// driver values as the compiled model. The eyelids are siblings under the head.
export function drawSkeleton(ctx:CanvasRenderingContext2D,actor:Actor,pose:Pose,p:Parameters,
                              images:Images|null,guide:boolean,spark:number) {
  const spec=parts(actor,pose),haerin=actor==='haerin';
  // Match the smaller rotation range of the new folded-arm models in the native rig.
  const compact=haerin||pose.startsWith('casual-')||pose.startsWith('aerobics-');
  const neckRoll=compact?Math.max(-4,Math.min(4,p.ParamAngleZ*4/7)):p.ParamAngleZ;
  const sleeve=p.ParamArm*(compact?3:12);
  const shoulderLift=2.5*p.ParamBreath*Math.min(1,Math.max(0,(415-spec.shoulder[1])/180));
  const head=()=>{
    ctx.translate(0,-p.ParamAngleY*(compact?.08:.2)-2.5*p.ParamBreath);
    pivot(ctx,spec.neck,neckRoll);
  };
  const render=(part:Layer,alpha=1)=>{
    if(!images||alpha<=0)return;
    const [x,y,w,h]=part.rect;
    ctx.globalAlpha=alpha;ctx.drawImage(images.get(part.asset)!,x,y,w,h);ctx.globalAlpha=1;
  };
  const guideLine=(a:Point,b:Point)=>{
    if(!guide)return;
    ctx.save();
    const width=2.2/Math.max(.55,ctx.getTransform().a);
    ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
    ctx.lineCap='round';ctx.lineWidth=width*2.6;ctx.strokeStyle='#142339';ctx.stroke();
    ctx.lineWidth=width;ctx.strokeStyle='#f5c971';ctx.stroke();
    for(const [x,y] of [a,b]){
      ctx.beginPath();ctx.arc(x,y,width*2.4,0,2*Math.PI);ctx.fillStyle='#142339';ctx.fill();ctx.stroke();
    }
    ctx.restore();
  };
  ctx.save();
  const waist=[256,384];
  pivot(ctx,waist,p.ParamBodyAngleZ);
  if(spec.tail&&spec.tailPivot){
    ctx.save();head();pivot(ctx,spec.tailPivot,6*p.ParamHairFront-.8*neckRoll);
    render(spec.tail);
    if(guide)guideLine(spec.tailPivot,[381,145]);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(0,415);ctx.scale(1,1+p.ParamBreath*.008);ctx.translate(0,-415);
  render(spec.body);ctx.restore();
  ctx.save();
  ctx.translate(0,-shoulderLift);
  pivot(ctx,spec.shoulder,sleeve);
  render(spec.arm);
  const hand=ctx.getTransform().transformPoint({x:spec.hand[0],y:spec.hand[1]});
  ctx.restore();
  ctx.save();
  head();
  render(spec.head);
  for(const [i,lid] of spec.lids.entries())render(lid,1-(i===0?p.ParamEyeROpen:p.ParamEyeLOpen));
  ctx.restore();
  if(guide){
    guideLine(waist,spec.neck);
    guideLine(spec.neck,spec.shoulder);
    ctx.save();ctx.translate(0,-shoulderLift);pivot(ctx,spec.shoulder,sleeve);
    guideLine(spec.shoulder,spec.hand);
    ctx.restore();
    head();
    if(spec.tailPivot)guideLine(spec.neck,spec.tailPivot);
    const face=[spec.neck[0]+(haerin?-4:9),spec.neck[1]-(haerin?36:58)];
    guideLine(spec.neck,face);
    for(const {rect:[x,y,w,h]} of spec.lids)guideLine(face,[x+w/2,y+h/2]);
  }
  ctx.restore();
  if(spark>0&&spark<1) {
    const scale=ctx.getTransform().a;
    ctx.save();ctx.resetTransform();ctx.translate(hand.x,hand.y);ctx.scale(scale,scale);
    ctx.globalAlpha=Math.sin(spark*Math.PI);ctx.fillStyle='#fff5c8';ctx.strokeStyle='#c28b38';ctx.lineWidth=1.4;
    for(let i=0;i<6;i++){
      const dist=21+53*spark,x=Math.cos(i*1.047)*dist,y=Math.sin(i*1.047)*dist-17*spark;
      const r=i%2?4:7;
      ctx.beginPath();ctx.moveTo(x,y-r*1.5);ctx.quadraticCurveTo(x,y,x+r,y);ctx.quadraticCurveTo(x,y,x,y+r*1.5);
      ctx.quadraticCurveTo(x,y,x-r,y);ctx.quadraticCurveTo(x,y,x,y-r*1.5);ctx.fill();ctx.stroke();
    }
    ctx.restore();
  }
}
