export const demoMechanic = {
  name: 'Double jump',
  summary: 'A second jump in mid-air.',
  gains: 'Lets players recover from a jump they mistimed.',
  costs: 'Makes short gaps easier and changes which platforms are reachable.',
  undo: 'Medium — later levels may rely on the extra height.',
};

const artStyle = {
  id: 'art', defaultIndex: 0, title: 'Art style', stage: 'Direction', aspect: 'design',
  prompt: 'How should the world look?',
  options: [
    { name: 'Colour pixels', summary: 'Bright terrain and a full-colour explorer.', gains: 'Landmarks read by colour.', costs: 'A wider palette to balance.', undo: 'Low — switch the palette.' },
    { name: 'Pocket monochrome', summary: 'An olive-green handheld print.', gains: 'A compact, distinctive silhouette.', costs: 'Landmarks rely on contrast.', undo: 'Low — restore full colour.' },
  ],
};

export const aspects = [
  { id: 'all', title: 'All' },
  { id: 'design', title: 'Design' },
  { id: 'implementation', title: 'Implementation' },
];

export function matchesAspect(item, aspect) {
  return aspect === 'all' || item.aspect === 'shared' || item.aspect === aspect;
}

export const questions = [
  {
    id: 'mechanic', defaultIndex: 0,
    parent: 'game-type', requires: 0,
    title: 'Core mechanic',
    prompt: 'How should the player interact with the world?',
    stage: 'Shape',
    aspect: 'design',
    critical: true,
    options: [
      {
        name: 'Run and jump', summary: 'Simple, familiar and quick to build.',
        gains: 'Fast to build, easy to test, familiar to players.',
        costs: 'Less unique, narrower long-term depth.',
        undo: 'Low — can evolve later.',
      },
      {
        name: 'Run, jump and dash', summary: 'More expressive movement and skill.',
        gains: 'More room for timing and expressive movement.',
        costs: 'More tuning, especially around gaps and landings.',
        undo: 'Medium — levels may depend on the dash.',
      },
      {
        name: 'Exploration (Metroidvania)', summary: 'Discover a star to unlock a second jump in mid-air.',
        gains: 'More room for discovery and returning to old places.',
        costs: 'Needs a map, gating and more levels to test.',
        undo: 'High — changes how the whole world fits together.',
      },
    ],
  },
  {
    id: 'level', defaultIndex: 0,
    parent: 'game-type', requires: 0,
    title: 'Level design',
    prompt: 'What shape should the first level take?',
    stage: 'Build',
    aspect: 'shared',
    options: [
      { name: 'Gentle climb', summary: 'A short climb that teaches the jump.', gains: 'Easy to learn by playing.', costs: 'Limited replay value.', undo: 'Low — swap the platform layout.' },
      { name: 'Long jumps', summary: 'Fewer platforms with wider gaps.', gains: 'Makes timing matter.', costs: 'Mistakes carry more weight.', undo: 'Low — shorten the gaps.' },
      { name: 'High route', summary: 'A steeper stack of platforms.', gains: 'Gives the player a clear goal overhead.', costs: 'Harder to read on a narrow screen.', undo: 'Low — lower a few platforms.' },
    ],
  },
  {
    id: 'fall-recovery', defaultIndex: 0, parent: 'level', title: 'Fall recovery', stage: 'Build', aspect: 'implementation',
    prompt: 'Where does the player respawn after falling?',
    options: [
      { name: 'Back to the start', summary: 'Falling sends the player to the first platform.', gains: 'One spawn point to maintain.', costs: 'Players repeat jumps they already made.', undo: 'Low — keep the same route.' },
      { name: 'Last platform', summary: 'Respawn on the last platform the player landed on.', gains: 'Keeps practice focused on the next jump.', costs: 'The game needs to remember the last landing.', undo: 'Low — restore the original spawn point.' },
    ],
  },
  {
    id: 'platformer-camera', defaultIndex: 0, parent: 'game-type', requires: 0,
    title: 'Camera', stage: 'Build', aspect: 'shared',
    prompt: 'How much of the route should the player see at once?',
    options: [
      { name: 'Fixed view', summary: 'Keep the whole route in view.', gains: 'See the destination and plan jumps from the start.', costs: 'The explorer appears smaller.', undo: 'Low — switch the camera and keep the route.' },
      { name: 'Side-scrolling', summary: 'Follow the explorer horizontally and reveal the route as they move.', gains: 'More room for the explorer and nearby landings.', costs: 'Distant platforms are revealed as you approach.', undo: 'Low — switch the camera and keep the route.' },
    ],
  },
  {
    id: 'progression',
    parent: 'game-type', requires: 0,
    title: 'Progression',
    prompt: 'What should mark the end of a run?',
    stage: 'Detail',
    aspect: 'design',
    options: [
      { name: 'Reach the beacon', summary: 'One clear destination.', gains: 'The player can see where to go.', costs: 'One reason to play again.', undo: 'Low — add another objective later.' },
      { name: 'Collect three stars', summary: 'A reason to visit every platform.', gains: 'Rewards exploring the route.', costs: 'Adds a count to track.', undo: 'Low — remove the pickups.' },
    ],
  },
  {
    id: 'star-power', parent: 'progression', requires: 1, title: 'Star power', stage: 'Detail', aspect: 'design',
    prompt: 'What happens when the three stars reach the lantern?',
    options: [
      { name: 'Light the beacon', summary: 'Deliver all three stars to finish at the summit.', gains: 'A clear finish at the top.', costs: 'One traversal of the route.', undo: 'Low — the platforms stay in place.' },
      { name: 'Carry the flame home', summary: 'Light the lantern, then carry its flame back to the first ledge.', gains: 'The same gaps become a downhill return journey.', costs: 'The player must retrace the climb.', undo: 'Low — finish at the summit again.' },
    ],
  },
];

