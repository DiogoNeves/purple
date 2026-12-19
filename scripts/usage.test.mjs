import test from 'node:test';
import assert from 'node:assert/strict';
import { recordUsage, estimate } from '../src/usage.js';

test('model totals separate cached input, output and unpriced requests', () => {
  const event = { model:'a', usage:{input_tokens:1000, input_tokens_details:{cached_tokens:400}, output_tokens:100} };
  const rows = recordUsage([], event, 'start');
  rows[0].rates = {input:'2',output:'10'};
  assert.equal(estimate(rows[0]), undefined);
  rows[0].rates.cached = '0.5';
  const other = recordUsage(rows, {...event, model:'b'}, 'chat');
  const [a,b] = recordUsage(other, event, 'compile');
  assert.equal(estimate(a), 0.0048);
  assert.equal(a.builds, 2);
  assert.equal(b.builds, 0);
  assert.equal(estimate(b), undefined);
  assert.equal(recordUsage(rows, {}, 'chat'), rows);
});
