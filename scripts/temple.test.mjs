import assert from 'node:assert/strict';
import test from 'node:test';
import { compileProject, compareOptions, verdict } from '../src/analysis.js';
import { notebookText } from '../src/decisions.js';
import { gravity, lift, sealLocations, speed, supported, templeRoute } from '../src/temple-route.js';

test('changing genre replaces follow-ups but preserves the old branch', () => {
  const choices = { 'game-type': 2, level: 1, 'fall-recovery': 1, 'temple-route': 1 };
  const temple = compileProject(choices, {});
  assert.deepEqual(temple.missing, []);
  assert.equal(temple.recipes['fall-recovery'], undefined);
  assert.match(notebookText(temple.questions, temple.choices, choices), /Chosen option: Broken pillars/);
  const old = compileProject({ ...choices, 'game-type': 0 }, {});
  assert.equal(old.recipes['fall-recovery'], 1);
  assert.equal(old.recipes['temple-route'], undefined);
  const crossing = temple.questions.find(q => q.id === 'temple-route');
  assert.match(verdict(compareOptions(crossing, choices, {})), /Stone bridge had the lowest failure rate/);
});

test('jumps clear the gaps and twin seals add a connected terrace', () => {
  const broken = templeRoute({ 'temple-route': 1 });
  const bridge = templeRoute({});
  for (const gap of [-2.75, -7.5, -12.25]) {
    assert(!supported(broken, 0, gap));
    assert(supported(bridge, 0, gap));
  }
  const range = speed * 2 * lift / gravity;
  for (let jump = 1; jump <= 3; jump++) assert(supported(broken, 0, -jump * range));
  const twin = templeRoute({ 'temple-route': 1, 'temple-seals': 1 });
  assert(!supported(broken, ...sealLocations[1]));
  for (let x = 0; x <= sealLocations[1][0]; x += .1) assert(supported(twin, x, -10));
});
