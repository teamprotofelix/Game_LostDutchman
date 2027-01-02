const test = require('node:test'),
  assert = require('node:assert/strict');
const L = require('../js/life'),
  W = require('../js/trail'),
  C = require('../js/cargo'),
  Sim = require('../js/simulation');
const saves = require('../js/storage').create(() => null, {
  ration: {},
  canteen: {},
  pan: {},
  matches: {},
});
const make = (args = {}) =>
  Object.assign(Sim.create(88, W.places[0], W.river), { scene: 'town' }, args);
const at = [
  { scene: 'world', x: 1120, y: 1450 },
  { scene: 'world', x: 2000, y: 1150 },
  { scene: 'world', x: 380, y: W.river(380) },
  { scene: 'cave', curCave: 5 },
  { scene: 'town' },
  { scene: 'world', x: 1400, y: 160 },
];
test('all 24 signals and 48 results survive save, with a quiet segment and a two-day cooldown', () => {
  for (const [id, e] of L.events.entries())
    for (const opt of [0, 1]) {
      const s = make({
        ...at[id >> 2],
        burros: 1,
        minute: 1100,
        energy: 60,
        health: 55,
        water: 65,
        hunger: 60,
      });
      assert.equal(L.zone(s), id >> 2);
      assert.equal(
        L.travel(s, 249, false, () => 0),
        undefined,
      );
      const roll = () => ((id % 4) + 0.5) / 4;
      assert.equal(L.travel(s, 1, false, roll), e[1]);
      const copy = saves.decode(saves.encode(s));
      const result = L.choose(copy, id, opt);
      assert.equal(result.story, e[3 + opt][3]);
      assert.equal(result.minutes, e[3 + opt][1]);
      for (const [k, n] of Object.entries(e[3 + opt][2])) {
        if (k === 'trust') assert.equal(copy.life.rep[e[2]], n);
        else if (k === 'fish') assert.equal(copy.fishStock[1], Math.min(5, 5 + n));
        else if (['price', 'pace'].includes(k)) assert.equal(copy.life[k].n, n);
        else if (k === 'guard') assert.equal(copy.life.guard, 1);
        else
          assert.equal(
            copy[k],
            Math.min(
              ['water', 'health', 'energy', 'hunger'].includes(k) ? 100 : Infinity,
              s[k] + n,
            ),
          );
      }
      assert.equal(L.choose(copy, id, opt), false);
      Sim.advance(copy, result.minutes);
      const restored = saves.decode(saves.encode(copy));
      assert.equal(L.memory(restored, e[2]), result.story);
      assert.equal(L.travel(restored, 250, false, roll), undefined);
      restored.day++;
      for (const i of [0, 1, 2, 3]) restored.life.history[(id & ~3) + i] = { day: 1, opt: 0 };
      assert.equal(L.travel(restored, 250, false, roll), undefined);
      restored.day++;
      assert.equal(L.travel(restored, 250, false, roll), e[1]);
    }
});
test('hours, recruitment, safe return and condition checks', () => {
  const s = make({ minute: 450 });
  for (const [id, start, end] of [
    ['store', 8, 18],
    ['saloon', 16, 24],
    ['assay', 9, 17],
  ]) {
    s.minute = start * 60 - 1;
    assert.equal(L.hours(s, id).wait, 1);
    s.minute++;
    assert.equal(L.hours(s, id), null);
    s.minute = (end * 60) % 1440;
    assert.ok(L.hours(s, id));
  }
  assert.equal(L.hours(s, 'doctor'), null);
  for (const [z, skip] of [
    [0, 2],
    [1, 7],
    [4, 18],
  ]) {
    const v = make({ ...at[z], minute: 600 });
    assert.equal(
      L.travel(v, 250, true, () => 0.99),
      undefined,
    );
    L.state(v).history = Object.fromEntries(
      [0, 1, 2, 3]
        .map((i) => 4 * z + i)
        .filter((i) => i !== skip)
        .map((i) => [i, { day: 1, opt: 1 }]),
    );
    assert.equal(
      L.travel(v, 250, false, () => 0),
      undefined,
    );
  }
  const v = make({ cash: 0, debt: 80, hunger: 1, water: 1 });
  for (let i = 0; i < 4; i++) assert.equal(L.job(v, 'work'), 60);
  assert.equal(v.cash, 54);
  assert.ok(v.hunger > 40);
});
test('well choices and solo or shared mining stay exclusive, persistent and local', () => {
  for (const site of [10, 6, null]) {
    const s = make({ scene: 'outpost', site: 13, x: 2640, y: 1370, landmarks: [13] });
    assert.equal(L.job(s, 'inspect'), 25);
    const next = saves.decode(saves.encode(s));
    next.site = site;
    assert.ok(L.job(next, site ? 'allocate' : 'decline'));
    assert.equal(L.job(next, 'decline'), false);
    if (site) {
      L.job(next, 'coach');
      assert.equal(next.cash, site === 6 ? 274 : 265);
    } else assert.equal(next.life.well, 4);
  }
  for (const mode of ['share', 'solo']) {
    const s = make(at[3]);
    assert.ok(!L.job(s, 'share'));
    assert.ok(L.job(s, 'rescue'));
    const next = saves.decode(saves.encode(s));
    assert.ok(L.job(next, 'witness'));
    assert.ok(L.job(next, mode));
    assert.ok(!L.job(next, mode));
    assert.equal(L.shared(next), mode === 'share');
    next.curCave++;
    assert.equal(L.shared(next), false);
  }
});
test('regional stock, price floor and ceiling, event persistence and no instant resale profit', () => {
  const s = make({ scene: 'outpost' });
  for (const site of [6, 10, 14])
    for (const n of [-15, 0, 15]) {
      s.site = site;
      L.state(s).price = { day: 1, n };
      for (const sold of [0, 10, 12]) {
        s.supply = { day: 1, sold };
        const { price } = W.market(s);
        assert.ok(
          price >= 0.6 * 7 && price <= 1.6 * 7 && price > C.price({ kind: 'ration', value: 7 }),
        );
      }
    }
  s.scene = 'town';
  s.supply = { day: 1, sold: 0 };
  assert.equal(W.market(saves.decode(saves.encode(s))).price, 8);
  s.day++;
  assert.equal(W.market(s).price, 7);
});
test('malformed encounters and memory are rejected, old saves do not need life fields', () => {
  const s = make();
  assert.ok(L.valid(s));
  L.state(s);
  for (const patch of [
    { pending: { id: 24, day: 1 } },
    { distance: 250 },
    { rep: [0] },
    { history: { 3: { day: 5, opt: 7 } } },
    { memory: Array(8).fill(99) },
    { well: 9 },
    { mine: 1 },
    { price: { day: 2, n: 12 } },
  ])
    assert.throws(() => saves.encode({ ...s, life: { ...s.life, ...patch } }));
});
test('regional stores share finite daily stock, reject stale orders and never pay more on resale', () => {
  const items = {
    ration: { price: 7, weight: 1 },
    canteen: { price: 14, weight: 2 },
    matches: { price: 5, weight: 1 },
    pan: { price: 28, weight: 2 },
  };
  for (const kind of ['matches', 'ration', 'canteen']) {
    const s = make({ scene: 'outpost', site: 10, x: 2020, y: 1100, landmarks: [10] });
    C.migrate(s, items);
    const q = () => W.quote(s, kind, items[kind].price);
    const order = () =>
      C.execute(
        s,
        items,
        { id: s.cargo.revision + 1, op: 'buy', to: 'pack', kind, qty: 1, total: q().price },
        () => true,
      );
    const old = q();
    order();
    assert.equal(q().remaining, old.remaining - 1);
    assert.equal(s.cash, 280 - old.price);
    const item = s.cargo.bags[0].items.find((v) => v.kind === kind);
    assert.ok(C.price(item) < old.price);
    Object.assign(s, { scene: 'interior', facility: 'store', townX: 408 });
    C.execute(
      s,
      items,
      {
        id: s.cargo.revision + 1,
        op: 'sell',
        from: 'pack',
        item: item.id,
        qty: 1,
        total: C.price(item),
        confirmed: true,
      },
      () => true,
    );
    assert.ok(s.cash < 280);
    s.minute = 1080;
    assert.throws(order);
    Sim.dawn(s);
    s.minute = 540;
    assert.equal(q().remaining, old.remaining);
  }
});
