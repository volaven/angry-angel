import {chromium} from '@playwright/test';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createRun,freshState,STORAGE_KEY} from '../src/model.ts';
import {poses} from '../src/siyeon-motion.ts';

const folder='reports/mobile-rig';
mkdirSync(folder,{recursive:true});
const app=process.env.RIG_DIST_URL??'http://127.0.0.1:4180/';
const preview=(process.env.RIG_DEV_URL??'http://127.0.0.1:4176/')+'previews/siyeon-rig/';
const browser=await chromium.launch({channel:'msedge',headless:true});
const errors=[];
const result={browser:browser.version(),physicalDeviceTested:false,officialCubismEditorTested:false};
const frame=async p=>createHash('sha256').update(await p.locator('.character-stage canvas').evaluate(c=>c.toDataURL())).digest('hex');
const checkErrors=p=>p.on('pageerror',e=>errors.push(String(e)));
const waitFor=async(p,mode)=>p.waitForSelector('.character-stage[data-renderer="'+mode+'"][data-loading="false"]',{timeout:15000});
const shot=(page,name)=>page.screenshot({path:folder+'/'+name+'.png'});
const screen=async(p,w,h)=>{await p.setViewportSize({width:w,height:h});await p.waitForTimeout(180);};
try {
 const p=await browser.newPage({viewport:{width:1080,height:650}});
 checkErrors(p);
 await p.goto(preview);
 await waitFor(p,'moc3');
 const faces=new Set();
 for(const pose of poses){
  await p.click('button[data-pose="'+pose+'"]');
  await p.waitForTimeout(180);
  await p.click('#pause');
  await p.waitForSelector('.character-stage[data-pose="'+pose+'"][data-paused="true"]');
  const coverage=await p.locator('.character-stage canvas').evaluate(c=>{
   const b=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let count=0;
   for(let i=3;i<b.length;i+=4)if(b[i]>50)count++;
   return count/(c.width*c.height);
  });
  assert.ok(coverage>.05&&coverage<.75,pose+' unexpected alpha '+coverage);
  faces.add(await frame(p));
 }
 assert.equal(faces.size,16);
 result.modelPoses=faces.size;
 const pause=await frame(p);
 await p.waitForTimeout(300);assert.equal(await frame(p),pause);
 await p.click('#pause');await p.waitForTimeout(350);assert.notEqual(await frame(p),pause);
 for (const pose of ['casual-idle','aerobics-idle','casual-blush','aerobics-blush']) {
  await p.click('button[data-pose="'+pose+'"]');
  await p.waitForSelector('.character-stage[data-pose="'+pose+'"][data-renderer="moc3"]');
  await p.waitForTimeout(810);
  await shot(p,pose);
 }
 await p.click('button[data-pose="question"]');await p.waitForTimeout(1050);
 await shot(p,'joints-off');
 await p.click('#bones');await p.click('#zoom');
 await shot(p,'joints-on');
 await p.click('#bones');await p.click('#zoom');
 await p.click('button[data-actor="haerin"]');
 await waitFor(p,'moc3');
 assert.equal(await p.locator('button[data-pose]').count(),8);
 for(const pose of poses.slice(0,8)){
  await p.click('button[data-pose="'+pose+'"]');
  await p.waitForSelector('.character-stage[data-actor="haerin"][data-pose="'+pose+'"][data-renderer="moc3"]');
  await p.waitForTimeout(220);
  faces.add(await frame(p));
 }
 assert.equal(faces.size,24);
 result.haerinPoses=faces.size-result.modelPoses;
 await p.click('button[data-pose="correct"]');await p.click('#zoom');await p.waitForTimeout(910);
 await shot(p,'haerin-grin');
 await p.click('#bones');await shot(p,'haerin-bones');
 await p.click('#bones');await p.click('#zoom');
 assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
 result.previewWrites=0;
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.waitForSelector('#pause:disabled');
 await p.waitForTimeout(90);
 const still=await frame(p);await p.waitForTimeout(320);assert.equal(still,await frame(p));
 result.poseControls=['pause','resume','reduced','skeleton','zoom'];
 for(const [w,h] of [[844,390],[667,375],[390,844]]){
  await screen(p,w,h);
  const outside=await p.locator('button').evaluateAll(list=>list.filter(b=>{
   const r=b.getBoundingClientRect();return r.bottom>innerHeight+1||r.right>innerWidth+1||r.left<0||r.top<0;
  }).map(b=>b.textContent));
  assert.deepEqual(outside,[],w+'x'+h+' buttons outside');
 }
 await p.close();
 const fallback=await browser.newPage();
 checkErrors(fallback);
 await fallback.route('**/siyeon.wasm',route=>route.abort());
 await fallback.goto(preview);
 await waitFor(fallback,'layers');
 for(const pose of ['casual-blush','aerobics-idle']){
  await fallback.click('button[data-pose="'+pose+'"]');
  await fallback.waitForSelector('.character-stage[data-pose="'+pose+'"][data-loading="false"][data-renderer="layers"]');
 }
 await fallback.click('button[data-actor="haerin"]');
 await waitFor(fallback,'layers');
 const body=await frame(fallback);
 await fallback.waitForTimeout(400);assert.notEqual(await frame(fallback),body);
 await fallback.route('**/characters/rigs/**',route=>route.abort());
 await fallback.reload();await waitFor(fallback,'static');
 await fallback.waitForFunction(()=>document.querySelector('.character-stage img').naturalWidth>0);
 await fallback.close();
 result.fallbacks=['layers','static'];
 const ctx=await browser.newContext({viewport:{width:844,height:390},hasTouch:true});
 const game=await ctx.newPage();checkErrors(game);
 await game.goto(app);await waitFor(game,'moc3');
 await game.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await game.waitForFunction(()=>navigator.serviceWorker.controller!==null);
 await ctx.setOffline(true);await game.reload();
 await waitFor(game,'moc3');await game.waitForTimeout(700);
 await shot(game,'entry-offline');
 for(const [width,height] of [[568,320],[667,375],[915,364],[844,390],[1024,768],[1440,900]]){
  await screen(game,width,height);
  for(const selector of ['.entry-cta','.companion','.app-header button','.hero-title']){
   assert.ok(await game.locator(selector).evaluateAll(list=>list.length&&list.every(b=>{
    const r=b.getBoundingClientRect();return r.top>=-1&&r.left>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1;
   })),width+'x'+height+' '+selector);
  }
 }
 await screen(game,844,390);
 await game.tap('[data-action="companion:haerin"]');await waitFor(game,'moc3');
 await game.reload();
 await game.waitForSelector('[data-actor="haerin"][data-renderer="moc3"]',{timeout:8000});
 await shot(game,'haerin-entry');
 await game.tap('[data-action="home"]');
 await game.tap('[data-action="wardrobe"]');
 assert.equal(await game.locator('button.outfit:enabled').count(),4);
 for (const [id,w,h] of [['casual',667,375],['aerobics',844,390]]) {
  await screen(game,w,h);
  await game.tap('[data-action="outfit:'+id+'"]');
  await game.reload();
  await game.waitForSelector('[data-action="outfit:'+id+'"][aria-pressed="true"]');
  const outfit=await game.evaluate(k=>JSON.parse(localStorage.getItem(k)).character,STORAGE_KEY);
  assert.equal(outfit.actor,'siyeon');
  assert.equal(outfit.outfit,id);
  assert.equal(outfit.affinity,0);
  assert.ok(await game.locator('button.outfit img').evaluateAll(async imgs=>{
   await Promise.all(imgs.map(img=>img.decode()));return imgs.every(img=>img.naturalWidth>0);
  }));
  await shot(game,'outfits-'+id);
  await game.tap('[data-action="back"]');
  await game.tap('[data-action="back"]');
  await game.waitForSelector('.character-stage[data-pose="'+id+'-idle"][data-renderer="moc3"]');
  await game.waitForTimeout(850);
  await shot(game,'entry-'+id);
  await game.tap('[data-action="home"]');
  await game.tap('[data-action="wardrobe"]');
 }
 await game.tap('[data-action="page:1"]');
 assert.equal(await game.locator('button.outfit:disabled').count(),2);
 await game.tap('[data-action="page:0"]');
 await game.tap('[data-action="outfit:default"]');
 await game.tap('[data-action="companion:haerin"]');
 const choice=await game.evaluate(k=>JSON.parse(localStorage.getItem(k)),STORAGE_KEY);
 assert.equal(choice.character.actor,'haerin');assert.equal(choice.attempts.length,0);
 await shot(game,'characters');
 result.selection={restored:true,freeOutfits:['default','casual','aerobics'],lockedOutfits:2,attempts:choice.attempts.length};
 const q=JSON.parse(readFileSync('src/bank.json','utf8')).filter(q=>q.verified);
 assert.equal(q.length,80);
 const state=freshState();state.settings.fastGuard=false;state.run=createRun(state,q.slice(0,5),'study');
 state.character.actor='haerin';
 await game.addInitScript(({state,key})=>{
  if(sessionStorage.getItem('usedFixture'))return;
  sessionStorage.setItem('usedFixture','1');
  localStorage.setItem(key,JSON.stringify(state));
  localStorage.setItem('siyeon-exam.ui.v1',JSON.stringify({current:{screen:'play'},stack:[],pages:{}}));
 },{state,key:STORAGE_KEY});
 await game.reload();await waitFor(game,'moc3');
 await game.waitForSelector('.paged-reader[data-ready=true]');
 await game.waitForTimeout(550);
 await shot(game,'study-offline');
 const tap=async a=>{
  const b=game.locator('[data-action="'+a+'"]:visible').first();
  for(let n=0;n<20&&!await b.count();n++){
   const after=game.locator('[data-turn="1"]:visible').first();
   if(!await after.count()||await after.isDisabled())break;
   await after.tap();
  }
  await b.tap({timeout:3000});
 };
 for(let i=0;i<4;i++){
  await tap('tab:answers');
  await tap('answer:'+(i===3?q[i].answer:q[i].answer%4+1));
  const pose=['sigh','contempt','ignore','correct'][i];
  await game.waitForSelector('.character-stage[data-renderer="moc3"][data-pose="'+pose+'"]');
  assert.equal(await game.locator('.character-stage').getAttribute('data-actor'),'haerin');
  assert.equal(await game.locator('.cutin b').first().innerText(),'해린');
  await game.waitForTimeout(450);
  await shot(game,pose);
  if(i!==3){await tap('close');await tap('next');}
 }
 await game.reload();await waitFor(game,'moc3');
 assert.equal(await game.locator('.character-stage').getAttribute('data-pose'),'correct');
 assert.equal(await game.locator('.character-stage').getAttribute('data-events'),null);
 const saved=await game.evaluate(k=>JSON.parse(localStorage.getItem(k)),STORAGE_KEY);
 assert.equal(saved.attempts.length,4);assert.equal(saved.run.id,state.run.id);
 assert.equal(saved.run.wrongStreak,0);
 result.offline={entry:true,study:true,renderer:'moc3',attempts:saved.attempts.length,restored:true};
 assert.deepEqual(errors,[]);
 writeFileSync(folder+'/browser.json',JSON.stringify(result,null,2)+'\n');
 console.log('PASS',result);
}finally{await browser.close();}
