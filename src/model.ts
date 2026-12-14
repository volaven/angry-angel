export type Subject='국어'|'영어'|'한국사'|'행정법총론'|'행정학개론';
export type Emotion='idle'|'question'|'sigh'|'contempt'|'ignore'|'correct'|'encourage'|'blush';
export interface ExamQuestion {id:string;year:number;book:string;subject:Subject;number:number;stem:string;choices:string[];answer:number;images:string[];source:string;sourcePage:number;answerSource:string;verified:boolean;explanation:string;distractors:string[];explanationStatus:'reviewed'|'pending';lawNote?:string;presentation?:import('./presentation').QuestionPresentation;}
export interface StudyRun {id:string;mode:'study'|'review'|'mock'|'daily';ids:string[];index:number;answers:Record<string,number>;graded:Record<string,boolean>;createdAt:number;deadline?:number;finishedAt?:number;combo:number;wrongStreak:number;fastStreak:number;lockedUntil:number;visibleMs:Record<string,number>;seenBefore:string[];additional:boolean;}
export interface WrongAnswerEntry {questionId:string;active:boolean;wrongCount:number;lastWrongAt:number;reviewedAt?:number;}
export const OUTFITS={
 default:{name:'서고의 사서',min:0},
 casual:{name:'평상복',min:0},
 aerobics:{name:'라텍스 에어로빅 체육복',min:0},
 history:{name:'한국사의 기록자',min:30},
 english:{name:'영국식 제복',min:60},
} as const;
export type Outfit=keyof typeof OUTFITS;
export interface CharacterProgress {affinity:number;awards:Record<string,number>;daily:Record<string,number>;outfit:Outfit;actor?:'siyeon'|'haerin';}
function isOutfit(id:string):id is Outfit{return Object.hasOwn(OUTFITS,id);}
export function equipOutfit(character:CharacterProgress,id:string){
 if(!isOutfit(id)||character.affinity<OUTFITS[id].min)return false;
 character.actor='siyeon';
 character.outfit=id;
 return true;
}
export interface DailyQuest {date:string;newIds:string[];reviewIds:string[];}
export interface Attempt {id:string;runId:string;questionId:string;answer:number|null;correct:boolean;mode:StudyRun['mode'];at:number;}
export interface Settings {gentle:boolean;voice:boolean;reducedMotion:boolean;fastGuard:boolean;dailyNew:number;dailyReview:number;notifyTime:string;harshPush:boolean;}
export interface NotificationSubscription {installationId:string;token:string;enabled:boolean;timezone:string;}
export interface AppState {version:1;settings:Settings;run?:StudyRun;attempts:Attempt[];wrong:Record<string,WrongAnswerEntry>;character:CharacterProgress;quests:Record<string,DailyQuest>;notification:NotificationSubscription;}
export const SUBJECTS:Subject[]=['국어','영어','한국사','행정법총론','행정학개론'];
export const STORAGE_KEY='siyeon-exam.v1';
export const localDate=(now=Date.now())=>{const d=new Date(now);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
export const freshState=():AppState=>({version:1,settings:{gentle:false,voice:true,reducedMotion:false,fastGuard:true,dailyNew:10,dailyReview:5,notifyTime:'20:00',harshPush:false},attempts:[],wrong:{},character:{affinity:0,awards:{},daily:{},outfit:'default'},quests:{},notification:{installationId:crypto.randomUUID(),token:crypto.randomUUID()+crypto.randomUUID(),enabled:false,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone}});
export function loadState(raw:string|null):AppState {if(!raw)return freshState();const x=JSON.parse(raw);if(x.version!==1||!Array.isArray(x.attempts)||!x.character||!x.settings||!x.wrong||!x.quests)throw Error('저장 형식을 읽을 수 없습니다.');if(x.run&&(!Array.isArray(x.run.ids)||!x.run.ids.length||!Number.isInteger(x.run.index)||x.run.index<0||x.run.index>=x.run.ids.length||!x.run.answers||!x.run.graded||!x.run.visibleMs||!Array.isArray(x.run.seenBefore)))throw Error('진행 기록을 읽을 수 없습니다.');const base=freshState();return {...base,...x,settings:{...base.settings,...x.settings},notification:{...base.notification,...x.notification}};}
export function createRun(state:AppState,questions:ExamQuestion[],mode:StudyRun['mode'],now=Date.now(),additional=false):StudyRun {const ids=questions.filter(q=>q.verified).map(q=>q.id);if(!ids.length)throw Error('출제 가능한 문제가 없습니다.');return {id:crypto.randomUUID(),mode,ids,index:0,answers:{},graded:{},createdAt:now,deadline:mode==='mock'?now+(questions[0].year===2024?100:110)*60000:undefined,combo:0,wrongStreak:0,fastStreak:0,lockedUntil:0,visibleMs:{},seenBefore:[...new Set(state.attempts.map(a=>a.questionId))],additional};}
export function award(state:AppState,key:string,amount:number,now=Date.now()){const c=state.character;if(Object.hasOwn(c.awards,key))return 0;const date=localDate(now);const gained=Math.max(0,Math.min(amount,10-(c.daily[date]||0),100-c.affinity));c.awards[key]=gained;c.daily[date]=(c.daily[date]||0)+gained;c.affinity+=gained;return gained;}
function record(state:AppState,run:StudyRun,q:ExamQuestion,answer:number|undefined,now:number){const id=`${run.id}:${q.id}`;if(state.attempts.some(a=>a.id===id))return;const correct=answer===q.answer;state.attempts.push({id,runId:run.id,questionId:q.id,answer:answer??null,correct,mode:run.mode,at:now});if(!correct){const old=state.wrong[q.id];state.wrong[q.id]={questionId:q.id,active:true,wrongCount:(old?.wrongCount||0)+1,lastWrongAt:now,reviewedAt:old?.reviewedAt};}else if(run.mode==='review'&&state.wrong[q.id]){state.wrong[q.id].active=false;state.wrong[q.id].reviewedAt=now;}}
export function answerQuestion(state:AppState,q:ExamQuestion,choice:number,now=Date.now()):Emotion|null {const r=state.run;if(!r||r.finishedAt||r.lockedUntil>now||!r.ids.includes(q.id)||choice<1||choice>4)return null;if(r.mode==='mock'){r.answers[q.id]=choice;return null;}if(r.graded[q.id])return null;
 if(state.settings.fastGuard&&(r.mode==='study'||r.mode==='daily')&&!r.seenBefore.includes(q.id)){r.fastStreak=(r.visibleMs[q.id]||0)<1500?r.fastStreak+1:0;if(r.fastStreak>=2){r.fastStreak=0;r.lockedUntil=now+3000;return 'encourage';}}
 r.answers[q.id]=choice;r.graded[q.id]=true;record(state,r,q,choice,now);if(choice===q.answer){r.wrongStreak=0;r.combo++;if(r.combo%5===0)award(state,`${r.id}:combo:${r.index}`,1,now);return state.character.affinity>=10&&r.combo%5===0?'blush':'correct';}r.combo=0;r.wrongStreak++;return r.wrongStreak===1?'sigh':r.wrongStreak===2?'contempt':'ignore';}
export function finishRun(state:AppState,bank:ExamQuestion[],now=Date.now()){const r=state.run;if(!r)return null;if(r.finishedAt)return score(r,bank);for(const id of r.ids){const q=bank.find(q=>q.id===id);if(q)record(state,r,q,r.answers[id],now);}const result=score(r,bank);if(r.mode==='mock')award(state,`${r.id}:mock`,result>=90?5:result>=80?3:0,now);r.finishedAt=now;return result;}
export const score=(r:StudyRun,bank:ExamQuestion[])=>Math.round(100*r.ids.filter(id=>r.answers[id]===bank.find(q=>q.id===id)?.answer).length/r.ids.length);
export function nextQuestion(state:AppState,bank:ExamQuestion[]){const r=state.run;if(!r||r.finishedAt||!r.graded[r.ids[r.index]])return;if(r.index===r.ids.length-1)finishRun(state,bank);else r.index++;}
export function dailyQuest(state:AppState,bank:ExamQuestion[],now=Date.now()){const date=localDate(now);if(state.quests[date])return state.quests[date];const seen=new Set(state.attempts.map(a=>a.questionId));return state.quests[date]={date,newIds:bank.filter(q=>q.verified&&!seen.has(q.id)).slice(0,state.settings.dailyNew).map(q=>q.id),reviewIds:Object.values(state.wrong).filter(w=>w.active&&bank.some(q=>q.verified&&q.id===w.questionId)).slice(0,state.settings.dailyReview).map(w=>w.questionId)};}
