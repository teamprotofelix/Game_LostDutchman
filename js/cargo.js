// One weight tick is 1/6 of a pack unit. A six-round purchase weighs one
// unit even when its rounds are split across several bags.
const GoldfieldCargo = (() => {
  const names = ['별이', '모래', '노을'];
  const town = (s) => ['town', 'interior'].includes(s.scene);
  const cave = (s) => ['cave', 'treasure'].includes(s.scene);
  const where = (s) => (town(s) ? 'town' : cave(s) ? 'mine:' + s.curCave + ':' + s.caveLevel : 'world');
  const location = (s) => ({ area: where(s), x: s.x, y: s.y });
  const count = (n) => Number.isSafeInteger(n) && n >= 0;
  function check(ok, msg = '짐 기록을 확인하세요.') {
    if (!ok) throw Error(msg);
  }
  const weight = (b) => b.items.reduce((n, i) => n + i.unit * i.qty, 0);
  const format = (ticks) => Number((ticks / 6).toFixed(2)).toLocaleString('en-US');
  const find = (s, id) => s.cargo.bags.find((b) => b.id === id);
  function distance(s, b) {
    if (!b.place) return 0;
    if (b.place.area !== where(s)) return Infinity;
    return town(s) || cave(s) ? 0 : Math.round(Math.hypot(s.x - b.place.x, s.y - b.place.y));
  }
  function access(s, b) {
    if (!b) return false;
    if (b.type === 'town') return town(s);
    if (b.type === 'mule' && cave(s)) return false;
    return distance(s, b) <= 72;
  }
  const nearby = (s) => s.cargo.bags.filter((b) => ['pack', 'mule'].includes(b.type) && access(s, b));
  const price = (i) =>
    i.kind === 'ore' ? i.value : i.kind === 'ammo' ? 1 : Math.max(1, Math.floor(i.value * 0.5));
  const capacity = { pack: 144, mule: 108, town: null, field: null };
  function container(g, type, name, place = null) {
    const id = ['pack', 'town'].includes(type) ? type : type + ++g.serial;
    const b = {
      id,
      type,
      owner: type === 'mule' ? id : 'player',
      name,
      limit: capacity[type],
      place,
      items: [],
    };
    g.bags.push(b);
    return b;
  }
  function hire(g) {
    const name = names.find((n) => !g.bags.some((b) => b.name === n));
    check(name, '나귀는 세 마리까지 동행합니다.');
    return container(g, 'mule', name);
  }
  function item(items, kind, qty, opts = {}) {
    const ore = kind === 'ore',
      info = items[kind];
    check(ore || Object.hasOwn(items, kind));
    return {
      kind,
      qty,
      unit: ore ? 12 : kind === 'ammo' ? 1 : info.weight * 6,
      value: ore ? opts.value : kind === 'ammo' ? 1 : info.price,
      grade: ore ? opts.grade : '',
      full: kind === 'canteen' && !!opts.full,
      locked: false,
      favorite: false,
    };
  }
  function put(g, b, i, n = i.qty) {
    check(count(n) && n > 0, '수량을 확인하세요.');
    check(
      b.limit === null || weight(b) + i.unit * n <= b.limit,
      '공간이 부족합니다. 짐을 먼저 옮기세요.',
    );
    const match = b.items.find((j) =>
      ['kind', 'unit', 'value', 'grade', 'full', 'locked', 'favorite'].every((k) => j[k] === i[k]),
    );
    if (match) match.qty += n;
    else b.items.push({ ...i, id: 'i' + ++g.serial, qty: n });
  }
  function remove(b, i, n) {
    check(count(n) && n > 0 && n <= i.qty, '수량을 확인하세요.');
    i.qty -= n;
    if (!i.qty) b.items.splice(b.items.indexOf(i), 1);
  }
  function sync(s) {
    const inv = {},
      ore = [];
    let ammo = 0,
      full = 0;
    for (const b of nearby(s))
      for (const i of b.items) {
        if (i.kind === 'ore') {
          for (let k = 0; k < i.qty; k++) ore.push({ value: i.value, grade: i.grade });
        } else if (i.kind === 'ammo') ammo += i.qty;
        else {
          inv[i.kind] = (inv[i.kind] || 0) + i.qty;
          if (i.full) full += i.qty;
        }
      }
    Object.assign(s, {
      inv,
      ore,
      ammo,
      fullCanteen: full,
      burros: s.cargo.bags.filter((b) => b.type === 'mule').length,
    });
  }
  function migrate(s, items) {
    if (s.cargo) {
      validate(s, items);
      sync(s);
      return [];
    }
    const g = (s.cargo = { version: 1, serial: 0, revision: 0, bags: [], receipts: [] });
    container(g, 'pack', '내 배낭');
    for (let n = 0; n < s.burros; n++) hire(g);
    const depot = container(g, 'town', '마을 보관함');
    function distribute(i) {
      let left = i.qty;
      for (const b of g.bags) {
        const n = b.limit === null ? left : Math.min(left, Math.floor((b.limit - weight(b)) / i.unit));
        if (n > 0) put(g, b, i, n);
        left -= n;
        if (!left) break;
      }
    }
    for (const k of [
      'canteen',
      'ration',
      'lantern',
      'matches',
      'pick',
      'pan',
      'rope',
      'coat',
      'antivenom',
      'fishing',
      'shovel',
      'revolver',
      'ammo',
    ]) {
      if (k === 'canteen') {
        distribute(item(items, k, s.fullCanteen, { full: true }));
        distribute(item(items, k, (s.inv[k] || 0) - s.fullCanteen));
      } else {
        const qty = k === 'ammo' ? s.ammo : s.inv[k];
        if (qty) distribute(item(items, k, qty));
      }
    }
    for (const ore of s.ore) distribute(item(items, 'ore', 1, ore));
    sync(s);
    validate(s, items);
    return depot.items;
  }
  function validate(s, items) {
    const g = s.cargo;
    check(
      g?.version === 1 &&
        count(g.serial) &&
        count(g.revision) &&
        Array.isArray(g.bags) &&
        Array.isArray(g.receipts),
    );
    const ids = new Set();
    function unique(id) {
      check(typeof id === 'string' && !ids.has(id));
      ids.add(id);
    }
    function verify(i) {
      unique(i.id);
      check(Number(i.id.slice(1)) <= g.serial);
      check(
        /^i[1-9]\d*$/.test(i.id) &&
          count(i.qty) &&
          i.qty > 0 &&
          count(i.value) &&
          typeof i.grade === 'string',
      );
      const expected = item(items, i.kind, i.qty, i);
      check(
        i.unit === expected.unit &&
          i.full === expected.full &&
          i.grade === expected.grade &&
          i.value === expected.value &&
          typeof i.locked === 'boolean' &&
          typeof i.favorite === 'boolean' &&
          Number.isSafeInteger(i.unit * i.qty) &&
          Number.isSafeInteger(i.value * i.qty),
      );
    }
    const mules = new Set();
    for (const b of g.bags) {
      unique(b.id);
      check(Object.hasOwn(capacity, b.type) && b.limit === capacity[b.type] && Array.isArray(b.items));
      check(b.owner === (b.type === 'mule' ? b.id : 'player') && typeof b.name === 'string');
      if (b.type !== 'mule')
        check(b.name === { pack: '내 배낭', town: '마을 보관함', field: '현장 회수함' }[b.type]);
      if (b.type === 'mule' || b.type === 'field')
        check(new RegExp('^' + b.type + '[1-9]\\d*$').test(b.id));
      else check(b.id === b.type && b.place === null);
      if (b.type === 'mule') {
        check(names.includes(b.name) && !mules.has(b.name));
        mules.add(b.name);
      }
      if (b.place !== null || b.type === 'field')
        check(
          /^(town|world|mine:\d+:[012])$/.test(b.place.area) &&
            Number.isFinite(b.place.x) &&
            Number.isFinite(b.place.y),
        );
      b.items.forEach(verify);
      check(b.limit === null || weight(b) <= b.limit);
    }
    check(find(s, 'pack') && find(s, 'town') && mules.size === s.burros);
    for (const r of g.receipts) {
      verify(r.item);
      check(
        count(r.day) &&
          r.day <= s.day &&
          r.shop === (r.item.kind === 'ore' ? 'assay' : 'store') &&
          r.paid === price(r.item) * r.item.qty,
      );
    }
  }
  function merchant(s, id) {
    const life = typeof module === 'undefined' ? Life : require('./life');
    check(!life.hours(s, id), '영업이 끝났습니다.');
    const x = { store: 408, assay: 1010, stable: 592 }[id];
    check(
      s.scene === 'interior' && s.facility === id && Math.abs(s.townX - x) < 133,
      '해당 상인 앞에서 거래하세요.',
    );
  }
  function selected(b, id) {
    const i = b.items.find((i) => i.id === id);
    check(i, '물품을 다시 선택하세요.');
    return i;
  }
  function trade(s, items, c) {
    const g = s.cargo;
    check(c.id === g.revision + 1 && count(c.id), '이미 처리했거나 오래된 명령입니다.');
    check(!s.gameOver && !s.victory, '종료된 모험입니다.');
    const { op, qty: n } = c;
    const from = find(s, c.from),
      to = find(s, c.to);
    function available(b) {
      check(access(s, b), '멀리 있거나 갱도 밖에 있어 조회만 가능합니다.');
    }
    function payment(total) {
      check(count(total) && total === c.total, '가격이 달라졌습니다. 다시 확인하세요.');
      check(s.cash >= total, '현금이 부족합니다.');
      s.cash -= total;
    }
    function transfer(i, q) {
      available(to);
      check(from !== to, '다른 가방을 고르세요.');
      put(g, to, i, q);
      remove(from, i, q);
    }
    g.receipts = g.receipts.filter((r) => r.day === s.day);
    let message = '짐을 정리했습니다.',
      minutes = 0;
    if (op === 'hire') {
      merchant(s, 'stable');
      payment(150);
      const b = hire(g);
      message = b.name + ' 동행 시작';
      minutes = 10;
    } else if (op === 'buy') {
      if (['river', 'outpost'].includes(s.scene)) check(['ration','matches','canteen'].includes(c.kind));
      else merchant(s, 'store');
      check(count(n) && n > 0 && Object.hasOwn(items, c.kind));
      available(to);
      check(to.type === 'pack' || to.type === 'mule');
      const w = typeof module !== 'undefined' ? require('./trail') : Willow;
      const offer = w.quote(s, c.kind, items[c.kind].price);
      check(offer.remaining === undefined || n <= offer.remaining, '오늘 재고가 부족합니다.');
      payment(offer.price * n);
      if (c.kind === 'ration') {
        s.supply = { day: s.day, sold: (s.supply?.day === s.day ? s.supply.sold : 0) + n };
      } else if (offer.remaining !== undefined) {
        if (s.goods?.day !== s.day) s.goods = {day:s.day,matches:0,canteen:0};
        s.goods[c.kind] += n;
      }
      put(g, to, item(items, c.kind, c.kind === 'ammo' ? 6 * n : n, { full: true }));
      minutes = 3;
      message = items[c.kind].name + ' 구매 · −$' + c.total;
    } else if (op === 'redeem') {
      available(to);
      const r = g.receipts.find((r) => r.item.id === c.item);
      check(r, '오늘 판매한 물품만 되살 수 있습니다.');
      merchant(s, r.shop);
      payment(r.paid);
      put(g, to, r.item);
      g.receipts.splice(g.receipts.indexOf(r), 1);
      message = '되사기 · −$' + r.paid;
    } else if (op === 'gather') {
      check(['river', 'cave', 'treasure'].includes(s.scene));
      check(c.kind === 'ore' || c.kind === 'ration');
      minutes = s.scene === 'cave' ? 58 : s.scene === 'river' ? (c.kind === 'ore' ? 45 : 42) : 0;
      const i = item(items, c.kind, 1, c);
      let b = find(s, 'pack');
      if (weight(b) + i.unit > b.limit) {
        b =
          g.bags.find((v) => v.type === 'field' && access(s, v)) ||
          container(g, 'field', '현장 회수함', location(s));
        message = '배낭이 가득 차 현장 회수함에 남겼습니다.';
      } else message = '배낭에 담았습니다.';
      put(g, b, i);
    } else if (op === 'fill') {
      check(s.scene === 'river' || (typeof module !== 'undefined' ? require('./frontier') : Frontier).water(s));
      s.water = 100;
      const meal = s.scene === 'outpost' && s.site === 10 && s.life?.well === 2;
      if (meal) s.hunger = Math.min(100, s.hunger + 30);
      minutes = 8;
      for (const b of nearby(s))
        for (const i of [...b.items])
          if (i.kind === 'canteen' && !i.full) {
            put(g, b, { ...i, full: true });
            remove(b, i, i.qty);
          }
      message = meal ? '목장 식사와 무료 급수 · 식량 +30' : '수통을 가득 채웠습니다.';
    } else {
      available(from);
      if (op === 'park') {
        check(from.type === 'mule' && !cave(s));
        from.place = from.place ? null : location(s);
        message = from.name + (from.place ? ' 대기 중' : ' 동행 중');
      } else if (op === 'release') {
        merchant(s, 'stable');
        check(from.type === 'mule' && c.total === 75);
        for (const i of [...from.items]) transfer(i, i.qty);
        g.bags.splice(g.bags.indexOf(from), 1);
        s.cash += 75;
        minutes = 10;
        message = '나귀 매각 · +$75';
      } else if (op === 'load') {
        check(to?.type === 'mule');
        const ores = from.items.filter((i) => i.kind === 'ore' && !i.locked);
        check(ores.length, '옮길 수 있는 광석이 없습니다.');
        for (const i of ores) transfer(i, i.qty);
        message = '잠기지 않은 광석을 모두 실었습니다.';
      } else {
        const i = selected(from, c.item);
        check(count(n) && n > 0 && n <= i.qty, '수량을 확인하세요.');
        if (op === 'lock' || op === 'star') {
          const key = op === 'lock' ? 'locked' : 'favorite';
          const changed = { ...i, [key]: !i[key] };
          remove(from, i, i.qty);
          put(g, from, changed);
        } else {
          check(!i.locked, '잠금을 먼저 해제하세요.');
          if (op === 'move') transfer(i, n);
          else if (op === 'sell') {
            const shop = i.kind === 'ore' ? 'assay' : 'store';
            merchant(s, shop);
            check(
              c.confirmed === true && c.total === price(i) * n && count(c.total),
              '판매 명세를 확인하세요.',
            );
            g.receipts.unshift({
              day: s.day,
              shop,
              paid: c.total,
              item: { ...i, id: 'i' + ++g.serial, qty: n },
            });
            remove(from, i, n);
            s.cash += c.total;
            message = '판매 · +$' + c.total;
            if (shop === 'assay') {
              s.flags.assays = (s.flags.assays || 0) + n;
              minutes = 40;
            }
          } else if (op === 'use') {
            check(n === 1 && nearby(s).includes(from), '휴대 중인 물품을 하나 선택하세요.');
            if (i.kind === 'ration') {
              s.hunger = Math.min(100, s.hunger + 34);
              minutes = 7;
            } else if (i.kind === 'canteen' && i.full) {
              s.water = Math.min(100, s.water + 51);
              remove(from, i, 1);
              put(g, from, { ...i, full: false }, 1);
              minutes = 3;
            } else if (i.kind === 'antivenom' && s.flags.poison) {
              s.flags.poison = false;
              s.health = Math.min(100, s.health + 30);
            } else throw Error('지금 사용할 수 없습니다.');
            if (i.kind !== 'canteen') remove(from, i, 1);
            message = items[i.kind].name + ' 사용';
          } else if (op === 'cook') {
            check(s.scene === 'camp' && i.kind === 'ration' && n === 1 && nearby(s).includes(from));
            remove(from, i, 1);
            s.hunger = Math.min(100, s.hunger + 58);
            s.energy = Math.min(100, s.energy + 14);
            minutes = 22;
            message = '모닥불 스튜 · 허기 +58, 기력 +14';
          } else if (op === 'sleep' || op === 'fire') {
            check(n === 1 && nearby(s).includes(from));
            check(
              op === 'sleep'
                ? s.scene === 'camp' && i.kind === 'ration'
                : s.scene === 'combat' && i.kind === 'ammo' && s.inv.revolver,
            );
            remove(from, i, 1);
            if (op === 'fire') s.shotsFired++;
            else minutes = 480;
          } else throw Error('알 수 없는 명령입니다.');
        }
      }
    }
    check(count(s.cash));
    g.bags = g.bags.filter((b) => b.type !== 'field' || b.items.length);
    g.revision = c.id;
    sync(s);
    validate(s, items);
    return { message, minutes };
  }
  // Publish only after the complete snapshot (including harvest side effects)
  // has been accepted by storage.
  function execute(s, items, command, persist, effect) {
    const next = structuredClone(s);
    const result = trade(next, items, command);
    effect?.(next, result);
    check(persist(next), '저장 실패 · 이번 거래는 취소되었습니다.');
    Object.assign(s, next);
    return result;
  }
  return {
    migrate,
    validate,
    sync,
    execute,
    price,
    weight,
    format,
    access,
    nearby,
    find,
    distance,
    names,
  };
})();
if (typeof module !== 'undefined') module.exports = GoldfieldCargo;
