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
