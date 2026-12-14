import './style.css';
import './paged-ui.css';
import './landscape-ui.css';
import './game-ui.css';
import './image-ui.css';
import './companions.css';
import {haerinDialogue,haerinGentle} from './haerin-dialogue';
import {CharacterDirector} from './character-director';
import {siyeonPose} from './siyeon-motion';
const director=new CharacterDirector();
const isAndroidBundle=location.hostname==='appassets.androidplatform.net';
import {subjectArt} from './subject-art';
import {needsRotation,syncOrientation} from './landscape';
import {mountBooks,documentDeck,turnFocusedPage,openZoom,closeZoom,refreshZoom,isZoomOpen} from './paged-reader';
import {lessonView,type LessonTab} from './lesson-view';
import {SCREENS,isLandscapePhone,renderButton,type ScreenId} from './ui-contract';
import {loadNavigation,navigate,goBack,UI_STORAGE_KEY} from './navigation';
import {answerInput} from './activity-input';
const navigation=loadNavigation(localStorage.getItem(UI_STORAGE_KEY));
navigation.reading ||= {}; navigation.lessonTabs ||= {};
const tabKey=()=>state.run?state.run.id+'/'+state.run.ids[state.run.index]:'';

import rawBank from './bank.json';
import {SUBJECTS,STORAGE_KEY,OUTFITS,equipOutfit,loadState,freshState,createRun,answerQuestion,nextQuestion,finishRun,score,dailyQuest,localDate,type AppState,type ExamQuestion,type Emotion,type StudyRun} from './model';
import {dialogue,gentle} from './dialogue';
const bank=rawBank as ExamQuestion[];const app=document.querySelector<HTMLDivElement>('#app')!;
let state:AppState;try{state=loadState(localStorage.getItem(STORAGE_KEY))}catch{app.innerHTML='<main><h1>학습 기록을 안전하게 복구해야 합니다.</h1><p>기존 기록은 덮어쓰지 않았습니다. 저장 데이터를 내보낸 뒤 확인해 주세요.</p><button id="recover">원본 기록 내려받기</button></main>';document.querySelector('#recover')!.addEventListener('click',()=>download(localStorage.getItem(STORAGE_KEY)||'','siyeon-recovery.json'));throw Error('Storage recovery required');}
let screen:ScreenId=navigation.current.screen,emotion:Emotion='idle',line=dialogue.idle[0],cutin=false,settingsBack:ScreenId='home',notice='',previewId:string|undefined=navigation.current.previewId;
const escape=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const button=renderButton;
const wrong=()=>Object.values(state.wrong).filter(w=>w.active);
function save(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));notice='';queuePushSync();}catch{notice='저장 공간이 부족합니다. 기록을 내보내고 공간을 확보해 주세요.';}}
const actor=()=>state.character.actor==='haerin'?'haerin':'siyeon';
const actorName=()=>actor()==='haerin'?'해린':'시연';
function say(e:Emotion,n:number){
 const partner=actor()==='haerin';
 if(state.settings.gentle)return (partner?haerinGentle:gentle)[e];
 return (partner?haerinDialogue:dialogue)[e][n];
}
function react(e:Emotion,idx?:number){emotion=e;line=say(e,idx??Math.floor(Math.random()*3));cutin=!state.settings.reducedMotion&&screen==='play';}
function pose(e:Emotion){
 return actor()==='haerin'?e:siyeonPose(state.character.outfit,e);
}
function reaction(){return cutin?`<section class="cutin" role="status" aria-label="${actorName()}의 판정 반응"><div class="dialogue-heading"><b>${actorName()}</b>${button('닫기','close','plain',`aria-label="${actorName()} 반응 닫기"`)}</div><p>${escape(line)}</p></section>`:'';}
function character(){return `<aside class="character ${cutin?'has-reaction':''}" aria-label="${actorName()}"><div data-character-slot></div><div class="dialogue" role="status"><b>${actorName()}</b><p>${escape(line)}</p></div><div class="desktop-reaction">${reaction()}</div></aside>`;}
function header(){const spec=SCREENS[screen],r=state.run,q=r&&bank.find(q=>q.id===r.ids[r.index]);const affinity=screen==='wardrobe'?`<span class="wardrobe-affinity">호감도 ${state.character.affinity} / 100 · 하루 최대 10점</span>`:'';
 const info=screen==='play'&&r&&q?`<div class="lesson-meta"><strong>${escape(q.subject)}</strong><small>${q.year} · ${q.number}번</small><span class="progress">${r.index+1} / ${r.ids.length}</span>${r.deadline?'<time id="clock"></time>':''}</div>`:`<div class="brand"><span>${spec.title}</span>${affinity}</div>`;return `<header class="app-header"><div class="back-slot">${screen!=='entry'?button('←','back','icon','aria-label="뒤로 가기"'):''}</div>${info}<nav aria-label="화면 조작">${screen==='play'?button('일시정지','pause','icon'):screen!=='settings'?button('설정','settings','icon'):''}</nav></header>`;}
