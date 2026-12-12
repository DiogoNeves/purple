export function activeDecisions(project, parent = null) {
  return project.nodes.filter(node => node.parent === parent).flatMap(node =>
    [node, ...activeDecisions(project, node.id + '/' + node.answer)]);
}

function choose(node, answer) {
  node.answer = answer;
  if (!node.options.some(option => option.name === answer)) {
    node.options = [...node.options, { name: answer, tradeoff: 'Custom option' }];
  }
}

export function revise(previous, graph, action) {
  const engine = graph.engine ?? previous.engine ?? 'canvas';
  const switching = previous.modules.length && engine !== (previous.engine ?? 'canvas');
  if (switching && action.type !== 'convert') throw new Error('Choose a renderer explicitly before converting the game.');
  const modules = new Map((switching ? [] : previous.modules).map(part => [part.id, part]));
  for (const part of graph.modules) modules.set(part.id, part);
  if (!modules.size) throw new Error('No playable version arrived. Try again.');
  const nodes = previous.nodes.map(node => ({ ...node }));
  const active = activeDecisions(previous);
  const target = nodes.find(node => node.id === action.id);
  if (action.type === 'delegate' && (!target || target.answer || target.risk !== 'reversible' ||
      action.answer !== target.options[0].name || graph.edits.length)) {
    throw new Error('Delegation paused. This change needs review.');
  }
  if (target && action.answer) {
    choose(target, action.answer);
    target.delegated = action.type === 'delegate';
  }
  for (const edit of graph.edits) {
    const node = nodes.find(item => item.id === edit.id);
    if (!node || node === target || !active.some(item => item.id === node.id)) continue;
    if (edit.answer.trim()) {
      choose(node, edit.answer);
      node.delegated = false;
    }
  }
  const parent = target ? target.id + '/' + target.answer : null;
  for (const item of graph.nodes) {
    if (nodes.some(node => node.parent === parent && node.question === item.question)) continue;
    nodes.push({ ...item, id: 'd' + nodes.length, parent, answer: null });
  }
  // Advice and numeric results depend on the exact game version.
  return { ...previous, studies: graph.modules.length || action.answer || graph.edits.length ? {} : previous.studies, engine, title: previous.title || graph.title, nodes, modules: [...modules.values()],
    controls: graph.controls || previous.controls,
    history: [...previous.history, { request: action.message, reply: graph.reply }] };
}