export const gameType = {
  id: 'game-type', title: 'Game type', stage: 'Direction', aspect: 'shared', critical: true,
  prompt: 'What kind of game are we building?',
  options: [
    { name: 'Side-view platformer', summary: 'Jump across a short route to a beacon.', gains: 'One clear path and a familiar jump.', costs: 'Exploration is mostly left to right.', undo: 'High — changes movement and level layout.' },
    { name: 'Isometric adventure', summary: 'Explore a small pixel-art island.', gains: 'Room to explore in four directions.', costs: 'Needs landmarks to make navigation readable.', undo: 'High — changes movement and level layout.' },
    { name: '3D temple explorer', summary: 'Run and leap through a ruined sanctuary in third person.', gains: 'Explore depth and height from behind the explorer.', costs: 'Landing distances are harder to judge.', undo: 'High — changes controls, camera and level design.' },
  ],
};

const templeQuestions = [
  {
    id: 'temple-chasm', parent: 'game-type', requires: 2, defaultIndex: 0,
    title: 'Chasm', stage: 'Direction', aspect: 'design', prompt: 'What lies below the temple?',
    options: [
      { name: 'Sunken ruins', summary: 'A lagoon beneath an overgrown shrine.', gains: 'Cool water contrasts with gold.', costs: 'The water looks swimmable but resets the run.', undo: 'Low — swap the setting.' },
      { name: 'Lava chamber', summary: 'A molten river lights the stone from below.', gains: 'The danger is clear.', costs: 'Less contrast with the gold seals.', undo: 'Low — restore the lagoon.' },
    ],
  },
  {
    id: 'temple-route', parent: 'game-type', requires: 2, defaultIndex: 0,
    title: 'Crossing', stage: 'Build', aspect: 'shared', prompt: 'How should the explorer cross the chasm?',
    options: [
      { name: 'Stone bridge', summary: 'Walk straight to the shrine.', gains: 'Explore without timing jumps.', costs: 'Less tension on the approach.', undo: 'Low — remove the spans.' },
      { name: 'Broken pillars', summary: 'Jump between stone platforms.', gains: 'Every landing needs a decision.', costs: 'Timing matters even on a straight path.', undo: 'Low — reconnect the platforms.' },
    ],
  },
  {
    id: 'temple-seals', parent: 'game-type', requires: 2, defaultIndex: 0,
    title: 'Temple gate', stage: 'Detail', aspect: 'design', prompt: 'What unlocks the sun gate?',
    options: [
      { name: 'One sun seal', summary: 'Collect the seal over the first pillar.', gains: 'Keep the path direct.', costs: 'Little reason to turn.', undo: 'Low — add a second seal.' },
      { name: 'Twin seals', summary: 'Collect a second seal off to the right.', gains: 'Rewards exploring the side terrace.', costs: 'Adds a return trip to the route.', undo: 'Low — remove the detour.' },
    ],
  },
];

