// Shared by the specs of the two new towns (PLAY-036): what of a town can be walked to.
/**
 * Page side: flood the free ground of `box` from `from` ([x, z]) in half-metre steps, as wide as the hero is.
 * @param {{from: number[], box: number[], want: Array<[string, number, number]>, water?: number[][]}} o
 * @returns {{missing: string[], wet: number[][]}} the wanted points nobody can come within 2.5 m of, and the water walked on
 */
export function reach({ from, box, want, water = [] }) {
  const { Collide, S } = window.KQ.Game;
  const CELL = 0.5;
  const TILE = 16;
  const tiles = new Map(); // the colliders by tile, so that a step looks at a few and not at thousands
  const key = (x, z) => Math.floor(x / TILE) + ":" + Math.floor(z / TILE);
  S.world.colliders.forEach((c) => {
    for (let x = c.minX - 1; x < c.maxX + 1 + TILE; x += TILE)
      for (let z = c.minZ - 1; z < c.maxZ + 1 + TILE; z += TILE) {
        const k = key(Math.min(x, c.maxX + 1), Math.min(z, c.maxZ + 1));
        if (!tiles.has(k)) tiles.set(k, new Set());
        tiles.get(k).add(c);
      }
  });
  const lists = new Map([...tiles].map(([k, set]) => [k, [...set]]));
  const free = (x, z) => !Collide.blockedAt(lists.get(key(x, z)) || [], x, z, 0.3);
  const seen = new Set();
  const open = [[Math.round(from[0] / CELL), Math.round(from[1] / CELL)]];
  while (open.length) {
    const [i, k] = open.pop();
    const id = i * 100_000 + k;
    const [x, z] = [i * CELL, k * CELL];
    if (seen.has(id) || x < box[0] || x > box[2] || z < box[1] || z > box[3] || !free(x, z))
      continue;
    seen.add(id);
    open.push([i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]);
  }
  const near = (x, z, r) => {
    const n = Math.ceil(r / CELL);
    const [ci, ck] = [Math.round(x / CELL), Math.round(z / CELL)];
    for (let i = -n; i <= n; i += 1)
      for (let k = -n; k <= n; k += 1)
        if (Math.hypot(i, k) * CELL <= r && seen.has((ci + i) * 100_000 + ck + k)) return true;
    return false;
  };
  return {
    missing: want.filter(([, x, z]) => !near(x, z, 2.5)).map((w) => w[0]),
    wet: water.filter(([x, z]) => near(x, z, 0.4)),
  };
}