function title(_kicker:string,text:string,sub=''){return `<div class="section-title"><h1>${text}</h1>${sub?`<p>${sub}</p>`:''}</div>`;}
function switcher(){
 const outfit=state.character.outfit;
 const choices=[['siyeon','시연',siyeonPose(outfit,'idle')],['haerin','해린','haerin-idle']];
 return `<div class="companion-switch" role="group" aria-label="함께 공부할 캐릭터">${choices.map(([id,name,src])=>
  button(`<span class="companion-face"><img src="/characters/runtime/${src}.webp" alt=""></span>${name}`,'companion:'+id,
   actor()===id?'primary companion':'companion',`aria-pressed="${actor()===id}" aria-label="${name} 선택"`)).join('')}</div>`;
}
function entry(){return `<section class="entry-grid"><div class="entry-copy"><p class="entry-info">국가직 9급 · 일반행정</p><h1 class="hero-title">합격하시든가,<br><em>쓰레기로</em><br>남으시든가.</h1>${switcher()}${button('문제 풀기 <span aria-hidden="true">→</span>','home','primary entry-cta','aria-label="문제 풀기 · 학습 메뉴 열기"')}</div><div class="entry-art"><div data-character-slot></div></div></section>`;}
function home(){const today=state.attempts.filter(a=>localDate(a.at)===localDate());return title('THE STUDY ROOM','오늘도, 한 문제 앞으로.',`${localDate()} · 오늘 ${today.length}문제 완료`)+`<div class="hub-utility">${state.run&&!state.run.finishedAt?button('이어하기 →','continue','primary resume'): '<span>당신의 공부를 시작하세요.</span>'}</div><div class="selection-grid hub-cards">${[
 ['01','오늘의 과제',`새 문제 ${state.settings.dailyNew}개 · 복습 최대 ${state.settings.dailyReview}개`,'daily'],
 ['02','과목 학습','한 과목씩, 확실하게','subjects'],['03','실전 모의고사','두 번의 시험 · 원문 검수 중','mocks'],['04','폐기물 보관소',`복습할 문제 ${wrong().length}개`,'wrong']
 ].map(([no,name,sub,action])=>button(`<img class="menu-art" src="/ui-v3/${({daily:'assignment',subjects:'books',mocks:'exam',wrong:'waste'} as Record<string,string>)[action]}.webp" alt=""><span class="menu-no">${no}</span><b>${name}</b><small>${sub}</small><span class="card-arrow" aria-hidden="true">↗</span>`,action,'menu-card')).join('')}</div><nav class="aux-menu" aria-label="보조 메뉴">${button('캐릭터 선택','wardrobe')}${button('학습 기록','history')}${button('설정','settings')}${button('원문 검수 현황','sources')}</nav>`;}