const adventureQuestions = [
  {
    id: 'adventure-movement', defaultIndex: 0, parent: 'game-type', requires: 1, title: 'Movement', stage: 'Shape', aspect: 'design', prompt: 'How should the explorer get around?',
    options: [
      { name: 'Walk', summary: 'Explore the island at a steady pace.', gains: 'Easy to steer around trees.', costs: 'Long routes take more time.', undo: 'Low — adjust the walking speed.' },
      { name: 'Walk and sprint', summary: 'Hold Shift or use Sprint to move faster.', gains: 'Get across the island faster.', costs: 'Tighter turns take more care.', undo: 'Low — walking remains available.' },
    ],
  },
  {
    id: 'adventure-map', parent: 'game-type', requires: 1, title: 'Island layout', stage: 'Build', aspect: 'shared', prompt: 'Where should the route take the explorer?',
    options: [
      { name: 'Woodland clearing', summary: 'Find the gate past a cluster of trees.', gains: 'Landmarks make the island easy to learn.', costs: 'One small area to explore.', undo: 'Low — terrain is independent of movement.' },
      { name: 'River crossing', summary: 'Find the bridge and cross to the far bank.', gains: 'The bridge gives the journey a landmark.', costs: 'One narrow crossing channels the route.', undo: 'Low — swap the terrain preset.' },
    ],
  },
  {
    id: 'adventure-trail', defaultIndex: 0, parent: 'adventure-map', title: 'Trail visibility', stage: 'Shape', aspect: 'design',
    prompt: 'How much help should the explorer get finding the gate?',
    options: [
      { name: 'Marked trail', summary: 'A dirt path shows the way to the gate.', gains: 'The route is readable on a small screen.', costs: 'Players have fewer reasons to look around.', undo: 'Low — hide the path without changing the island.' },
      { name: 'Explore freely', summary: 'Look for the gate using terrain and landmarks.', gains: 'Finding your way becomes part of the game.', costs: 'Players may take longer to find the crossing.', undo: 'Low — bring back the path.' },
    ],
  },
  {
    id: 'adventure-collision', defaultIndex: 0, parent: 'adventure-map', title: 'Tree collision', stage: 'Build', aspect: 'implementation',
    prompt: 'Which part of a tree should block movement?',
    options: [
      { name: 'Whole tile', summary: 'The player walks around each tree tile.', gains: 'Collision follows the tile grid.', costs: 'The visible space under the canopy still blocks movement.', undo: 'Low — change the collision footprint.' },
      { name: 'Trunk only', summary: 'The player can walk under the canopy around the trunk.', gains: 'More usable space between trees.', costs: 'Smaller collision boundaries take more playtesting.', undo: 'Low — restore tile collision.' },
    ],
  },
  {
    id: 'adventure-bridge', defaultIndex: 0, parent: 'adventure-map', requires: 1, title: 'Bridge width', stage: 'Build', aspect: 'design',
    prompt: 'How much room should the explorer have on the bridge?',
    options: [
      { name: 'Wide bridge', summary: 'Two tiles give the explorer room to cross.', gains: 'Easier to line up the crossing.', costs: 'Less challenge at the river.', undo: 'Low — remove one row of planks.' },
      { name: 'Narrow bridge', summary: 'A single row of planks crosses the river.', gains: 'Makes finding and lining up the crossing matter.', costs: 'Less forgiving with touch controls.', undo: 'Low — restore the second row.' },
    ],
  },
  {
    id: 'adventure-goal', parent: 'game-type', requires: 1, title: 'Quest', stage: 'Detail', aspect: 'design', prompt: 'What should the explorer do before leaving?',
    options: [
      { name: 'Reach the gate', summary: 'Follow the trail to the gate.', gains: 'Start playing with a single clear goal.', costs: 'Little reason to leave the main route.', undo: 'Low — an objective can be added later.' },
      { name: 'Find the three gems', summary: 'Collect every gem to unlock the gate.', gains: 'Rewards exploring different corners.', costs: 'The player needs to track what is left.', undo: 'Low — remove the collection requirement.' },
    ],
  },
];

const destinations = [
  { name: 'End the journey', summary: 'Finish the adventure at this gate.', gains: 'A short, complete game.', costs: 'No onward route.', undo: 'Low — open the gate again.' },
  { name: 'Frost pass', summary: 'Cross an icy stream between snow-covered pines.', gains: 'A tight mountain crossing.', costs: 'Less room to roam.', undo: 'Low — change the destination.' },
  { name: 'Amber ruins', summary: 'Wind between sandstone pillars to the old arch.', gains: 'An open ruin to explore.', costs: 'The exit is less obvious.', undo: 'Low — change the destination.' },
];

const islandQuest = adventureQuestions.find(question => question.id === 'adventure-goal');

function gemOrder(level, parent) {
  return {
    id: `gem-order-${level}`, parent, requires: 1, defaultIndex: 0, title: 'Gem order', stage: 'Shape', aspect: 'design',
    prompt: 'How should the explorer unlock the gem seals?',
    options: [
      { name: 'Any order', summary: 'Collect gems along any route.', gains: 'Freedom to explore.', costs: 'Less route planning.', undo: 'Low — keep the same gem positions.' },
      { name: 'Follow the glow', summary: 'Each gem lights the next one in the sequence.', gains: 'Creates a treasure trail across the island.', costs: 'A dormant gem needs a return visit.', undo: 'Low — release all three seals.' },
    ],
  };
}

