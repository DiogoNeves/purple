import { buildProject, resolveBuild } from './decisions.js';
import { start, gate, gems, size, clearingTrees, riverTrees } from './island.js';
import { routes, stepJump, runSpeed, jumpSpeed, dashLength } from './physics.js';
import { templeRoute, supported, speed, gravity, lift } from './temple-route.js';

export function compileProject(answers, additions) {
  const project = buildProject(answers, additions);
  const recipes = resolveBuild(project.questions, project.choices);
  const missing = project.questions.filter(item => project.choices[item.id] === undefined);
  return { ...project, recipes, missing };
}

// Compare the proposed graph with the branch the author already committed.
export function reviewRisk(item, project, baseline, additions) {
  const selected = project.choices[item.id];
  if (selected === undefined || selected === baseline.choices[item.id]) return '';
  const option = item.options[selected];
  const original = buildProject({ ...project.choices, [item.id]: baseline.choices[item.id] }, additions);
  const active = new Set(project.questions.map(question => question.id));
  const displaced = original.questions.filter(question =>
    !active.has(question.id) && baseline.choices[question.id] !== undefined);
  if (displaced.length) {
    return 'This would set aside ' + displaced.map(question => question.title).join(', ') +
      '. Saved choices return if you switch back.';
  }
  const previous = item.options[baseline.choices[item.id]];
  if (option.undo.startsWith('High')) return option.undo;
  if (previous?.undo.startsWith('High')) return 'Leaving ' + previous.name + ' · ' + previous.undo;
  return '';
}

// Compare a repeatable input trace across the actual landing surfaces.
function jumpProbe(build) {
  const route = routes[build.level ?? 0];
  const failures = [];
  let trials = 0;
  for (let i = 1; i < route.length; i++) {
    const [from, height, width] = route[i - 1];
    const [target] = route[i];
    for (const offset of [-0.35, 0, 0.35]) {
      for (const error of [-0.15, 0, 0.15]) {
        trials++;
        let x = from + offset * width;
        let y = height;
        let velocity = jumpSpeed;
        let landing;
        for (let frame = 0; frame < 120; frame++) {
          if (frame === 10 && build.mechanic === 1) x += dashLength;
          if (frame === 28 && (build.mechanic === 3 || (build.mechanic === 2 && i > 1))) velocity = jumpSpeed;
          if (x < target + error * runSpeed) x += runSpeed / 60;
          const next = stepJump(route, x, y, velocity, 1 / 60);
          y = next.y;
          velocity = next.velocity;
          if (next.platform) {
            landing = next.platform;
            break;
          }
        }
        if (landing !== route[i]) failures.push('ledge ' + i + ' → ' + (i + 1) +
          ', takeoff ' + (offset < 0 ? 'left' : offset > 0 ? 'right' : 'centre') +
          ', release ' + (error < 0 ? '150 ms early' : error > 0 ? '150 ms late' : 'on target'));
      }
    }
  }
  return { trials, failures, method: 'Land on the next ledge at 60 fps. Vary takeoff and release timing, using dash or double jump when equipped.' };
}

function islandProbe(build, level) {
  const river = (level === 1 ? build['adventure-map'] : build['exit-' + (level - 1)]) === 1;
  const trees = level === 1 && build['adventure-map'] === undefined ? [] : river ? riverTrees : clearingTrees;
  const exit = build['exit-' + (level - 1) + '-gate'] ?? gate;
  const quest = build[level === 1 ? 'adventure-goal' : 'quest-' + level];
  const targets = quest === 1 ? [...gems, exit] : [exit];
  const terrain = [];
  for (let x = 0; x < size; x++) {
    for (let z = 0; z < size; z++) {
      if (river && x === 4 && z !== 4 && !(z === 5 && build['adventure-bridge'] !== 1)) continue;
      if (!trees.some(([tx, tz]) => x === tx && z === tz)) terrain.push([x, z]);
    }
  }
  const blockers = terrain.filter(tile => ![start, ...targets].some(point => String(point) === String(tile)));
  const failures = [];
  const orient = ([x, z]) => [level % 2 === 0 ? 8 - x : x, level % 3 === 0 ? 8 - z : z];
  for (const blocked of [null, ...blockers]) {
    const remaining = new Set(terrain.map(String));
    remaining.delete(String(blocked));
    remaining.delete(String(start));
    const queue = [start];
    for (const [x, z] of queue) {
      for (const tile of [[x+1,z], [x-1,z], [x,z+1], [x,z-1]]) {
        if (remaining.delete(String(tile))) queue.push(tile);
      }
    }
    if (targets.some(tile => !queue.some(point => String(point) === String(tile)))) {
      const tile = blocked && orient(blocked);
      failures.push(tile ? 'blocked tile at column ' + (tile[0] + 1) + ', row ' + (tile[1] + 1) : 'unmodified map');
    }
  }
  return { trials: blockers.length + 1, failures, method: 'Level ' + level +
    ' tile centres. Check access to the exit and required gems, then block each tile other than the start and targets in turn. Ignores patrol timing and movement between tile centres.' };
}

function crossingProbe(build) {
  const route = templeRoute(build);
  const failures = [];
  let trials = 0;
  for (const [, z] of route.slice(0, 3)) {
    for (const offset of [0, .5, 1, 1.5]) {
      trials++;
      const landing = z - offset - speed * 2 * lift / gravity;
      if (!supported(route, 0, landing)) failures.push(
        'jump ' + (1 - z / 5) + ', takeoff ' + offset + ' units past the centre');
    }
  }
  return { trials, failures, method: 'Test forward jumps from each platform at four takeoff points. Checks landing support only, ignoring seals and turns.' };
}

export function compareOptions(item, answers, additions) {
  return item.options.map((option, index) => {
    const project = compileProject({ ...answers, [item.id]: index }, additions);
    const { recipes, missing } = project;
    const levelMatch = /^(exit|quest|hazard|gem-order)-(\d+)$/.exec(item.id);
    let level = levelMatch ? Number(levelMatch[2]) : 1;
    if (item.id.startsWith('exit-') && recipes[item.id] > 0) level++;
    const probe = recipes['game-type'] === 0 ? jumpProbe(recipes) :
      recipes['game-type'] === 1 ? islandProbe(recipes, level) :
      recipes['game-type'] === 2 ? crossingProbe(recipes) : null;
    return {
      name: option.name, open: missing.map(question => question.title),
      method: probe?.method, trials: probe?.trials, failed: probe?.failures.length,
      counterexample: probe?.failures[0],
    };
  });
}

export function verdict(results) {
  if (!results[0]?.trials) return 'Choose a game type to run gameplay checks.';
  if (new Set(results.map(row => row.method)).size > 1) {
    return 'These options use different tests. Their scores cannot establish a winner.';
  }
  const best = Math.min(...results.map(row => row.failed / row.trials));
  const winners = results.filter(row => row.failed / row.trials === best);
  if (winners.length === results.length) return 'Inconclusive. Every option had the same failure rate in this test.';
  return winners.map(row => row.name).join(' and ') + ' had the lowest failure rate in this test.';
}
