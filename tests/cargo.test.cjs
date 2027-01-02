const test = require('node:test'),
  assert = require('node:assert/strict');
const C = require('../js/cargo');
const legacy = require('./v1.json');
const items = Object.fromEntries(
  Object.entries({
    ration: [7, 1],
    pan: [28, 2],
    canteen: [14, 2],
    matches: [5, 1],
    ammo: [16, 1],
    pick: [70, 3],
    revolver: [95, 3],
  }).map(([kind, [price, weight]]) => [kind, { price, weight, name: kind }]),
);
const ore = (n, value = 37) => Array.from({ length: n }, () => ({ grade: '사금', value }));
const make = (args = {}) => {
  const s = structuredClone({ ...legacy, burros: 1, ...args });
  C.migrate(s, items);
  return s;
};
const act = (s, cmd, save = () => true) =>
  C.execute(s, items, { id: s.cargo.revision + 1, ...cmd }, save);
const visit = (s, facility) =>
  Object.assign(s, {
    scene: 'interior',
    facility,
    townX: { store: 408, assay: 1010, stable: 592 }[facility],
  });
const item = (b, k) => b.items.find((i) => i.kind === k);
function reject(s, cmd, save) {
  const snapshot = structuredClone(s);
  assert.throws(() => act(s, cmd, save));
  assert.deepEqual(s, snapshot);
}
test('migration preserves partially used supplies, grades, locked records and excess', () => {
  const s = structuredClone({
    ...legacy,
    inv: { ...legacy.inv, ammo: 50 },
    ammo: 5,
    burros: 1,
    fullCanteen: 1,
    ore: [...ore(18), ...ore(3, 81)],
    debt: 28,
    bank: 123,
    clues: [0, 1],
  });
  s.caves[2].broken['1-325'] = true;
  const overflow = C.migrate(s, items),
    all = s.cargo.bags.flatMap((b) => b.items);
  assert.equal(overflow.length, 2);
  assert.deepEqual(
    all.filter((i) => i.kind === 'ammo').map((i) => i.qty),
    [5],
  );
  assert.deepEqual(
    all.filter((i) => i.kind === 'canteen').map((i) => [i.qty, i.full]),
    [
      [1, true],
      [1, false],
    ],
  );
  assert.equal(
    all.filter((i) => i.kind === 'ore').reduce((v, i) => v + i.value * i.qty, 0),
    18 * 37 + 3 * 81,
  );
  assert.deepEqual([s.debt, s.bank, s.clues, s.caves[2].broken], [28, 123, [0, 1], { '1-325': true }]);
  for (const b of s.cargo.bags) assert.ok(!b.limit || C.weight(b) <= b.limit);
  const state = structuredClone(s);
  assert.deepEqual(C.migrate(s, items), []);
  assert.deepEqual(s, state);
});
test('zero, negative, fractional, excess, stale jobs, locks and write failure are atomic', () => {
  const s = make(),
    [a, b] = s.cargo.bags;
  const cmd = { op: 'move', from: a.id, to: b.id, item: item(a, 'ration').id, qty: 1 };
  for (const qty of [0, -1, 1.5, NaN, 4]) reject(s, { ...cmd, qty });
  reject(s, cmd, () => false);
  reject(s, cmd, () => {
    throw Error('QuotaExceededError');
  });
  act(s, cmd);
  reject(s, { ...cmd, id: 1 });
  act(s, { ...cmd, op: 'lock' });
  reject(s, cmd);
});
test('partial sale, wrong shop, distance, stale price, buyback once on sale day', () => {
  const s = make({ ore: ore(5) }),
    [a, b] = s.cargo.bags;
  act(s, { op: 'move', from: a.id, to: b.id, item: item(a, 'ore').id, qty: 3 });
  const sale = {
    op: 'sell',
    from: b.id,
    item: item(C.find(s, b.id), 'ore').id,
    qty: 3,
    total: 111,
    confirmed: true,
  };
  reject(s, sale);
  visit(s, 'store');
  reject(s, sale);
  visit(s, 'assay');
  s.townX = 500;
  reject(s, sale);
  visit(s, 'assay');
  reject(s, { ...sale, total: 112 });
  reject(s, { ...sale, confirmed: false });
  act(s, sale);
  assert.deepEqual([s.ore.length, s.cash], [2, 391]);
  const cmd = { op: 'redeem', to: 'pack', item: s.cargo.receipts[0].item.id, total: 111 };
  s.day++;
  reject(s, cmd);
  s.day--;
  visit(s, 'store');
  reject(s, cmd);
  visit(s, 'assay');
  act(s, cmd);
  reject(s, cmd);
  assert.deepEqual([s.ore.length, s.cash], [5, 280]);
});
test('bulk ore excludes locks and full bag stops the entire transfer', () => {
  const s = make({ ore: [...ore(4), ...ore(1, 71)] }),
    [a, b] = s.cargo.bags;
  act(s, { op: 'lock', item: a.items.at(-1).id, qty: 1, from: a.id });
  act(s, { op: 'load', from: a.id, to: b.id });
  assert.equal(C.find(s, 'pack').items.at(-1).value, 71);
  assert.equal(item(C.find(s, b.id), 'ore').qty, 4);
  const heavy = make({ ore: ore(11) });
  reject(heavy, { op: 'load', from: 'pack', to: heavy.cargo.bags[1].id });
});
test('cave and remote bags are read only, excess harvest goes to a local field cache', () => {
  const s = make({ ore: ore(6) }),
    [a, b] = s.cargo.bags;
  const cmd = { op: 'move', from: 'pack', to: b.id, item: item(a, 'ration').id, qty: 1 };
  s.scene = 'world';
  act(s, { op: 'park', from: b.id });
  s.x += 180;
  reject(s, cmd);
  s.x -= 180;
  act(s, { op: 'park', from: b.id });
  s.curCave = 2;
  s.scene = 'cave';
  reject(s, cmd);
  act(s, { op: 'gather', kind: 'ore', value: 18, grade: '광석' });
  const box = s.cargo.bags.find((b) => b.type === 'field');
  assert.equal(C.weight(C.find(s, 'pack')), 144);
  assert.equal(box.items[0].value, 18);
  const recover = { op: 'move', from: box.id, to: 'pack', item: box.items[0].id, qty: 1 };
  reject(s, recover);
  s.scene = 'world';
  act(s, { ...cmd, qty: 2 });
  reject(s, recover);
  s.scene = 'cave';
  s.caveLevel = 1;
  reject(s, recover);
  s.caveLevel = 0;
  act(s, recover);
  assert.ok(!C.find(s, box.id));
});
test('cannot sell a loaded burro unless all contents fit in chosen destination', () => {
  const s = make({ ore: ore(8) });
  visit(s, 'stable');
  const [a, b] = s.cargo.bags,
    cmd = { op: 'release', from: b.id, total: 75 };
  reject(s, { ...cmd, to: a.id });
  act(s, { ...cmd, to: 'town' });
  assert.deepEqual([s.cash, s.burros, item(C.find(s, 'town'), 'ore').qty], [355, 0, 2]);
  act(s, { op: 'hire', total: 150 });
  act(s, { op: 'hire', total: 150 });
  s.cash = 500;
  act(s, { op: 'hire', total: 150 });
  reject(s, { op: 'hire', total: 150 });
  assert.equal(new Set(s.cargo.bags.filter((b) => b.type === 'mule').map((b) => b.id)).size, 3);
});
test('drink from a saddlebag, refill, fire remaining ammunition', () => {
  const s = make({ ammo: 3, inv: { ...legacy.inv, revolver: 1 } });
  const [a, b] = s.cargo.bags;
  act(s, { op: 'move', from: a.id, to: b.id, item: item(a, 'canteen').id, qty: 1 });
  act(s, { op: 'use', from: b.id, item: item(C.find(s, b.id), 'canteen').id, qty: 1 });
  assert.deepEqual([s.fullCanteen, s.inv.canteen], [1, 2]);
  s.scene = 'river';
  act(s, { op: 'fill' });
  assert.equal(s.fullCanteen, 2);
  s.scene = 'combat';
  act(s, { op: 'fire', from: 'pack', item: item(a, 'ammo').id, qty: 1 });
  assert.equal(s.ammo, 2);
});
test('1000 deterministic moves, vendor sales and repurchases conserve count and value', () => {
  const s = make({ ore: ore(5) });
  let seed = 37,
    sales = 0,
    moves = 0,
    returns = 0;
  const rand = (n) => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  };
  const pick = (arr) => arr[rand(arr.length)];
  const totals = () => {
    const all = s.cargo.bags.flatMap((b) => b.items),
      withSold = all.concat(s.cargo.receipts.map((r) => r.item));
    const result = { value: s.cash + all.reduce((v, i) => v + C.price(i) * i.qty, 0) };
    for (const i of withSold) result[i.kind] = (result[i.kind] || 0) + i.qty;
    return result;
  };
  const original = totals();
  for (let k = 0; k < 1000; k++) {
    const g = s.cargo,
      src = pick(g.bags.filter((b) => b.items.length));
    const r = pick(g.receipts);
    if (r && (!src || rand(3) === 0)) {
      visit(s, r.shop);
      act(s, { op: 'redeem', to: 'town', item: r.item.id, total: r.paid });
      returns++;
    } else {
      const i = pick(src.items),
        qty = rand(i.qty) + 1;
      const dest = pick(
        g.bags.filter((b) => b !== src && (!b.limit || C.weight(b) + i.unit * qty <= b.limit)),
      );
      const cmd = { from: src.id, item: i.id, qty };
      if (!dest || rand(4) === 0) {
        visit(s, i.kind === 'ore' ? 'assay' : 'store');
        act(s, { ...cmd, op: 'sell', confirmed: true, total: C.price(i) * qty });
        sales++;
      } else {
        act(s, { ...cmd, op: 'move', to: dest.id });
        moves++;
      }
    }
    assert.deepEqual(totals(), original);
  }
  assert.ok(Math.min(sales, moves, returns) > 0);
  console.log({ sales, moves, returns });
});
test('wrong price, store affordability, same item lock and unavailable vendor', () => {
  const s = make();
  const order = { op: 'buy', kind: 'ammo', qty: 1, total: 16, to: 'pack' };
  reject(s, order);
  visit(s, 'store');
  reject(s, { ...order, total: 1 });
  s.cash = 15;
  reject(s, order);
  s.cash = 40;
  act(s, order);
  assert.equal(s.ammo, 6);
  assert.equal(s.cash, 24);
  const bullet = () => item(C.find(s, 'pack'), 'ammo');
  act(s, { op: 'lock', from: 'pack', item: bullet().id, qty: 1 });
  reject(s, { op: 'sell', item: bullet().id, qty: 1, confirmed: true, total: 1, from: 'pack' });
});
test('v2 pre-cargo migration and corruption checks on persisted records', () => {
  const storage = require('../js/storage');
  const raw = JSON.stringify({ version: 2, state: legacy });
  const db = new Map([[storage.current, raw]]);
  const save = storage.create(
    () => ({ getItem: (k) => db.get(k) ?? null, setItem: (k, v) => db.set(k, v) }),
    items,
  );
  const s = save.load().state;
  C.migrate(s, items);
  assert.ok(save.write(s));
  assert.equal(db.get(storage.backup), raw);
  assert.deepEqual(save.load().state, s);
  for (const patch of [{ qty: -1 }, { unit: 0 }, { value: 100000 }, { kind: 'unknown' }, { qty: 400 }]) {
    const next = structuredClone(s);
    Object.assign(next.cargo.bags[0].items[0], patch);
    assert.throws(() => save.decode(JSON.stringify({ version: 2, state: next })));
  }
});
test('shortage stock and cash commit together, then reset at restock', () => {
  const s = make({ day: 2, post: { due: 2050, choiceDay: 1, helped: false, paid: 35 } });
  visit(s, 'store');
  const order = { op: 'buy', kind: 'ration', qty: 1, total: 10, to: 'pack' };
  reject(s, { ...order, total: 7 });
  reject(s, order, () => false);
  for (let i = 0; i < 3; i++) act(s, order);
  reject(s, order);
  assert.equal(s.supply.sold, 3);
  assert.equal(s.cash, 250);
  s.day++;
  reject(s, order);
  act(s, { ...order, total: 5 });
  assert.deepEqual(s.supply, { day: 3, sold: 1 });
  assert.equal(s.cash, 245);
});
