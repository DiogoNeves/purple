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
