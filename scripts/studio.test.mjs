import test from 'node:test';
import assert from 'node:assert/strict';
import { activeDecisions, revise } from '../src/studio-model.js';
import { playerDocument } from '../src/studio-player.js';
import { studioRequest } from '../planner.js';

const decision = question => ({ question, risk: 'critical', options: [{ name: 'A' }, { name: 'B' }] });
const patch = question => ({ title: 'Test', nodes: [decision(question)], edits: [], modules: [] });
const root = revise({ modules: [], nodes: [], history: [] },
  { ...patch('First'), modules: [{ id: 'logic', code: 'let n=0' }, { id: 'render', code: 'function frame(){}' }] }, {});

test('branch choices reveal independent descendants and restore previous work', () => {
  const a = revise(root, patch('A detail'), { id: 'd0', answer: 'A' });
  const deep = revise(a, patch('Deep'), { id: 'd1', answer: 'custom' });
  const b = revise(deep, patch('B detail'), { id: 'd0', answer: 'B' });
  assert.deepEqual(activeDecisions(b).map(i => i.question), ['First', 'B detail']);
  const restored = revise(b, patch('A detail'), { id: 'd0', answer: 'A' });
  assert.deepEqual(activeDecisions(restored).map(i => i.question), ['First', 'A detail', 'Deep']);
  assert.equal(root.nodes[0].answer, null);
});

test('module edits replace just one part without mutating earlier versions', () => {
  const next = revise(root, { ...patch('Later'), modules: [{ id: 'logic', code: 'let n=1' }] }, {});
  assert.equal(next.modules[0].code, 'let n=1');
  assert.equal(root.modules[0].code, 'let n=0');
  assert.deepEqual(next.modules[1], root.modules[1]);
});

test('generated strings cannot close the player script', () => {
  const output = playerDocument([{ code: '</script><script>bad()</script>' }]);
  assert.equal(output.match(/<script>/g).length, 1);
  assert.match(output, /connect-src 'none'/);
});

test('studio limits input by byte size and requests streaming', () => {
  assert.equal(studioRequest({brief:'test', action:{}}).stream, true);
  assert.equal(studioRequest({brief:'ð'.repeat(35000), action:{}}), undefined);
});

import { descendants, lineage, nextDelegated } from '../src/branch.js';
import { summarize, experimentPage } from '../src/experiment.js';

test('delegation is scoped to the branch and stops at an unanswered critical decision', () => {
  const root = { id: 'd0', question: 'Controls', risk: 'reversible', answer: 'Fly' };
  const neighbor = { id: 'd1', risk: 'critical' };
  const easy = { id: 'd2', parent: 'd0/Fly', risk: 'reversible', options: [{ name: 'Left' }] };
  const hard = { id: 'd3', parent: 'd0/Fly', risk: 'critical' };
  const nodes = [root, neighbor, easy, hard];
  assert.deepEqual(descendants(nodes, 'd0'), [root, easy, hard]);
  assert.deepEqual(lineage(nodes, 'd2'), [root, easy]);
  assert.equal(nextDelegated(nodes, 'd0').critical.id, hard.id);
  assert.equal(nextDelegated(nodes.slice(0,3), 'd0').action.answer, 'Left');
  assert.ok(nextDelegated([root,neighbor], 'd0').done);
});

test('experiment summaries verify trial count, finite results and pass direction', () => {
  const rows = [Array(100).fill(5),Array.from({length:100},(_,i)=>i)];
  assert.deepEqual(summarize(rows, 2, { threshold: 5, direction: 'atMost' }).rows.map(row => row.passed),[100,6]);
  assert.deepEqual(summarize(rows, 2, { threshold: 5, direction: 'atLeast' }).rows.map(row => row.passed),[100,95]);
  assert.equal(summarize([[NaN]],1,{}),null);
  assert.equal(summarize([Array(100).fill(Infinity)],1,{}),null);
  assert.equal(experimentPage('</script><script>', 2).match(/<script>/g).length, 1);
});

