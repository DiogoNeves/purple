// The run, landing checks and experiment use the same distances in world units.
export const speed = 5.6;
export const gravity = 16;
export const lift = 7.2;
export const sealLocations = [[0, -5], [4, -10]];

export function templeRoute(decisions) {
  // Each rectangle is [centre x, centre z, width, depth].
  const route = [[0, 0, 6, 4], [0, -5, 3.4, 3], [0, -10, 3.4, 3], [0, -16, 8, 6]];
  if (decisions['temple-route'] !== 1) {
    route.push([0, -2.75, 2, 1.5], [0, -7.5, 2, 2], [0, -12.25, 2, 1.5]);
  }
  if (decisions['temple-seals'] === 1) route.push([3.4, -10, 3.4, 2.6]);
  return route;
}

export function supported(route, x, z) {
  return route.some(([cx, cz, w, d]) => Math.abs(x - cx) <= w / 2 && Math.abs(z - cz) <= d / 2);
}
