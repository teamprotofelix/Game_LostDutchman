const test = require("node:test"),
  assert = require("node:assert/strict");
const sim = require("../js/simulation"),
  store = require("../js/storage");
const v1 = require("./v1.json");
function fixture() {
  const db = new Map([[store.legacy, JSON.stringify(v1)]]);
  const storage = {
    getItem: (k) => db.get(k) ?? null,
    setItem: (k, v) => db.set(k, v),
  };
  const saves = store.create(() => storage, v1.inv);
  return { db, saves, storage };
}
test("legacy progress and replay", () => {
  const { db, saves } = fixture();
  const s = saves.load().state;
  Object.assign(s, {
    cash: 129,
    bank: 100,
    debt: 7,
    clues: [3, 5],
    ammo: 9,
    ore: [{ grade: "사금", value: 77 }],
  });
  s.caves[52].broken["1-325"] = true;
  const raw = JSON.stringify(s);
  db.set(store.legacy, raw);
  assert.equal(saves.write(saves.load().state), true);
  assert.deepEqual(saves.load().state, s);
  assert.equal(db.get(store.legacy), raw);
  assert.equal(sim.random(saves.load().state), sim.random(s));
});
test("invalid primary blocks writes until recovery", () => {
  const { db, saves } = fixture();
  saves.write(v1);
  saves.write({ ...v1, cash: 44 });
  db.set(store.current, "{");
  assert.throws(() => saves.load());
  assert.equal(saves.write(v1), false);
  assert.equal(db.get(store.current), "{");
  assert.ok(saves.write(saves.read(store.backup), true));
  assert.deepEqual(saves.load().state, v1);
});
test("quota failure stops autosave", () => {
  const { storage, saves } = fixture();
  saves.write(v1);
  const set = storage.setItem;
  storage.setItem = () => {
    throw Error("QuotaExceededError");
  };
  assert.equal(saves.write({ ...v1, cash: 44 }), false);
  storage.setItem = set;
  assert.equal(saves.write({ ...v1, cash: 11 }), false);
  assert.deepEqual(saves.load().state, v1);
});
test("reject invalid imports", () => {
  const { saves } = fixture();
  for (const bad of [
    { logs: [{ day: 1, time: "<img>", txt: "" }] },
    { cash: -1 },
    { inv: { unknown: 3 } },
    { special: 104 },
    { scene: "combat" },
    { scene: "cave" },
    { caves: [] },
    { version: 9 },
    { clues: [1, 1] },
  ]) {
    assert.throws(() => saves.decode(JSON.stringify({ ...v1, ...bad }), true));
  }
});
test("pause discards elapsed time", () => {
  const timer = sim.timer();
  assert.deepEqual(
    [
      timer.step(1),
      timer.step(51),
      timer.step(101, true),
      timer.step(10000),
      timer.step(10050),
    ],
    [0, 0.05, 0, 0, 0.05],
  );
});
test("midnight, interest and lethal hunger", () => {
  const s = structuredClone(v1);
  Object.assign(s, { day: 3, debt: 100, minute: 1439, hunger: 0, health: 1 });
  assert.equal(sim.advance(s, 10), false);
  assert.deepEqual([s.day, s.minute, s.debt, s.health], [4, 9, 103, 0]);
});