test('converting a game replaces old modules and keeps decisions', () => {
  const graph = { ...patch('Lighting'), engine: 'three', modules: [{ id: 'world', code: 'function frame(){}' }] };
  assert.throws(() => revise(root, graph, { type: 'chat' }), /renderer/);
  const switched = revise(root, graph, { type: 'convert' });
  assert.equal(switched.engine, 'three');
  assert.equal(switched.nodes[0].question, root.nodes[0].question);
  assert.equal(switched.modules.length, 1);
  assert.match(playerDocument(switched.modules, 'var THREE = {};'), /id="hud"/);
  assert.doesNotMatch(playerDocument(root.modules), /id="hud"/);
});

test('identical data is marked as unable to distinguish options', () => {
  const trial = Array.from({length:100},(_,i)=>i);
  assert.equal(summarize([trial, [...trial]], 2, { threshold: 20 }).identical, true);
  assert.equal(summarize([trial, [...trial].reverse()], 2, { threshold: 20 }).identical, false);
});

test('delegated changes cannot select critical options or change siblings', () => {
  const action = { type: 'delegate', id: 'd0', answer: 'A' };
  assert.throws(() => revise(root,patch('More'),action), /paused/);
  const easy = { ...root, nodes: [{ ...root.nodes[0], risk: 'reversible' }] };
  assert.throws(() => revise(easy,{ ...patch('More'), edits: [{id:'d1',answer:'B'}] },action), /paused/);
  assert.equal(revise(easy,patch('More'),action).nodes[0].delegated, true);
});

test('studio request pins the chosen engine and allows alternatives', () => {
  const request = studioRequest({ brief: 'fly', action:{type:'start'}, engine:'three' });
  assert.deepEqual(request.text.format.schema.properties.engine.enum, ['three']);
  assert.equal(request.text.format.schema.properties.nodes.items.properties.options.maxItems, 4);
});

const foundations = ['Promise', 'First release', 'How to build'].map(question => ({
  ...decision(question), risk: 'reversible', links: [],
}));
const interview = revise(root, { nodes: foundations }, { type: 'foundations' });
const empty = { nodes: [], modules: [], edits: [] };
test('interviews add three human decisions before legacy mechanics without replacing the game', () => {
  const questions = studioRequest({ brief: 'Glide', action: { type: 'start' } }).text.format.schema.properties.nodes;
  assert.equal(questions.minItems, 3);
  assert.equal(questions.maxItems, 3);
  assert.deepEqual(interview.nodes.map(node => node.foundation), ['Vision','Scope','Implementation',undefined]);
  assert.ok(interview.nodes.slice(0,3).every(node => !node.answer && node.risk === 'critical'));
  assert.equal(interview.nodes[3].id, 'd0');
  assert.equal(interview.nodes[3].links[0].id, 'd2');
  assert.equal(interview.modules, root.modules);
});

test('a vision answer can refine open scope without replacing an existing commitment', () => {
  const next = revise(interview, { ...empty, reframes: [
    { id: 'd2', decision: { ...foundations[1], question: 'Which islands?' } },
    { id: 'd1', decision: foundations[2] },
  ], edits: [{ id:'d3', answer:'B' }] }, { type: 'choose', id:'d1', answer:'A' });
  assert.equal(next.nodes[0].question,'Promise');
  assert.equal(next.nodes[1].question,'Which islands?');
  assert.equal(next.nodes[1].risk,'critical');
  assert.equal(next.nodes[1].links[0].id,'d1');
  assert.equal(next.nodes[2].answer,null);
  assert.equal(next.nodes[2].review,true);
  assert.equal(interview.nodes[1].question,'First release');
});

