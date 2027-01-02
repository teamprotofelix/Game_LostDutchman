const GoldfieldSimulation = (() => {
  const cap = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function random(S) {
    S.rng = (Math.imul(S.rng ?? S.seed, 1664525) + 1013904223) >>> 0;
    return S.rng / 4294967296;
  }
  function seeded(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      return (seed >>> 0) / 4294967296;
    };
  }
  function create(seed, TOWN, riverY) {
    let r = seeded(seed),
      caves = [];
    for (let i = 0; i < 104; i++) {
      let x = 1300,
        y = 500;
      for (let attempts = 0; attempts < 160; attempts++) {
        x = 950 + r() * 1780;
        y = 125 + r() * 1660;
        if (
          Math.abs(y - riverY(x)) > 135 &&
          Math.hypot(x - TOWN.x, y - TOWN.y) > 230 &&
          caves.every((c) => Math.hypot(x - c.x, y - c.y) > 90)
        )
          break;
      }
      caves.push({
        x: cap(x, 920, 2750),
        y: cap(y, 100, 1840),
        rich: 0.24 + r() * 0.72,
        visited: false,
        ore: 0,
        broken: {},
        id: i,
      });
    }
    let special = 6 + Math.floor(r() * 98);
    caves[special].rich = 1.35;
    return {
      seed,
      frontier: 1,
      rng: seed,
      x: TOWN.x,
      y: TOWN.y,
      townX: 624,
      day: 1,
      minute: 9 * 60,
      health: 100,
      hunger: 92,
      water: 95,
      energy: 96,
      cash: 280,
      bank: 0,
      ore: [],
      burros: 0,
      bounty: 0,
      debt: 0,
      inv: { ration: 3, canteen: 2, pan: 1, matches: 3 },
      fullCanteen: 2,
      ammo: 0,
      clues: [],
      flags: {},
      logs: [],
      caves,
      special,
      curCave: null,
      caveLevel: 0,
      caveX: 170,
      riverArea: 0,
      miniGoal: null,
      poker: { wins: 0, losses: 0, danCash: 170 },
      combat: null,
      gameOver: false,
      victory: false,
      found: false,
      walkDist: 0,
      fishStock: {},
      shotsFired: 0,
    };
  }
  function temperature(S) {
    let a = 13 * Math.sin(((S.minute - 480) / 1440) * Math.PI * 2),
      dayheat = S.flags.heatWave ? 12 : 0;
    return Math.round(82 + a + dayheat);
  }
  function dawn(S) {
    S.day++;
    for (const key of Object.keys(S.fishStock || {})) S.fishStock[key] = Math.min(5, S.fishStock[key] + 2);
    S.flags.heatWave = random(S) < 0.18;
    S.energy = cap(S.energy + 10, 0, 100);
    if (S.debt > 0 && S.day % 4 === 0) S.debt = Math.ceil(S.debt * 1.03);
  }
  function advance(S, minutes) {
    S.minute += minutes;
    while (S.minute >= 1440) {
      S.minute -= 1440;
      dawn(S);
    }
    let heat = temperature(S) > 92 ? 1.6 : 1;
    S.hunger = cap(
      S.hunger -
        minutes * 0.021 * (temperature(S) < 50 && !S.inv.coat ? 1.7 : 1),
      0,
      100,
    );
    S.water = cap(S.water - minutes * 0.036 * heat, 0, 100);
    S.energy = cap(S.energy - minutes * 0.023, 0, 100);
    if (S.flags.poison) {
      S.health = cap(S.health - minutes * 0.055, 0, 100);
    }
    if (S.hunger < 13 || S.water < 13) {
      S.health = cap(S.health - minutes * 0.12, 0, 100);
    }
    return S.health > 0;
  }
  function timer() {
    let last = null;
    return {
      reset() {
        last = null;
      },
      step(time, paused) {
        if (paused) {
          last = null;
          return 0;
        }
        const dt = last === null ? 0 : cap((time - last) / 1000, 0, 0.07);
        last = time;
        return dt;
      },
    };
  }
  return { create, random, dawn, advance, temperature, timer };
})();
if (typeof module !== "undefined") module.exports = GoldfieldSimulation;
