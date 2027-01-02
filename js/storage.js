// Keep v1 read-only. Only rotate a verified primary, never a broken snapshot.
const GoldfieldStorage = (() => {
  const legacy = "goldfield_remastered_v1";
  const current = "goldfield_remastered_v2";
  const backup = current + "_previous";
  const record = (v) =>
    v !== null && typeof v === "object" && !Array.isArray(v);
  const count = (n) => Number.isSafeInteger(n) && n >= 0;
  const range = (v, max) => Number.isFinite(v) && v >= 0 && v <= max;
  const caveId = (i) => count(i) && i < 104;
  const bool = (b) => typeof b === "boolean";
  const scenes = [
    "town",
    "world",
    "outpost",
    "interior",
    "river",
    "cave",
    "camp",
    "treasure",
    "combat",
    "ending",
  ];

  function validate(s, items) {
    const frontier = typeof module !== "undefined" ? require("./frontier") : Frontier;
    const c = s?.combat;
    if (
      !record(s) ||
      !(typeof module !== "undefined" ? require("./trail") : Willow).validate(s) ||
      !scenes.includes(s.scene) ||
      ![
        "seed",
        "cash",
        "bank",
        "debt",
        "day",
        "ammo",
        "fullCanteen",
        "burros",
        "bounty",
        "shotsFired",
      ].every((k) => count(s[k])) ||
      !s.day ||
      s.burros > 3 ||
      !["health", "hunger", "water", "energy"].every((k) => range(s[k], 100)) ||
      !range(s.minute, 1440) ||
      s.minute >= 1440 ||
      !Number.isFinite(s.walkDist) ||
      !range(s.x, 2840) ||
      !range(s.y, 1930) ||
      !range(s.townX, 1280) ||
      !range(s.caveX, 1280) ||
      !record(s.inv) ||
      !Object.entries(s.inv).every(
        ([k, n]) => Object.hasOwn(items, k) && count(n),
      ) ||
      s.fullCanteen > (s.inv.canteen || 0) ||
      !Array.isArray(s.ore) ||
      !s.ore.every((o) => count(o?.value) && typeof o.grade === "string") ||
      !Array.isArray(s.clues) ||
      !s.clues.every((i) => count(i) && i < 6) ||
      new Set(s.clues).size !== s.clues.length ||
      !Array.isArray(s.logs) ||
      !s.logs.every(
        (l) =>
          count(l?.day) &&
          /^\d\d:\d\d$/.test(l.time) &&
          typeof l.txt === "string",
      ) ||
      !record(s.fishStock) ||
      !Object.values(s.fishStock).every(count) ||
      !record(s.flags) ||
      !Object.entries(s.flags).every(([k, v]) =>
        k === "assays" ? count(v) : bool(v),
      ) ||
      !["wins", "losses", "danCash"].every((k) => count(s.poker?.[k])) ||
      ![s.gameOver, s.victory, s.found].every(bool) ||
      (s.gameOver && s.victory) ||
      ((s.victory || s.flags.claimed) && !s.found) ||
      (!s.gameOver && !s.victory && s.scene === "ending") ||
      !caveId(s.special) ||
      !count(s.caveLevel) ||
      s.caveLevel > 2 ||
      (s.curCave !== null && !caveId(s.curCave)) ||
      (["cave", "treasure"].includes(s.scene) && s.curCave === null) ||
      !Array.isArray(s.caves) ||
      s.caves.length !== 104 ||
      !s.caves.every(
        (v, i) =>
          v?.id === i &&
          range(v.x, 2840) &&
          range(v.y, 1930) &&
          range(v.rich, 2) &&
          bool(v.visited) &&
          count(v.ore) &&
          record(v.broken) &&
          Object.entries(v.broken).every(
            ([k, b]) => frontier.seam(s,v,k) && bool(b),
          ),
      ) ||
      !frontier.valid(s) ||
      !(typeof module !== "undefined" ? require("./life") : Life).valid(s) ||
      (s.scene === "combat" &&
        (!["bandit", "scorpion", "snake"].includes(c?.kind) ||
          !count(c.hp) ||
          !range(c.clock, 4) ||
          !Number.isFinite(c.foeX))) ||
      (s.rng !== undefined && (!count(s.rng) || s.rng > 0xffffffff))
    ) {
      throw Error("저장 데이터 형식 오류");
    }
    if (s.cargo !== undefined) {
      const cargo = typeof module !== "undefined" ? require("./cargo") : GoldfieldCargo;
      cargo.validate(s,items);
    }
    return s;
  }

  function create(storage, items) {
    let blocked = false;
    function decode(raw, allowLegacy = false) {
      const data = JSON.parse(raw);
      if (allowLegacy && data && !("version" in data))
        return validate(data, items);
      if (data?.version !== 2) throw Error("지원하지 않는 저장 버전");
      return validate(data.state, items);
    }
    function encode(state) {
      return JSON.stringify({ version: 2, state: validate(state, items) });
    }
    function read(key) {
      const raw = storage().getItem(key);
      return raw === null ? null : decode(raw, key === legacy);
    }
    function load() {
      try {
        const state = read(current);
        if (state) return { state };
        if (read(backup)) throw Error("기본 저장본 누락");
        return { state: read(legacy), migrate: true };
      } catch (error) {
        blocked = true;
        throw error;
      }
    }
    function write(state, recover = false) {
      if (blocked && !recover) return false;
      try {
        const raw = encode(state);
        const db = storage();
        const old = db.getItem(current);
        let valid = false;
        if (old !== null) {
          try {
            decode(old);
            valid = true;
          } catch (error) {
            if (!recover) throw error;
          }
        }
        if (valid && old !== raw) db.setItem(backup, old);
        if (old !== raw) db.setItem(current, raw);
        blocked = false;
        return true;
      } catch {
        blocked = true;
        return false;
      }
    }
    return { load, read, encode, decode, write, blocked: () => blocked };
  }
  return { create, legacy, backup, current };
})();
if (typeof module !== "undefined") module.exports = GoldfieldStorage;
