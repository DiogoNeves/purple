export function activeDecisions(project, parent = null) {
  return project.nodes.filter(node => node.parent === parent).flatMap(node =>
    [node, ...activeDecisions(project, node.id + '/' + node.answer)]);
}

export const aspectOf = node => node?.aspect ?? 'Game';
export const aspects = project => [...new Set(['Game', ...project.nodes.map(aspectOf)])];

function validLinks(links, active, self) {
  const ids = new Set(active.map(item => item.id));
  ids.delete(self);
  return (links ?? []).filter(link => ids.delete(link.id));
}

// A changed answer can affect siblings, other aspects and archived paths.
// Walk the reverse edges once, even when two questions influence each other.
function invalidate(nodes, changed, artefacts) {
  const affected = new Set(changed);
  for (const id of affected) {
    for (const node of nodes) {
      if (affected.has(node.id)) continue;
      if (node.links?.some(link => link.id === id) || (node.parent?.split('/')[0] === id && !changed.has(id))) {
        node.review = true;
        affected.add(node.id);
      }
    }
  }
  return artefacts.map(doc => doc.links.some(link => affected.has(link.id)) ? { ...doc, review: true } : doc);
}

export function switchImpact(project, target, answer) {
  const before = activeDecisions(project);
  const nodes = project.nodes.map(node => node.id === target.id ? {...node, answer} : {...node});
  const after = activeDecisions({nodes});
  const oldIds = new Set(before.map(n => n.id));
  const newIds = new Set(after.map(n => n.id));
  const paused = before.filter(n => !newIds.has(n.id));
  const restored = after.filter(n => !oldIds.has(n.id));
  const changed = new Set([target.id, ...paused.map(n => n.id)]);
  const docs = invalidate(nodes, changed, project.artefacts ?? []);
  const review = after.filter(n => n.review && !project.nodes.find(old => old.id === n.id)?.review);
  const kept = after.filter(n => n.id !== target.id && oldIds.has(n.id) && n.answer && !n.review);
  return { paused, restored, kept, review, drafts: docs.filter((doc,i) => doc !== project.artefacts[i]) };
}

function choose(node, answer) {
  node.answer = answer;
  if (!node.options.some(option => option.name === answer)) {
    node.options = [...node.options, { name: answer, tradeoff: 'Custom option' }];
  }
}

