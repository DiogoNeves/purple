import test from 'node:test';
import assert from 'node:assert/strict';
import { planEvents } from '../planner.js';
import { readPlan } from '../src/plan-stream.js';

function bytes(text) {
  return new ReadableStream({ start(controller) {
    for (const byte of new TextEncoder().encode(text)) controller.enqueue(Uint8Array.of(byte));
    controller.close();
  } });
}

test('split UTF-8 and JSON fields render before completion', async () => {
  const graph = { title: 'Café', nodes: [{ question: 'Where?', options: [{ name: '🏝' }] }] };
  const events = [...JSON.stringify(graph)].map(delta => ({ type: 'response.output_text.delta', delta }));
  events.push({ type: 'response.completed', response: { status: 'completed', model: 'test' } });
  const frames = [];
  for await (const frame of planEvents(bytes(events.map(e => 'data: ' + JSON.stringify(e) + '\r\n\r\n').join('')))) frames.push(frame);
  const previews = [];
  const result = await readPlan(bytes(frames.map(f => JSON.stringify(f)).join('\n')), p => previews.push(p));
  assert.deepEqual(result.graph, graph);
  assert.equal(previews.at(-1).nodes[0].options[0], '🏝');
  assert.ok(previews.some(p => p.nodes[0]?.question === 'Where?' && !p.nodes[0].options.length));
});

test('a dropped stream cannot replace saved decisions', async () => {
  await assert.rejects(readPlan(bytes('{"preview":{"nodes":[]}}\n'), () => {}), /Generation stopped/);
});

test('a game stream previews only complete keys and permits a chat-only reply', async () => {
  for (const nodes of [[], [{ key: 'game-type:1', reason: 'Explore' }, { key: 'adventure-map:1', reason: 'A river' }]]) {
    const graph = { title: 'Island', nodes, reply: 'Try it' };
    const events = [...JSON.stringify(graph)].map(delta => ({ type: 'response.output_text.delta', delta }));
    events.push({ type: 'response.completed', response: { status: 'completed', model: 'test' } });
    const frames = [];
    for await (const frame of planEvents(bytes(events.map(e => 'data: ' + JSON.stringify(e) + '\n').join('')), true)) frames.push(frame);
    assert.deepEqual(frames.pop().graph, graph);
    for (const { preview } of frames) {
      preview.nodes.forEach(({ key }, i) => assert.equal(key, nodes[i].key));
    }
    if (nodes.length) assert.ok(frames.some(f => f.preview.nodes.length === 1));
  }
});

test('completed Studio events preserve provider token accounting', async () => {
  const usage = { input_tokens:1520, input_tokens_details:{cached_tokens:1024}, output_tokens:305 };
  const events = [
    {type:'response.output_text.delta',delta:'{"nodes":[],"modules":[]}'},
    {type:'response.completed',response:{status:'completed',model:'compiler',usage}},
  ];
  const frames = [];
  for await (const frame of planEvents(bytes(events.map(e=>'data: '+JSON.stringify(e)+'\n').join('')),false,true)) frames.push(frame);
  assert.deepEqual(frames.at(-1).usage, usage);
});

test('incomplete Studio generations report usage without accepting the draft', async () => {
  const response = { model:'compiler', usage:{input_tokens:17,output_tokens:8} };
  const events = planEvents(bytes('data: '+JSON.stringify({type:'response.incomplete',response})+'\n'), false, true);
  const frames = [];
  for await (const frame of events) frames.push(JSON.stringify(frame));
  const reports = [];
  await assert.rejects(readPlan(bytes(frames.join('\n')), null, event => reports.push(event)), /Generation stopped/);
  assert.deepEqual(reports, [response]);
});
