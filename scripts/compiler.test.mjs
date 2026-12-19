import { changes, compilePayload, compareInputs, discardDraft, stageChoice } from '../src/compile.js';
import { revise } from '../src/studio-model.js';
import { starfall } from '../src/starfall.js';

import { rulesFor } from '../src/release.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { prepare, defaultModel } from '../planner.js';

test('only configured builds switch models, even with a forged client preference', () => {
  for (const type of ['start','convert','compile','choose','deepen','foundations','chat']) {
    const payload = { kind:'studio', brief:'Race', engine:'three', model:'client', action:{ type } };
    const { request } = prepare(payload, 'compiler');
    assert.equal(request.model, ['start','convert','compile'].includes(type) ? 'compiler' : defaultModel);
    assert.equal(prepare(payload).request.model, defaultModel);
    assert.equal(request.store, false);
    assert.match(request.instructions, type === 'foundations' ? /Interview/ : /THREE/);
  }
});

function fixture() {
  const project = starfall();
  project.starter = false;
  project.history = [{request:'prior chat',reply:'old answer'}];
  project.nodes = Array.from({length:40}, (_, i) => ({
    id:'d'+i, question:'Which route should open at gate '+i+'?', parent:null,
    options:[{name:'River'}, {name:'Mountain'}], answer:'River', risk:'critical', links:[],
  }));
  return project;
}
const choose = (project, id, answer) => stageChoice(project, {type:'choose', id, answer});

test('branch swaps retire and restore answers, and reverting costs no request', () => {
  const project = fixture();
  project.nodes[1].parent = 'd0/River';
  project.nodes[2].parent = 'd0/Mountain';
  const staged = choose(project, 'd0', 'Mountain');
  assert.deepEqual(changes(staged).map(d=>[d.id,d.answer]), [['d0','Mountain'],['d2','River'],['d1',null]]);
  assert.equal(compilePayload(choose(staged, 'd0', 'River')), undefined);
  assert.equal(staged.modules, project.modules);
  assert.equal(staged.history, project.history);
});

test('only net changes reach OpenAI, with a consistent size comparison and retry baseline', () => {
  const project = fixture();
  const staged = JSON.parse(JSON.stringify(choose(choose(project,'d0','Mountain'),'d0','🌊')));
  const payload = compilePayload(staged, rulesFor(staged));
  const { input } = prepare(payload).request;
  assert.doesNotMatch(input, /prior chat|gate 1\?|options/);
  assert.equal(JSON.parse(input).decisions[0].previous, 'River');
  const sizes = compareInputs(staged, payload);
  assert.equal(sizes.input, Buffer.byteLength(input));
  assert.ok(sizes.input < sizes.full);
  assert.equal(sizes.code, Buffer.byteLength(JSON.stringify(project.modules)));
  const retry = prepare({...payload, decisions:[]}).request.input;
  assert.ok(retry.startsWith(input.slice(0, input.indexOf('"decisions":'))));
  assert.ok(input.indexOf('"modules":') < input.indexOf('"decisions":'));
  console.log('40 decision fixture', sizes);
  const next = revise(staged, {nodes:[], modules:[{id:'flight',code:'function frame(){}'}]}, payload.action);
  assert.deepEqual(compilePayload(staged, rulesFor(staged)), payload);
  assert.equal(compilePayload(next), undefined);
  assert.deepEqual(changes(choose(next, 'd1','Mountain')).map(d=>d.id), ['d1']);
});

test('discard after reload restores linked decisions, drafts and studies', () => {
  const game = fixture();
  game.nodes[2].links = [{id:'d0'}];
  game.artefacts = [{links:[{id:'d2'}]}];
  game.studies = {d0:{results:[]}};
  const draft = choose(choose(game,'d0','custom'),'d2','Mountain');
  const restored = discardDraft(JSON.parse(JSON.stringify(draft)));
  assert.deepEqual(restored, game);
});
