const { test } = require('node:test'),
  assert = require('node:assert/strict');
const F = require('../js/frontier'),
  W = require('../js/trail'),
  Sim = require('../js/simulation'),
  v1 = require('./v1.json');
const home = W.places[0];
const create = (seed) => ({ ...Sim.create(seed, home, W.river), scene: 'world' });
// Terrain is independent of the mine seed. Flood fill once per water level,
// checking every generated entrance AND the short approach off the grid.
function reachable(day) {
  const key = (x, y) => 3000 * y + x,
    queue = [home],
    seen = new Set([key(home.x, home.y)]);
  for (const { x, y } of queue)
    for (const [dx, dy] of [
      [20, 0],
      [-20, 0],
      [0, 20],
      [0, -20],
    ]) {
      const a = x + dx,
        b = y + dy,
        k = key(a, b);
      if (!seen.has(k) && W.edge(x, y, a, b, day)) {
        seen.add(k);
        queue.push({ x: a, y: b });
      }
    }
  return (p) => {
    const q = W.nearest(p.x, p.y, day);
    return seen.has(key(q.x, q.y)) && W.edge(q.x, q.y, p.x, p.y, day);
  };
}
test('100 seeds: every entrance and landmark connects at both water levels, A* reaches the goal', () => {
  const normal = reachable(1),
    high = reachable(3);
  let count = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const s = create(seed);
    s.day = seed % 2 ? 1 : 3;
    for (const p of [...W.places, ...F.sites, ...F.town, ...s.caves]) assert.ok(normal(p) && high(p));
    const c = s.caves[s.special],
      path = W.plan(s, c).path;
    assert.deepEqual(path.at(-1), { x: c.x, y: c.y });
    const types = new Set();
    for (const mine of s.caves) {
      s.curCave = mine.id;
      s.scene = 'cave';
      s.energy = 100;
      s.crosscut = false;
      for (let l = 0; l < 3; l++) {
        s.caveLevel = l;
        s.crosscut = false;
        let g = F.layout(s);
        types.add(g.id);
        s.caveX = g.start;
        if (g.gate) {
          if (g.id !== 1) assert.ok(F.crossing(s, g.exit));
          s.caveX = g.gate + Math.sign(g.start - g.gate) * 32;
          assert.ok(F.resolve(s, false));
          g = F.layout(s);
        }
        assert.ok(!F.crossing(s, g.exit) && g.exit >= 83 && g.exit <= 1130);
        for (const n of g.nodes) assert.ok(F.seam(s, mine, l + '-' + n));
      }
      count++;
    }
    assert.equal(types.size, 6);
  }
  assert.equal(count, 10400);
});
test('v1 and pre-frontier v2 use old layouts, mining keys and visits', () => {
  const s = structuredClone(v1);
  s.caves[3].visited = true;
  s.caves[3].broken['1-545'] = true;
  s.curCave = 3;
  assert.ok(F.valid(s) && F.seam(s, s.caves[3], '1-545'));
  assert.deepEqual(F.layout(s, 3, 1).nodes, [325, 545, 770]);
  assert.ok(!F.seam(s, s.caves[3], '1-980'));
});
test('only matching tools reinforce each obstacle, persistent by cave and floor', () => {
  const s = create(77);
  s.scene = 'cave';
  s.inv = {};
  for (const t of F.types.slice(1)) {
    s.curCave = s.caves.find((c) => F.kind(s.seed, c.id) === t.id).id;
    s.caveX = t.gate - 30;
    assert.equal(F.resolve(s, true), false);
    s.inv[t.tool] = 1;
    assert.ok(F.resolve(s, true));
    assert.ok(F.braced(structuredClone(s)));
    s.crosscut = false;
    s.caveLevel = 1;
    assert.ok(!F.braced(s));
    s.caveLevel = 0;
    s.inv = {};
  }
  const saved = structuredClone(s);
  saved.caves[1].braces = 8;
  assert.ok(!F.valid(saved));
  assert.ok(!F.valid({ ...s, landmarks: [8, 8] }));
});