function onward(level, parent) {
  return {
    id: `exit-${level}`, parent, title: `Beyond level ${level}`, stage: 'Build', aspect: 'design',
    prompt: 'What should the player find beyond this gate?', options: destinations,
  };
}

function recipeFor(question, choices) {
  const index = choices[question.id] ?? 0;
  return question.options[index]?.recipe ?? index;
}

export function buildProject(answers, additions) {
  const choices = { ...answers };
  const active = new Map();
  const candidates = [gameType, ...questions, ...adventureQuestions, ...templeQuestions, artStyle, gemOrder(1, islandQuest.id), onward(1, islandQuest.id)];
  for (const question of candidates) {
    if (question.parent) {
      const parent = active.get(question.parent);
      if (!parent || choices[parent.id] === undefined || (question.requires !== undefined && recipeFor(parent, choices) !== question.requires)) continue;
    }
    const item = {
      ...question, options: [...question.options, ...(additions[question.id] ?? [])],
    };
    if (choices[item.id] === undefined && item.defaultIndex !== undefined) choices[item.id] = item.defaultIndex;
    active.set(item.id, item);
    if (item.id.startsWith('exit-') && choices[item.id] !== undefined && recipeFor(item, choices) > 0) {
      const level = Number(item.id.slice(5)) + 1;
      const quest = { ...islandQuest, id: `quest-${level}`, parent: item.id,
        requires: undefined, title: `Level ${level} objective` };
      const hazard = {
        id: `hazard-${level}`, defaultIndex: 0, parent: quest.id, title: `Level ${level} hazard`, stage: 'Build', aspect: 'design',
        prompt: 'What should the explorer encounter on the way?',
        options: [
          { name: 'Quiet passage', summary: 'Give the explorer time to look around.', gains: 'An unhurried route.', costs: 'Less pressure at the crossing.', undo: 'Low — introduce a patrol.' },
          { name: 'Patrolling wisp', summary: 'Dodge a roaming light. Touching it returns you to the entrance.', gains: 'A timing challenge along the trail.', costs: 'A collision costs progress along the route.', undo: 'Low — remove the patrol.' },
        ],
      };
      candidates.push(quest, gemOrder(level, quest.id), hazard, onward(level, quest.id));
    }
  }
  return { questions: [...active.values()], choices };
}

export function resolveBuild(questions, choices) {
  const build = Object.fromEntries(questions.filter(question => choices[question.id] !== undefined)
    .map(question => [question.id, recipeFor(question, choices)]));
  for (const question of questions.filter(item => item.id.startsWith('exit-') && build[item.id] > 0)) {
    const option = question.options[choices[question.id]];
    build[`${question.id}-name`] = option.name;
    if (option.gate) build[`${question.id}-gate`] = option.gate;
  }
  return build;
}

export function snapshotBuild({ questions, choices }) {
  return {
    recipes: resolveBuild(questions, choices),
    decisions: questions.map(({ id, title, options }) => ({ id, title, answer: options[choices[id]].name })),
  };
}

export function notebookText(questions, choices, answers, name = 'Little Worlds') {
  const entries = questions.map((question) => {
    const option = question.options[choices[question.id]];
    if (!option) return `## ${question.title}\n\nOpen. ${question.prompt}`;
    const exit = option.gate ? `\nExit tile: column ${option.gate[0] + 1}, row ${option.gate[1] + 1}` : '';
    const label = answers[question.id] === undefined ? 'Default option' : 'Chosen option';
    return `## ${question.title}\n\n${label}: ${option.name}${exit}\n\n- Gains: ${option.gains}\n- Costs: ${option.costs}\n- Reversibility: ${option.undo}`;
  });
  return ['# ' + name, ...entries].join('\n\n') + '\n';
}

export const exampleGames = [
  {
    name: 'Lantern run',
    description: 'Dash between the ledges, collect three stars and bring the flame back to camp.',
    answers: { 'game-type': 0, mechanic: 1, 'platformer-camera': 1, progression: 1, 'star-power': 1, 'fall-recovery': 1 },
  },
  {
    name: 'The frost crossing',
    description: 'Follow the glow to open the island gate. On the far side, a wisp patrols the snowy crossing.',
    answers: { 'game-type': 1, 'adventure-map': 1, 'adventure-movement': 1, 'adventure-goal': 1,
      'gem-order-1': 1, 'exit-1': 1, 'quest-2': 0, 'hazard-2': 1, 'exit-2': 0 },
  },
].map(({ name, description, answers }) => {
  return { name, description, ...snapshotBuild(buildProject(answers, {})) };
});
