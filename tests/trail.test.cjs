const { test } = require('node:test');
const assert = require('node:assert/strict');
const W = require('../js/trail');
const Sim = require('../js/simulation');
const [town, cart, ford, bridge, mill] = W.places;
function checkPath(s, p) {
  const r = W.plan(s, p);
  assert.ok(r);
  let prev = s;
  for (const cell of r.path) {
    assert.ok(W.edge(prev.x, prev.y, cell.x, cell.y, s.day));
    prev = cell;
  }
  assert.deepEqual([prev.x, prev.y], [p.x, p.y]);
  return r;
}
test('ford closes at high water, bridge and all stops remain reachable', () => {
  for (const day of [1, 2, 3, 4, 6]) {
    for (const start of W.places) for (const dest of W.places) checkPath({ ...start, day }, dest);
    const path = checkPath({ ...ford, day }, { x: 380, y: 660 });
    assert.equal(path.wet, !W.high(day));
    assert.equal(
      path.path.some((q) => W.terrain(q.x, q.y, day) === 'bridge'),
      W.high(day),
    );
    assert.ok(path.minutes > 0 && path.water >= 1);
  }
});
test('cliffs and deep water stop keyboard and route edges', () => {
  assert.equal(W.edge(200, 920, 200, 1350, 1), false);
  assert.equal(W.edge(500, 900, 500, 480, 1), false);
  assert.equal(W.edge(740, 780, 740, 570, 3), true);
  assert.equal(W.edge(380, 900, 380, 600, 3), false);
  assert.equal(W.edge(380, 900, 380, 600, 2), true);
  checkPath({ ...town, day: 1 }, { x: 200, y: 900 });
  assert.ok(W.weight(380, 980, 1) < W.weight(440, 980, 1));
});
test('all 104 existing entrances reachable during flood', () => {
  const s = Sim.create(5, town, W.river);
  s.day = 3;
  for (const cave of s.caves) checkPath(s, cave);
});
test('mail choice changes due time, supply, prices, and headline exactly once', () => {
  for (const help of [true, false]) {
    const s = Sim.create(8, town, W.river);
    s.scene = 'world';
    assert.ok(W.accept(s));
    assert.ok(!W.accept(s));
    assert.ok(!W.decide(s, help));
    Object.assign(s, cart);
    assert.ok(W.decide(s, help));
    assert.ok(!W.decide(s, !help));
    Sim.advance(s, help ? 130 : 65);
    Object.assign(s, mill);
    assert.equal(W.deliver(s), help ? 10 : 35);
    assert.equal(W.deliver(s), 0);
    s.fishStock[1] = 0;
    Sim.advance(s, 900);
    assert.equal(s.fishStock[1], 2);
    const next = JSON.parse(JSON.stringify(s));
    assert.equal(W.windowFor(next), help ? 120 : 75);
    assert.ok(W.relay(next));
    assert.ok(!W.relay(next));
    assert.ok(W.validate(next));
    assert.equal(W.deliver(next), 35);
    assert.equal(W.deliver(next), 0);
    const { price, remaining, headline } = W.market(next);
    assert.equal(price, help ? 5 : 10);
    assert.equal(remaining, help ? 24 : 3);
    assert.match(headline, help ? /풍년/ : /품귀/);
    next.day++;
    assert.equal(W.market(next).price, help ? 7 : 5);
    next.post.relay.paid = 999;
    assert.ok(!W.validate(next));
  }
});
