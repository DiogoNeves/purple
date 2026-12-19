import { activeDecisions, aspectOf, revise } from './studio-model.js';

export function decisionContext(nodes) {
  return nodes.map(({ id, question, answer, parent, risk, options, aspect, foundation, links, review }) =>
    ({ id, question, answer, parent, risk, aspect: aspect ?? 'Game', foundation, links, review, options: options.map(item => item.name) }));
}

function answers(project) {
  return activeDecisions(project).filter(node => aspectOf(node) === 'Game' && node.answer)
    .map(({ id, question, answer, parent }) => ({ id, question, answer, parent }));
}

// Save the baseline alongside the draft so reload, undo and failed builds all
// refer to the exact same code. Never use chat or a build number as a cursor.
export function stageChoice(project, action) {
  const next = revise(project, { nodes: [], edits: [], modules: [] }, action);
  next.history = project.history;
  next.baseline = project.baseline ?? answers(project);
  // While staged, only choices can change. Keep the original versions of
  // affected rows so discarding after reload also restores review flags.
  const saved = project.beforeDraft ?? { rows: {}, artefacts: project.artefacts, studies: project.studies };
  const rows = { ...saved.rows };
  project.nodes.forEach((node, i) => {
    if (node.id === action.id || node.review !== next.nodes[i].review) rows[node.id] ??= node;
  });
  next.beforeDraft = { ...saved, rows };
  if (!changes(next).length) {
    if (project.baseline) return discardDraft(next);
    delete next.baseline;
    delete next.beforeDraft;
  }
  return next;
}

export function discardDraft(project) {
  const { baseline, beforeDraft, ...game } = project;
  const { rows, artefacts, studies } = beforeDraft;
  return { ...game, artefacts, studies, nodes: game.nodes.map(node => rows[node.id] ?? node) };
}

export function changes(project) {
  if (!project.baseline) return [];
  const previous = new Map(project.baseline.map(item => [item.id, item]));
  const delta = [];
  for (const item of answers(project)) {
    const old = previous.get(item.id);
    previous.delete(item.id);
    if (old?.answer !== item.answer) delta.push({ ...item, previous: old?.answer });
  }
  for (const item of previous.values()) delta.push({ ...item, previous: item.answer, answer: null });
  return delta;
}

export function compilePayload(project, release) {
  const decisions = changes(project);
  if (!decisions.length) return;
  const target = decisions.findLast(item => item.answer);
  return { kind: 'studio', brief: project.brief, engine: project.engine ?? 'canvas',
    modules: project.modules, decisions,
    action: { type: 'compile', aspect: 'Game', id: target?.id, release,
      message: 'Compile ' + decisions.length + ' decision changes' } };
}

export function compareInputs(project, payload) {
  const { brief, engine, modules, decisions, action } = payload;
  const bytes = value => new TextEncoder().encode(JSON.stringify(value)).length;
  const full = decisionContext(activeDecisions(project));
  const history = project.history.filter(entry => aspectOf(entry) === 'Game').slice(-3);
  return {
    code: bytes(modules), delta: bytes(decisions), graph: bytes(full),
    input: bytes({ brief, decisions, modules, action, engine }),
    full: bytes({ brief, decisions: full, modules, action, history, engine }),
  };
}
