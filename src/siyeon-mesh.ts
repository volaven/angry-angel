import { poses, type Parameters, type Pose, type Actor } from './siyeon-motion';

const root='/characters/rigs/';
interface Evaluator {
  memory:WebAssembly.Memory;
  reserve:(size:number)=>number;
  load:()=>number;
  frame:(...args:number[])=>number;
  vertices:()=>number;
  data:()=>number;
}
async function read(name:string) {
  const r=await fetch(root+name);
  if(!r.ok)throw new Error('Missing '+name);
  return r;
}
function buildProgram(gl:WebGLRenderingContext) {
  const program=gl.createProgram()!;
  function attach(kind:number,src:string) {
    const shader=gl.createShader(kind)!;
    gl.shaderSource(shader,src);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(String(gl.getShaderInfoLog(shader)));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER,`
    attribute vec2 position;
    attribute vec2 uv;
    attribute float alpha;
    uniform vec4 viewport;
    uniform float uvHeight;
    varying highp vec2 tex;
    varying float opacity;
    void main(){
      gl_Position=vec4(position*viewport.xy+viewport.zw,0.,1.);
      tex=vec2(uv.x,uv.y*uvHeight);
      opacity=alpha;
    }`);
  attach(gl.FRAGMENT_SHADER,`
    precision mediump float;
    varying highp vec2 tex;
    varying float opacity;
    uniform sampler2D atlas;
    void main(){gl_FragColor=texture2D(atlas,tex)*opacity;}`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(String(gl.getProgramInfoLog(program)));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  for(const [name,n,offset] of [['position',2,0],['uv',2,8],['alpha',1,16]] as const){
    const i=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,n,gl.FLOAT,false,24,offset);
  }
  gl.uniform1i(gl.getUniformLocation(program,'atlas'),0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  return {viewport:gl.getUniformLocation(program,'viewport'),uvHeight:gl.getUniformLocation(program,'uvHeight')};
}

// One evaluator, one atlas set and one vertex buffer for the lifetime of the scene.
// The model is local and generated from the SVG layers in assets/siyeon-live2d.
export async function createMesh(actor:Actor) {
  if(!globalThis.WebAssembly)throw Error('No WebAssembly');
  const surface=document.createElement('canvas');
  const gl=surface.getContext('webgl',{alpha:true,depth:false,antialias:false,premultipliedAlpha:true});
  if(!gl)throw Error('No WebGL');
  const folder=actor==='haerin'?'haerin/':'vector/';
  const [wasm,moc,files]=await Promise.all([
    read('vector/siyeon.wasm').then(r=>r.arrayBuffer()),
    read(folder+(actor==='haerin'?'Haerin':'Siyeon')+'.moc3').then(r=>r.arrayBuffer()),
    read(folder+'textures.json').then(r=>r.json() as Promise<string[]>),
  ]);
  const {instance}=await WebAssembly.instantiate(wasm,{});
  const model=instance.exports as unknown as Evaluator;
  const ptr=model.reserve(moc.byteLength);
  new Uint8Array(model.memory.buffer,ptr,moc.byteLength).set(new Uint8Array(moc));
  if(model.load()!==1)throw Error('Invalid model');
  const {viewport,uvHeight}=buildProgram(gl);
  const pages=await Promise.all(files.map(async file=>{
    const img=new Image();
    img.src=root+folder+file;
    await img.decode();
    const max=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const compact=(navigator as Navigator & {deviceMemory?:number}).deviceMemory;
    const edge=Math.min(max,compact&&compact<=4?2048:img.naturalWidth);
    const ratio=img.naturalWidth/img.naturalHeight;
    const texture=gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    if(edge===img.naturalWidth){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    }else{
      const sample=document.createElement('canvas');
      sample.width=edge;sample.height=Math.round(edge/ratio);
      const raster=sample.getContext('2d')!;
      raster.imageSmoothingQuality='high';
      raster.drawImage(img,0,0,sample.width,sample.height);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sample);
      sample.width=sample.height=1;
    }
    if(gl.getError()!==gl.NO_ERROR)throw Error('Atlas upload failed');
    return {texture,ratio};
  }));
  return (ctx:CanvasRenderingContext2D,pose:Pose,p:Parameters)=>{
    if(gl.isContextLost())throw Error('Context lost');
    const {width:w,height:h}=ctx.canvas;
    if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h;gl.viewport(0,0,w,h);}
    const m=ctx.getTransform();
    gl.uniform4f(viewport,2*m.a/w,-2*m.d/h,2*m.e/w-1,1-2*m.f/h);
    const meshes=model.frame(poses.indexOf(pose),p.ParamBreath,p.ParamBodyAngleZ,p.ParamAngleZ,p.ParamAngleY,
      p.ParamArm,p.ParamHairFront,p.ParamEyeLOpen,p.ParamEyeROpen);
    const count=model.vertices();
    if(!meshes||count<3||count%3)throw Error('Invalid mesh');
    const v=new Float32Array(model.memory.buffer,model.data(),count*6);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);
    // Preserve authored draw order even where several body parts share an atlas.
    for(let i=0;i<count;){
      const page=v[i*6+5],start=i;
      if(!pages[page])throw Error('Unknown atlas page');
      while(i<count&&v[i*6+5]===page)i+=3;
      gl.uniform1f(uvHeight,pages[page].ratio);
      gl.bindTexture(gl.TEXTURE_2D,pages[page].texture);
      gl.drawArrays(gl.TRIANGLES,start,i-start);
    }
    ctx.save();ctx.resetTransform();ctx.drawImage(surface,0,0);ctx.restore();
  };
}