test('aspect links propagate review across cycles and preserve drafts and the running build', () => {
  const aspect = 'Marketing';
  const linked = revise(root, { ...patch('Audience'), nodes: [{ ...decision('Audience'),
    links: [{ id:'d0' }, { id:'d0' }, { id:'unknown' }] }], modules:[{id:'logic',code:'unwanted'}] },
    { type:'aspect', aspect });
  assert.deepEqual(linked.nodes[1].links,[{id:'d0'}]);
  const chosen = revise(linked,empty,{type:'choose',aspect,id:'d1',answer:'B'});
  const draft = revise(chosen,{nodes:[], title:'Pitch',body:'Fly', links:[{id:'d1'}]}, {type:'artefact',aspect});
  draft.nodes[0].links = [{id:'d1'}];
  const next = revise(draft, empty, {type:'choose',id:'d0',answer:'A'});
  assert.equal(next.nodes[1].answer,'B');
  assert.equal(next.nodes[1].review,true);
  assert.equal(nextDelegated(next.nodes,'d1').critical.id,'d1');
  assert.equal(next.artefacts[0].review,true);
  assert.equal(next.artefacts[0].body,'Fly');
  assert.equal(draft.artefacts[0].review,undefined);
  assert.equal(next.modules,root.modules);
  assert.equal(next.build,root.build);
  assert.ok(!next.nodes[0].review);
  assert.throws(()=>revise(next,empty,{type:'choose',aspect,id:'d0',answer:'B'}),/different aspect/);
});

test('a hidden branch invalidates linked questions in other aspects', () => {
  const a = revise(root,patch('Course'),{id:'d0',answer:'A'});
  const linked = revise(a,{nodes:[{ ...decision('Launch'),links:[{id:'d1'}] }]},{type:'aspect',aspect:'Marketing'});
  const b = revise(linked,empty,{id:'d0',answer:'B'});
  assert.equal(activeDecisions(b).at(-1).review,true);
});

import { switchImpact } from '../src/studio-model.js';

test('only explicit brief excerpts become editable commitments, with stable distinct IDs',()=>{
  const game=revise({brief:'a pixel art platformer',modules:[],nodes:[],history:[]},
    {title:'Game',edits:[],modules:root.modules,nodes:foundations,commitments:[
      {...decision('Style?'),answer:'pixel art'}, {...decision('Style again?'),answer:'pixel art'},
      {...decision('Players?'),answer:'solo'}]}, {type:'start'});
  assert.equal(game.nodes.length,4);
  assert.equal(game.nodes[0].answer,'pixel art');
  assert.equal(game.nodes[0].fromBrief,'pixel art');
  assert.equal(new Set(game.nodes.map(n=>n.id)).size,4);
  const next=revise(game,patch('More'),{type:'choose',id:game.nodes[0].id,answer:'B'});
  assert.equal(next.nodes[0].answer,'B');
  assert.equal(next.nodes.at(-1).parent,game.nodes[0].id+'/B');
});

test('switch preview predicts paused, restored, linked, and unaffected work without changing the project',()=>{
  const a=revise(root,patch('A detail'),{id:'d0',answer:'A'});
  const b=revise(a,patch('B detail'),{id:'d0',answer:'B'});
  b.nodes.push({...decision('Mood'),id:'m',parent:null,answer:'A'},
    {...decision('Platform'),id:'p',parent:null,answer:'B',links:[{id:'d2'}]});
  b.artefacts=[{title:'Store page',links:[{id:'p'}]}];
  const snapshot=structuredClone(b);
  const impact=switchImpact(b,b.nodes[0],'A');
  assert.deepEqual(impact.paused.map(n=>n.question),['B detail']);
  assert.deepEqual(impact.restored.map(n=>n.question),['A detail']);
  assert.deepEqual(impact.review.map(n=>n.question),['Platform']);
  assert.deepEqual(impact.kept.map(n=>n.question),['Mood']);
  assert.equal(impact.drafts[0].title,'Store page');
  assert.deepEqual(b,snapshot);
});
