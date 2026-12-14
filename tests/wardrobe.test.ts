import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answerQuestion,createRun,equipOutfit,freshState,loadState,OUTFITS,type ExamQuestion} from '../src/model';
import {poses,siyeonPose} from '../src/siyeon-motion';
import bank from '../src/bank.json';

test('both new outfits are available immediately and survive a partner switch and reload',()=>{
 const state=freshState();
 const questions=(bank as ExamQuestion[]).filter(q=>q.verified).slice(0,2);
 state.run=createRun(state,questions,'study');
 answerQuestion(state,questions[0],questions[0].answer%4+1);
 const original=loadState(JSON.stringify(state));
 for(const id of ['casual','aerobics'] as const){
  state.character.actor='haerin';
  assert.ok(equipOutfit(state.character,id));
  const saved=loadState(JSON.stringify(state));
  assert.deepEqual(saved,{...original,character:{...original.character,actor:'siyeon',outfit:id}});
  saved.character.actor='haerin';
  assert.equal(loadState(JSON.stringify(saved)).character.outfit,id);
 }
});

test('the existing 30 and 60 point requirements still apply to Siyeon only',()=>{
 const {character}=freshState();
 for(const [id,min] of [['history',30],['english',60]] as const){
  character.affinity=min-1;
  character.actor='haerin';
  const before=structuredClone(character);
  assert.equal(equipOutfit(character,id),false);
  assert.deepEqual(character,before);
  character.affinity=min;
  assert.ok(equipOutfit(character,id));
  assert.equal(character.actor,'siyeon');
  assert.equal(character.outfit,id);
 }
 for(const invalid of ['haerin','unknown','constructor'])assert.equal(equipOutfit(character,invalid),false);
 assert.equal(character.outfit,'english');
 assert.ok(equipOutfit(character,'default'));
});

test('the rig preserves its original pose indices and each alternate outfit maps to idle and blush',()=>{
 assert.deepEqual(poses.slice(0,12),['idle','question','sigh','contempt','ignore','correct','encourage','blush',
   'history-idle','history-blush','english-idle','english-blush']);
 assert.deepEqual(poses.slice(12),['casual-idle','casual-blush','aerobics-idle','aerobics-blush']);
 assert.equal(siyeonPose('default','correct'),'correct');
 for(const id of ['casual','aerobics','history','english'] as const){
  assert.ok(OUTFITS[id].name);
  assert.equal(siyeonPose(id,'question'),id+'-idle');
  assert.equal(siyeonPose(id,'correct'),id+'-idle');
  assert.equal(siyeonPose(id,'blush'),id+'-blush');
 }
});