function pager(page:number,total:number){return `<nav class="pager" aria-label="메뉴 페이지">${button('← 이전','page:'+Math.max(0,page-1),'',page===0?'disabled':'')}<span aria-live="polite">${page+1} / ${total}</span>${button('다음 →','page:'+Math.min(total-1,page+1),'',page===total-1?'disabled':'')}</nav>`;}
function subjects(){const page=Math.min(1,navigation.current.page);return title('SUBJECT STUDY','어느 책부터 펼칠까요?','새 문제를 먼저, 한 번에 10문항씩.')+`<div class="selection-grid subjects">${SUBJECTS.slice(page*4,page*4+4).map((name,j)=>{const i=page*4+j;const qs=bank.filter(q=>q.subject===name&&q.verified);const art=subjectArt[name];return button(`${art?`<span class="subject-art"><img src="/ui-v4/${art.id}.webp" alt="" title="${art.description}"></span>`:`<span class="menu-no">0${i+1}</span>`}<span class="subject-caption"><b>${name}</b><small>${qs.length?`${qs.length}문항 · 2024 / 2025`:'잠김 · 원문·해설 검수 대기'}</small>${qs.length?'<span class="card-status">10문항 시작 →</span>':''}</span>`,'subject:'+name,'menu-card subject-card'+(art?' illustrated':''),qs.length?'':'disabled')}).join('')}${Array.from({length:page===1?3:0},()=>'<div class="empty-card-slot" aria-hidden="true"></div>').join('')}</div>`+pager(page,2);}
function mocks(){return title('MOCK EXAM','실전에서는, 답을 알려주지 않아요.','5과목 100문항 · 제출 전 답안 수정 가능')+`<div class="selection-grid two">${[2024,2025].map(y=>{const n=bank.filter(q=>q.year===y&&q.verified).length;return button(`<span class="eyebrow">국가직 9급 일반행정</span><b>${y}</b><span>${y===2024?'가형 · 100분':'나형 · 110분'}</span><small>검수 완료 ${n} / 100문항</small><span class="card-status">${n===100?'모의고사 시작 →':'잠김 · 전체 원문·정답 검수 대기'}</span>`,'mock:'+y,'menu-card',n===100?'':'disabled')}).join('')}</div>`;}
function studyStart(mode:StudyRun['mode'],qs:ExamQuestion[],additional=false){if(state.run&&!state.run.finishedAt&&!confirm('진행 중인 학습을 마치지 않고 새 학습을 시작할까요? 현재 답안은 기록에 남습니다.'))return;try{state.run=createRun(state,qs,mode,Date.now(),additional);save();navigation.locations.play={screen:'play',page:0,scroll:0,panelScroll:0};screen='play';react('question');cutin=false;render();}catch(e){notice=(e as Error).message;render();}}
function play(){const r=state.run;if(!r)return subjects();const q=bank.find(q=>q.id===r.ids[r.index])!;const tab=(navigation.lessonTabs![tabKey()]||'passage') as LessonTab;return lessonView(q,r,tab,character());}