export function revise(previous, graph, action) {
  if (action.type === 'compile') {
    const { baseline, beforeDraft, ...compiled } = previous;
    previous = compiled;
    graph = { nodes: graph.nodes, modules: graph.modules, reply: graph.reply, controls: graph.controls, edits: [] };
  }
  const aspect = action.aspect ?? 'Game';
  const planning = aspect !== 'Game' || ['foundations','artefact','aspect','deepen'].includes(action.type);
  if (planning) graph = { ...graph, modules: [], controls: '', engine: previous.engine, edits: [] };
  const engine = graph.engine ?? previous.engine ?? 'canvas';
  const switching = previous.modules.length && engine !== (previous.engine ?? 'canvas');
  if (switching && action.type !== 'convert') throw new Error('Choose a renderer explicitly before converting the game.');
  const modules = new Map((switching ? [] : previous.modules).map(part => [part.id, part]));
  for (const part of graph.modules) modules.set(part.id, part);
  if (!modules.size) throw new Error('No playable version arrived. Try again.');
  const nodes = previous.nodes.map(node => ({ ...node }));
  const active = activeDecisions(previous);
  const changed = new Set();
  const target = nodes.find(node => node.id === action.id);
  if (target && aspectOf(target) !== aspect) throw new Error('This decision belongs to a different aspect.');
  if (action.type === 'delegate' && (!target || target.review || target.answer || target.risk !== 'reversible' ||
      action.answer !== target.options[0].name || graph.edits.length)) {
    throw new Error('Delegation paused. This change needs review.');
  }
  if (target && action.answer) {
    if (target.answer !== action.answer) changed.add(target.id);
    target.review = false;
    choose(target, action.answer);
    target.delegated = action.type === 'delegate';
  }
  // Only a general chat instruction can propose answers beyond its target.
  for (const edit of action.type === 'chat' ? graph.edits : []) {
    const node = nodes.find(item => item.id === edit.id);
    if (!node || aspectOf(node) !== aspect || node === target || !active.some(item => item.id === node.id)) continue;
    if (edit.answer.trim()) {
      if (node.answer !== edit.answer) changed.add(node.id);
      choose(node, edit.answer);
      node.delegated = false;
    }
  }
  const parent = target ? target.id + '/' + target.answer : null;
  // Hidden descendants no longer supply usable answers to the active graph.
  const visible = activeDecisions({ nodes });
  for (const old of active) if (!visible.some(item => item.id === old.id)) changed.add(old.id);
  const artefacts = invalidate(nodes, changed, previous.artefacts ?? []);
  if (action.type === 'artefact') {
    if (!graph.body?.trim()) throw new Error('The draft was empty. Try again.');
    artefacts.push({ title: graph.title, body: graph.body, reply: graph.reply, aspect, links: validLinks(graph.links, visible) });
  }
  for (const { id, decision } of graph.reframes ?? []) {
    const node = visible.find(item => item.id === id);
    if (!target || !node || node.answer || aspectOf(node) !== aspect || action.type === 'delegate') continue;
    Object.assign(node, decision, {
      risk: node.foundation ? 'critical' : decision.risk, review: false,
      links: validLinks([...(node.links ?? []), ...decision.links], visible, id),
    });
  }
  const foundation = ['start', 'foundations'].includes(action.type);
  const added = [];
  for (const item of graph.nodes) {
    if (!foundation && nodes.some(node => aspectOf(node) === aspect && node.parent === parent && node.question === item.question)) continue;
    const id = 'd' + nodes.length;
    const links = validLinks(item.links, visible, id);
    if (foundation && added.length) links.push({ id: added.at(-1).id,
      why: added.length === 1 ? 'The intended experience determines what belongs in the first release.' : 'The agreed scope sets the build requirements.' });
    const node = { ...item, id, aspect, links, parent, answer: null };
    if (foundation) {
      node.foundation = ['Vision', 'Scope', 'Implementation'][added.length];
      node.risk = 'critical';
    }
    nodes.push(node);
    added.push(node);
  }
  if (foundation) {
    nodes.unshift(...nodes.splice(previous.nodes.length));
    // Older projects already have mechanics. Attach them to the new direction
    // without moving them or replacing their saved answers.
    for (const node of nodes.slice(added.length)) {
      if (!node.parent && aspectOf(node) === 'Game') {
        node.links = [...(node.links ?? []), { id: added[1].id, why: 'Check this feature against the agreed scope.' }];
      }
    }
  }
  if (action.type === 'start') {
    const quotes = new Set();
    const facts = [];
    for (const item of graph.commitments ?? []) {
      const quote = item.answer?.trim();
      if (!quote || !previous.brief.includes(quote) || quotes.has(quote.toLowerCase())) continue;
      quotes.add(quote.toLowerCase());
      const node = { ...item, id: 'd' + (nodes.length + facts.length), parent: null, aspect,
        fromBrief: quote, links: [] };
      choose(node, quote);
      facts.push(node);
    }
    nodes.unshift(...facts);
  }
  // Advice and numeric results depend on the exact game version.
  const studies = graph.modules.length || action.answer || graph.edits.length ? {} : previous.studies;
  return { ...previous, starter: previous.starter && !graph.modules.length && !action.answer && !graph.edits.length, artefacts, studies, engine, title: previous.title || graph.title, nodes,
    modules: graph.modules.length ? [...modules.values()] : previous.modules,
    build: (previous.build ?? 0) + Number(!!graph.modules.length),
    controls: graph.controls || previous.controls,
    history: [...previous.history, { aspect, request: action.message, reply: graph.reply }] };
}
