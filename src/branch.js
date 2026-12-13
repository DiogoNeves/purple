// Only active branches are reachable. The model never selects the next target.
export function descendants(nodes, root) {
  const ids = new Set([root]);
  for (const node of nodes) {
    if (ids.has(node.parent?.split('/')[0])) ids.add(node.id);
  }
  return nodes.filter(node => ids.has(node.id));
}

export function nextDelegated(nodes, root) {
  const branch = descendants(nodes, root);
  const open = branch.filter(node => !node.answer);
  const critical = branch.find(node => node.review) ?? open.find(node => node.risk !== 'reversible');
  if (critical) return { critical };
  if (!open.length) return { done: true };
  const node = open[0];
  const answer = node.options[0].name;
  return { action: { type: 'delegate', id: node.id, answer, message: node.question + ' → ' + answer } };
}

export function lineage(nodes, id) {
  const path = [];
  let item = nodes.find(node => node.id === id);
  while (item) {
    path.unshift(item);
    const parent = item.parent?.split('/')[0];
    item = nodes.find(node => node.id === parent);
  }
  return path;
}