function result(){const r=state.run!;const value=score(r,bank);return `<section class="result paper">${title('SESSION COMPLETE','오늘의 기록은 남았습니다.')}<strong class="score">${value}<small>점</small></strong><p>${r.ids.length}문항 중 ${r.ids.filter(id=>r.answers[id]===bank.find(q=>q.id===id)?.answer).length}문항 정답</p><p>미응답과 오답은 폐기물 보관소에서 다시 만나요.</p>${button('복습할 문제 보기','wrong','primary')}${button('서고로 돌아가기','home')}<details><summary>문항별 결과</summary>${r.ids.map(id=>{const q=bank.find(q=>q.id===id)!;return `<p>${q.subject} ${q.number}번 · 내 답 ${r.answers[id]||'미응답'} / 정답 ${q.answer} ${button('해설','inspect:'+id,'text-button')}</p>`}).join('')}</details></section>`;}
function wrongScreen(){return title('WASTE ARCHIVE','폐기물 보관소',state.settings.gentle?'복습하면 활성 목록에서 정리됩니다.':'아직 못 치운 문제가 '+wrong().length+'개나 있네요. 오늘은 비워 보시죠.')+button('최대 5문제 복습하기','review','primary',wrong().length?'':'disabled')+`<div class="wrong-list">${wrong().map(w=>{const q=bank.find(q=>q.id===w.questionId);return q?`<article class="paper"><span class="crumpled">▤</span><div><b>${q.subject} · ${q.year}년 ${q.number}번</b><p>오답 ${w.wrongCount}회</p></div>${button('복습','review:'+q.id)}</article>`:''}).join('')||'<p class="empty">보관소가 비어 있어요. 이 상태를 유지하세요.</p>'}</div>`;}
function settings(){const s=state.settings;return title('PREFERENCES','당신의 공부 방식')+`<section class="settings paper">${([['gentle','순화 모드','독설 대신 차분한 피드백을 표시합니다.'],['reducedMotion','연출 줄이기','컷인과 움직임을 줄입니다.'],['fastGuard','빠른 응답 감지','새 문제의 연속 빠른 응답에 3초 읽기 시간을 둡니다.']] as const).map(([key,label,desc])=>`<label class="setting-row"><span><b>${label}</b><small>${desc}</small></span><input type="checkbox" data-setting="${key}" ${s[key]?'checked':''}></label>`).join('')}<label class="setting-row">하루 새 문제 <input type="number" min="1" max="100" value="${s.dailyNew}" data-setting="dailyNew"></label><label class="setting-row">하루 복습 <input type="number" min="0" max="50" value="${s.dailyReview}" data-setting="dailyReview"></label><p>오늘 확정한 과제는 유지하고 다음 날부터 적용합니다.</p>${isAndroidBundle?'':`<h2>복습 알림</h2><label class="setting-row">알림 시각 <input type="time" value="${s.notifyTime}" data-setting="notifyTime"></label><label class="setting-row">독설 알림 허용 <input type="checkbox" data-setting="harshPush" ${s.harshPush?'checked':''}></label><p>기본 잠금화면 문구: 시연이 복습을 기다리고 있어요.</p>${button(state.notification.enabled?'알림 끄기':'알림 켜기',state.notification.enabled?'push-off':'push-on')}`}${button('기록 내보내기','export')}${button('돌아가기','settings-back','primary')}<p id="push-status" role="status"></p></section>`;}
function wardrobe(){
 const c=state.character;
 const pages=[['default','haerin','casual','aerobics'],['history','english']] as const;
 const page=navigation.current.page===1?1:0;
 return `<div class="selection-grid companions${page?' affinity-outfits':''}" role="group" aria-label="함께 공부할 사람">${pages[page].map(id=>{
   const {name,min}=id==='haerin'?{name:'재수생 라이벌',min:0}:OUTFITS[id];
   const equipped=actor()==='haerin'?id==='haerin':id===c.outfit;
   const art=id==='haerin'?'haerin-idle':siyeonPose(id,'idle');
   return button(`<span class="outfit-art"><img src="/characters/runtime/${art}.webp" alt=""></span>
      <b>${id==='haerin'?'해린':'시연'}</b><small>${name}</small><span class="card-status">${equipped?'✓ 선택 중':c.affinity<min?min+'점 해금':'선택하기'}</span>`,
    id==='haerin'?'companion:haerin':'outfit:'+id,'menu-card outfit',
    `${c.affinity<min?'disabled':''} aria-pressed="${equipped}"`);
  }).join('')}</div><div class="wardrobe-footer"><p>정답 5콤보마다 1점 · 호감도 10점에 수줍은 표정 해금</p>${pager(page,pages.length)}</div>`;
}
function history(){return title('STUDY LOG','노력은 지워지지 않아요.')+`<div class="stats"><div><b>${state.attempts.length}</b>전체 응답</div><div><b>${new Set(state.attempts.map(a=>a.questionId)).size}</b>경험한 문제</div><div><b>${state.attempts.filter(a=>a.correct).length}</b>정답 기록</div></div><div class="paper">${[...state.attempts].reverse().map(a=>{const q=bank.find(q=>q.id===a.questionId);return `<p>${new Date(a.at).toLocaleString('ko')} · ${q?.subject} ${q?.number}번 · ${a.correct?'정답':'복습 필요'} · ${a.mode==='review'?'복습':'학습'}</p>`}).join('')||'아직 학습 기록이 없습니다.'}</div>`;}
function sources(){return title('SOURCE AUDIT','원문과 검수 현황','추론한 정답은 출제하지 않습니다. 미검수 문항은 학습에서 제외합니다.')+`<div class="paper"><p>수집 ${bank.length}문항 · 출제 가능 ${bank.filter(q=>q.verified).length}문항</p><p>공식 최종정답 게시물: <a target="_blank" href="https://gongmuwon.gosi.kr/oprut/EvmArPrblmCransGdDtl.do?bbsId=BBSMSTR_000000000138&pstId=4464">2024</a> / <a target="_blank" href="https://gongmuwon.gosi.kr/oprut/EvmArPrblmCransGdDtl.do?bbsId=BBSMSTR_000000000138&pstId=4704">2025</a></p><p>공식 문서 사본과 게시물의 파일명·용량을 대조했습니다. 원문·해설 검수 결과는 아래에 표시합니다.</p>${SUBJECTS.map(s=>`<h2>${s}</h2>${[2024,2025].map(y=>`<p>${y}: ${bank.filter(q=>q.year===y&&q.subject===s&&q.verified).length}/20 · <a href="/exams/${y}-${SUBJECTS.indexOf(s)}.pdf" target="_blank">원문</a></p>`).join('')}`).join('')}</div>`;}
function inspect(){const q=bank.find(q=>q.id===previewId)!;return `<article class="paper">${title('ANSWER REVIEW',q.subject+' '+q.number+'번')}${q.images.map(src=>`<img class="review-image" src="${src}" alt="문제 원문">`).join('')}<h2>정답 ${q.answer}번</h2><p>${escape(q.explanation)}</p>${button('돌아가기','result')}</article>`;}
function captureLocation(){navigation.current.scroll=0;navigation.current.panelScroll=0;}
function persistUI(){try{localStorage.setItem(UI_STORAGE_KEY,JSON.stringify(navigation));}catch{/* Does not overwrite learning storage. */}}
function pause(){return `<section class="paper pause-screen">${title('TAKE A BREATH','잠시 쉬어가세요.',state.run?.mode==='mock'?'실전 모의고사의 종료 시각은 그대로 유지됩니다.':'답안과 읽던 위치를 보관했습니다.')}<div class="pause-actions">${button('학습으로 돌아가기','back','primary')}${button('학습 메뉴','home')}${button('설정','settings')}</div></section>`;}
function render(){
 if(screen==='inspect'&&!bank.some(q=>q.id===previewId))screen='history';if(screen==='play'&&!state.run)screen='home';if(screen==='play'&&state.run?.finishedAt)screen='result';
 if(screen!==navigation.current.screen)navigate(navigation,screen);if(screen==='inspect')navigation.current.previewId=previewId;
 document.documentElement.classList.toggle('reduced',state.settings.reducedMotion);document.body.dataset.screen=screen;document.body.dataset.layout=SCREENS[screen].layout;
 const content=({entry,home,subjects,mocks,play,result,wrong:wrongScreen,settings,wardrobe,history,sources,inspect,pause} as Record<ScreenId,()=>string>)[screen]();
 const managed=['result','wrong','settings','history','sources','inspect','pause'].includes(screen);
 director.detach();
 app.innerHTML=header()+`<main id="main-content" tabindex="-1" class="${managed?'managed':''}">${notice?`<p role="alert" class="notice">${escape(notice)}</p>`:''}${managed?documentDeck(content,screen+'/'+(screen==='inspect'?previewId:'')):content}</main>`;
 const slot=app.querySelector<HTMLElement>('[data-character-slot]');
 if(slot){
  const r=state.run,e=screen==='entry'?'idle':emotion;
  const key=screen==='entry'?'entry':`${r?.id}/${r?.ids[r.index]}/${e}`;
  director.mount(slot,{actor:actor(),emotion:e,pose:pose(e),event:screen==='entry'?'enter':e==='question'?'question':e==='idle'?'idle':'feedback',
    key:actor()==='haerin'?'haerin/'+key:key,reduced:state.settings.reducedMotion});
 }
 layout();
 if(!needsRotation(innerWidth,innerHeight))void mountBooks(navigation.reading!,persistUI);

 persistUI();
}
function layout(){director.setPaused(document.hidden||needsRotation(innerWidth,innerHeight)||!['entry','play'].includes(screen));syncOrientation(app,state.run&&!state.run.finishedAt?state.run.deadline:undefined);document.documentElement.classList.toggle('landscape-phone',isLandscapePhone(innerWidth,innerHeight));document.documentElement.classList.toggle('portrait-phone',innerWidth<=700&&innerHeight>=innerWidth);}
layout();let resizeTimer:ReturnType<typeof setTimeout>;window.addEventListener('resize',()=>{last=performance.now();layout();clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(needsRotation(innerWidth,innerHeight))return;void mountBooks(navigation.reading!,persistUI);refreshZoom();},120);});
document.addEventListener('keydown',e=>{if(needsRotation(innerWidth,innerHeight)||isZoomOpen()||/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName))return;if(e.key==='PageDown'||e.key==='PageUp'){e.preventDefault();turnFocusedPage(e.key==='PageDown'?1:-1);}});
function download(text:string,name:string){
 if(isAndroidBundle && 'SiyeonExport' in window){
  (window as Window & {SiyeonExport:{save:(name:string,text:string)=>void}}).SiyeonExport.save(name,text);return;
 }
 const u=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
document.addEventListener('click',async event=>{if(needsRotation(innerWidth,innerHeight))return;const b=(event.target as HTMLElement).closest<HTMLButtonElement>('[data-action]');if(!b||b.disabled)return;last=performance.now();captureLocation();const [action,value]=b.dataset.action!.split(':');const r=state.run;
 if(action==='zoom'){openZoom(value);return;}if(action==='zoom-close'){closeZoom();return;}
 if(action==='tab'){if(!['passage','answers','explanation','source','map'].includes(value))return;navigation.lessonTabs![tabKey()]=value;render();return;}
 cutin=false;
 if(action==='answer'&&r){const q=bank.find(q=>q.id===r.ids[r.index])!;if(answerInput(r,q,Number(value),Date.now(),screen!=='play'||document.hidden).kind==='blocked')return;const e=answerQuestion(state,q,Number(value));save();if(e)react(e,r.lockedUntil>Date.now()?0:undefined);if(r.graded[q.id]&&r.mode!=='mock')navigation.lessonTabs![tabKey()]='explanation';render();if(r.graded[q.id])app.querySelector<HTMLElement>('.explanation')?.focus({preventScroll:true});return;}
 if(action==='next'){navigation.current.panelScroll=0;navigation.current.scroll=0;nextQuestion(state,bank);save();if(state.run?.finishedAt)screen='result';else react('question');cutin=false;}
 else if(action==='continue'){screen='play';restoreReaction();}
 else if(action==='subject'){const seen=new Set(state.attempts.map(a=>a.questionId));const qs=bank.filter(q=>q.subject===value&&q.verified);const unseen=qs.filter(q=>!seen.has(q.id));studyStart('study',(unseen.length?unseen:qs).slice(0,10),!unseen.length);return;}
 else if(action==='daily'){const quest=dailyQuest(state,bank);const ids=quest.newIds.filter(id=>!state.attempts.some(a=>a.questionId===id&&localDate(a.at)===localDate()));if(ids.length)studyStart('daily',ids.map(id=>bank.find(q=>q.id===id)!));else if(quest.reviewIds.some(id=>state.wrong[id]?.active))studyStart('review',quest.reviewIds.filter(id=>state.wrong[id]?.active).map(id=>bank.find(q=>q.id===id)!));else studyStart('study',bank.filter(q=>q.verified).slice(0,state.settings.dailyNew),true);return;}
 else if(action==='mock'){if(bank.filter(q=>q.year===Number(value)&&q.verified).length!==100)return;studyStart('mock',bank.filter(q=>q.year===Number(value)&&q.verified).sort((a,b)=>SUBJECTS.indexOf(a.subject)-SUBJECTS.indexOf(b.subject)||a.number-b.number));return;}
 else if(action==='review'){const ids=value?[value]:wrong().slice(0,5).map(w=>w.questionId);studyStart('review',ids.map(id=>bank.find(q=>q.id===id)!));return;}
 else if(action==='submit'&&r){if(!confirm(`미응답 ${r.ids.filter(id=>!r.answers[id]).length}문항입니다. 제출할까요?`))return;finishRun(state,bank);save();screen='result';react(score(r,bank)>=80?(state.character.affinity>=10?'blush':'correct'):'encourage',1);cutin=false;}
 else if(action==='goto'&&r){r.index=Number(value);save();}
 else if(action==='prev'&&r){r.index=Math.max(0,r.index-1);save();}
 else if(action==='mocknext'&&r){r.index=Math.min(r.ids.length-1,r.index+1);save();}
 else if(action==='settings'){settingsBack=screen;screen='settings';}
 else if(action==='settings-back'||action==='back'){goBack(navigation);while(navigation.current.screen==='play'&&state.run?.finishedAt&&navigation.stack.length)goBack(navigation);if(navigation.current.screen==='play'&&state.run?.finishedAt)navigation.current.screen='home';screen=navigation.current.screen;previewId=navigation.current.previewId||previewId;}
 else if(action==='close')cutin=false;
 else if(action==='page'){navigation.current.page=Math.max(0,Math.min(1,Number(value)||0));navigation.pages[screen]=navigation.current.page;navigation.current.scroll=0;}
 else if(action==='pause'){screen='pause';}
 else if(action==='export'){download(JSON.stringify(state,null,2),'siyeon-study.json');return;}
 else if(action==='companion'&&(value==='haerin'||value==='siyeon')){
  if(actor()===value)return;
  state.character.actor=value;restoreReaction();save();
 }else if(action==='outfit'){
  if(!equipOutfit(state.character,value))return;
  restoreReaction();save();
 }
 else if(action==='inspect'){previewId=value;screen='inspect';}
 else if(action==='push-on'||action==='push-off'){await push(action==='push-on');return;}
 else if(action in SCREENS)screen=action as ScreenId;
 render();
 if(screen==='wardrobe'&&event.detail===0){
  const target=action==='page'?'.outfit:enabled, .pager button:enabled':'.outfit[aria-pressed=true]';
  app.querySelector<HTMLButtonElement>(target)?.focus({preventScroll:true});
 }
});
document.addEventListener('change',event=>{if(needsRotation(innerWidth,innerHeight))return;const input=event.target as HTMLInputElement;const k=input.dataset.setting;if(!k)return;const settings=state.settings as unknown as Record<string,unknown>;settings[k]=input.type==='checkbox'?input.checked:input.type==='number'?Math.max(Number(input.min),Math.min(Number(input.max),Number(input.value)||0)):input.value;save();});
let last=performance.now(),elapsedSave=0;setInterval(()=>{const now=performance.now(),delta=Math.min(1500,now-last);last=now;const r=state.run;syncOrientation(app,r&&!r.finishedAt?r.deadline:undefined);if(!r||r.finishedAt)return;
 if(r.deadline&&Date.now()>=r.deadline){finishRun(state,bank);save();screen='result';react('encourage',2);cutin=false;render();return;}
 if(screen==='play'&&!document.hidden&&!needsRotation(innerWidth,innerHeight)&&document.querySelector('.paged-reader[data-ready=true]')){const id=r.ids[r.index];r.visibleMs[id]=(r.visibleMs[id]||0)+delta;elapsedSave+=delta;if(elapsedSave>1000){save();elapsedSave=0;}const clock=document.querySelector('#clock');if(clock&&r.deadline){const t=Math.max(0,Math.ceil((r.deadline-Date.now())/1000));clock.textContent=`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;}const lock=document.querySelector('#locktime');if(lock){lock.textContent=String(Math.max(0,Math.ceil((r.lockedUntil-Date.now())/1000)));if(Date.now()>=r.lockedUntil){cutin=false;render();}}}},250);
document.addEventListener('visibilitychange',()=>{director.setPaused(document.hidden||needsRotation(innerWidth,innerHeight)||!['entry','play'].includes(screen));last=performance.now();if(document.hidden){document.documentElement.classList.add('inactive');save();}else{document.documentElement.classList.remove('inactive');}});window.addEventListener('pagehide',()=>{save();});
async function push(enable:boolean){const status=document.querySelector('#push-status')!;try{if(!('serviceWorker' in navigator)||!('PushManager' in window))throw Error('이 브라우저는 웹 푸시를 지원하지 않습니다.');const reg=await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;const api='/push-api';if(enable){const config=await fetch(api+'/config').then(r=>{if(!r.ok)throw Error('푸시 서버가 아직 연결되지 않았습니다. 서버와 HTTPS 배포 설정이 필요합니다.');return r.json()});if(await Notification.requestPermission()!=='granted')throw Error('알림 권한이 허용되지 않았습니다.');const str=config.publicKey.replace(/-/g,'+').replace(/_/g,'/');const key=Uint8Array.from(atob(str),c=>c.charCodeAt(0));const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});const res=await fetch(api+'/subscription',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+state.notification.token},body:JSON.stringify({id:state.notification.installationId,subscription:sub.toJSON(),timezone:state.notification.timezone,time:state.settings.notifyTime,wrongCount:wrong().length,harsh:state.settings.harshPush})});if(!res.ok)throw Error('알림 서버에 저장하지 못했습니다.');state.notification.enabled=true;}else{const res=await fetch(api+'/subscription/'+state.notification.installationId,{method:'DELETE',headers:{Authorization:'Bearer '+state.notification.token}});if(!res.ok)throw Error('서버의 알림 해제에 실패했습니다. 다시 시도하세요.');await (await reg.pushManager.getSubscription())?.unsubscribe();state.notification.enabled=false;}save();render();}catch(e){notice=(e as Error).message;render();}}
if(!isAndroidBundle&&import.meta.env.PROD&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{notice='오프라인 설치에 실패했습니다.';});

let pushSyncTimer:ReturnType<typeof setTimeout>|undefined, lastPushPayload='';
function queuePushSync(){
 if(isAndroidBundle||!state.notification.enabled||!('serviceWorker' in navigator))return;
 const signature=JSON.stringify([wrong().length,state.settings.notifyTime,state.settings.harshPush,localDate()]);
 if(signature===lastPushPayload||pushSyncTimer)return;
 pushSyncTimer=setTimeout(async()=>{pushSyncTimer=undefined;try{
  const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();
  if(!sub){state.notification.enabled=false;save();return;}
  const response=await fetch('/push-api/subscription',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+state.notification.token},body:JSON.stringify({id:state.notification.installationId,subscription:sub.toJSON(),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,time:state.settings.notifyTime,wrongCount:wrong().length,harsh:state.settings.harshPush})});
  if(response.ok)lastPushPayload=signature;
 }catch{/* Preserve local state and retry on the next save. */}},1000);
}
queuePushSync();

function restoreReaction(){
 const r=state.run;
 if(!r)return;
 const q=bank.find(q=>q.id===r.ids[r.index]);
 emotion='question';
 if(q&&r.mode!=='mock'&&r.graded[q.id]){
  emotion=r.answers[q.id]===q.answer?(r.combo>0&&r.combo%5===0&&state.character.affinity>=10?'blush':'correct')
     :r.wrongStreak>=3?'ignore':r.wrongStreak===2?'contempt':'sigh';
 }
 line=say(emotion,0);
 cutin=false;
}
if(screen==='play')restoreReaction();
render();
