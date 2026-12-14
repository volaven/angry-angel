import { CharacterDirector } from '../../src/character-director';
import { dialogue } from '../../src/dialogue';
import { haerinDialogue } from '../../src/haerin-dialogue';
import { OUTFITS, type Emotion, type Outfit } from '../../src/model';
import { siyeonPose, type Actor, type Pose } from '../../src/siyeon-motion';

type Choice = [Pose, string, Emotion, number];
type Group = {title: string; options: Choice[]};
function costumeGroup(id: Exclude<Outfit, 'default'>, line: number): Group {
  return {title: OUTFITS[id].name, options: [
    [siyeonPose(id, 'idle'), '등장', 'idle', line],
    [siyeonPose(id, 'blush'), '수줍음', 'blush', line],
  ]};
}
const groups: Group[] = [
  {title: OUTFITS.default.name, options: [
    ['idle', '등장', 'idle', 0], ['question', '질문', 'question', 0],
    ['correct', '정답', 'correct', 1], ['encourage', '격려', 'encourage', 1],
    ['sigh', '한숨', 'sigh', 1], ['contempt', '경멸', 'contempt', 0],
    ['ignore', '외면', 'ignore', 0], ['blush', '수줍음', 'blush', 0],
  ]},
  costumeGroup('casual', 0), costumeGroup('aerobics', 1),
  costumeGroup('history', 1), costumeGroup('english', 2),
];

const director = new CharacterDirector(false);
const frame = document.querySelector<HTMLElement>('#frame')!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const pause = document.querySelector<HTMLButtonElement>('#pause')!;
const replay = document.querySelector<HTMLButtonElement>('#replay')!;
const bones = document.querySelector<HTMLButtonElement>('#bones')!;
const zoom = document.querySelector<HTMLButtonElement>('#zoom')!;
const note = document.querySelector<HTMLElement>('.motion-note')!;
const poseList = document.querySelector<HTMLElement>('#poses')!;
const actorButtons = document.querySelectorAll<HTMLButtonElement>('.actors button');
const index = new Map<Pose, {choice: Choice; button: HTMLButtonElement; outfit: string}>();
let serial = 0;
let paused = false;
let active: Pose = 'idle';
let actor: Actor = 'siyeon';

function syncPlayback() {
  director.setPaused(paused || document.hidden);
  pause.querySelector('span')!.textContent = paused ? '계속 재생' : '일시정지';
  document.querySelector('#pause-icon')!.setAttribute('d', paused ? 'M7 4 20 12 7 20Z' : 'M8 5v14M16 5v14');
  pause.disabled = replay.disabled = reduced.matches;
  note.hidden = !reduced.matches;
}

function play(pose: Pose) {
  const {choice: [, title, emotion, line], button, outfit} = index.get(pose)!;
  index.get(active)?.button.setAttribute('aria-pressed', 'false');
  active = pose;
  button.setAttribute('aria-pressed', 'true');
  document.querySelector('#caption')!.textContent = outfit + ' · ' + title;
  document.querySelector('#line')!.textContent = (actor === 'haerin' ? haerinDialogue : dialogue)[emotion][line];
  const slot = document.createElement('div');
  frame.replaceChildren(slot);
  director.mount(slot, {
    actor, pose, emotion, event: emotion === 'idle' ? 'enter' : emotion === 'question' ? 'question' : 'feedback',
    key: 'preview/' + actor + '/' + pose + '/' + ++serial, reduced: false,
  });
  paused = false;
  syncPlayback();
}

function addGroup({title, options}: Group) {
  const section = document.createElement('div');
  section.setAttribute('role', 'group');
  section.setAttribute('aria-label', title);
  const heading = document.createElement('h2');
  heading.textContent = title;
  section.append(heading);
  for (const choice of options) {
    const [pose, label] = choice;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.pose = pose;
    button.textContent = label;
    button.setAttribute('aria-label', title + ' ' + label);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => play(pose));
    index.set(pose, {choice, button, outfit: title});
    section.append(button);
  }
  poseList.append(section);
}

function chooseActor(next: Actor, pose: Pose) {
  actor = next;
  actorButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.actor === actor)));
  index.clear();
  poseList.replaceChildren();
  if (actor === 'haerin') addGroup({title: '재수생 해린', options: groups[0].options});
  else groups.forEach(addGroup);
  play(index.has(pose) ? pose : 'idle');
}

actorButtons.forEach(button => button.addEventListener('click', () => {
  if (button.dataset.actor === actor) return;
  // Keep the same expression when switching out of a bonus costume.
  chooseActor(button.dataset.actor as Actor, index.get(active)!.choice[2]);
}));

replay.addEventListener('click', () => play(active));
pause.addEventListener('click', () => {paused = !paused; syncPlayback();});
bones.addEventListener('click', () => {
  const enabled = bones.getAttribute('aria-pressed') !== 'true';
  director.showBones(enabled);
  bones.setAttribute('aria-pressed', String(enabled));
});
zoom.addEventListener('click', () => {
  const close = frame.classList.toggle('close-up');
  zoom.setAttribute('aria-pressed', String(close));
  zoom.setAttribute('aria-label', close ? '전신 보기' : '상반신 확대');
  document.querySelector('#magnifier')!.setAttribute('d', 'M15.5 15.5 21 21M7.5 10.5h6' + (close ? '' : 'M10.5 7.5v6'));
});
reduced.addEventListener('change', () => {paused = false; syncPlayback();});
document.addEventListener('visibilitychange', syncPlayback);
const params = new URLSearchParams(location.search);
chooseActor(params.get('actor') === 'haerin' ? 'haerin' : 'siyeon', params.get('pose') as Pose);
