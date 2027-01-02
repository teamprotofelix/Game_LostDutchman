// Twenty metre cells. Both keyboard motion and route edges use the same terrain.
const Willow = (() => {
  const river = (x) => 640 + Math.sin(x / 260) * 139 + Math.sin(x / 116) * 39;
  const high = (day) => day % 3 === 0;
  const cliffs = [
    [200, 1100, 76, 132],
    [570, 1190, 68, 122],
    [885, 980, 56, 83],
  ];
  const places = [
    ['골드필드', 380, 1440],
    ['바퀴골 수레', 380, 1080],
    ['버들 여울', 380, 840],
    ['삼나무 다리', 740, 780],
    ['버드나무 방앗간', 740, 440],
    ['갈대 낚시터', 540, 620],
  ].map(([name, x, y], id) => ({ name, x, y, id }));
  const cost = { road: 0.8, sand: 1, slope: 1.45, ford: 1.9, bridge: 1 };
  function terrain(x, y, day) {
    if (x < 40 || x > 2800 || y < 40 || y > 1890) return 'edge';
    if (Math.abs(y - river(x)) < 58) {
      if (Math.abs(x - 740) <= 29) return 'bridge';
      if (Math.abs(x - 380) <= 32 && !high(day)) return 'ford';
      return 'water';
    }
    for (const [a, b, w, h] of cliffs) {
      const d = ((x - a) / w) ** 2 + ((y - b) / h) ** 2;
      if (d < 1) return 'cliff';
      if (d < 1.55) return 'slope';
    }
    return (Math.abs(x - 380) < 24 && y > 630) ||
      (Math.abs(x - 740) < 24 && y > 420 && y < 1100) ||
      (Math.abs(y - 1080) < 24 && x >= 380 && x <= 740)
      ? 'road'
      : 'sand';
  }
  const weight = (x, y, day) => cost[terrain(x, y, day)] || 0;
  function edge(x, y, a, b, day) {
    const n = Math.ceil(Math.hypot(a - x, b - y) / 4) || 1;
    for (let i = 1; i <= n; i++)
      if (!weight(x + ((a - x) * i) / n, y + ((b - y) * i) / n, day)) return false;
    return true;
  }
  function nearest(x, y, day) {
    x = Math.min(2800, Math.max(40, x));
    y = Math.min(1880, Math.max(40, y));
    let best = Infinity,
      p;
    for (let i = Math.round(x / 20) - 8; i <= Math.round(x / 20) + 8; i++)
      for (let j = Math.round(y / 20) - 8; j <= Math.round(y / 20) + 8; j++) {
        const d = Math.hypot(i * 20 - x, j * 20 - y);
        if (d < best && weight(i * 20, j * 20, day)) {
          best = d;
          p = { x: i * 20, y: j * 20 };
        }
      }
    return p;
  }
  function plan(s, goal) {
    const day = s.day,
      start = nearest(s.x, s.y, day),
      end = nearest(goal.x, goal.y, day);
    const open = new Map(),
      seen = new Set(),
      key = (x, y) => y * 3000 + x;
    const first = { ...start, g: 0, f: 0 };
    open.set(key(start.x, start.y), first);
    while (open.size) {
      let cur;
      for (const p of open.values()) if (!cur || p.f < cur.f) cur = p;
      const { x, y } = cur,
        id = key(x, y);
      if (x === end.x && y === end.y) {
        const path = [];
        for (let node = cur; node; node = node.parent) path.push({ x: node.x, y: node.y });
        path.reverse();
        if (edge(x, y, goal.x, goal.y, day) && (x !== goal.x || y !== goal.y))
          path.push({ x: goal.x, y: goal.y });
        if (path.length > 1 && edge(s.x, s.y, path[1].x, path[1].y, day)) path.shift();
        let last = s,
          minutes = 0,
          wet = false;
        for (const p of path) {
          const kind = terrain(p.x, p.y, day);
          wet ||= kind === 'ford';
          minutes += (Math.hypot(last.x - p.x, last.y - p.y) * cost[kind]) / 15.5;
          last = p;
        }
        return { path, minutes: Math.ceil(minutes), water: Math.ceil(minutes * 0.036 * 1.6), wet, day };
      }
      seen.add(id);
      open.delete(id);
      for (let i = -20; i <= 20; i += 20)
        for (let j = -20; j <= 20; j += 20) {
          const a = x + i,
            b = y + j,
            k = key(a, b);
          if (seen.has(k)) continue;
          const w = weight(a, b, day),
            g = cur.g + Math.hypot(i, j) * w;
          if (!w || open.get(k)?.g <= g || !edge(x, y, a, b, day)) continue;
          open.set(k, { x: a, y: b, g, f: g + 0.8 * Math.hypot(end.x - a, end.y - b), parent: cur });
        }
    }
    return null;
  }
  function demand(s) {
    const region = s.scene === 'river' ? 1 : s.scene === 'outpost' ? 2 + Math.floor((s.site - 6) / 4) : 0;
    const rate = s.life?.price;
    const event = rate?.day === s.day ? 1 + rate.n / 100 : 1;
    return [1, 1.1, 1.25, 0.8, 1.45][region] * event;
  }
  function quote(s, kind, base) {
    if (kind === 'ration') return market(s);
    if (!['matches','canteen'].includes(kind)) return {price: base};
    const sold = s.goods?.day === s.day ? s.goods[kind] : 0;
    const remaining = (kind === 'matches' ? 12 : 6) - sold;
    const factor = demand(s) * (remaining <= 2 ? 1.15 : 1);
    const price = Math.max(Math.ceil(base * .6), Math.min(Math.floor(base * 1.6), Math.round(base * factor)));
    return {price,remaining};
  }
  function market(s) {
    const age = s.day - (s.post?.choiceDay ?? Infinity);
    const delta = age === 1 ? (s.post.helped ? -2 : 3) : age === 2 && !s.post.helped ? -2 : 0;
    const remaining = (delta < 0 ? 24 : delta ? 3 : 12) - (s.supply?.day === s.day ? s.supply.sold : 0);
    const stock = remaining <= 2 && !delta ? 1.08 : 1;
    const factor = (1 + delta / 7) * demand(s) * stock;
    return {
      price: Math.max(5, Math.min(11, Math.round(7 * factor))),
      remaining,
      headline:
        delta < 0
          ? '식량 수레 도착 · 육포 풍년'
          : delta
            ? '입고 하루 지연 · 식량 품귀'
            : '골드필드 장터 정상 영업',
    };
  }
  const now = (s) => s.day * 1440 + s.minute;
  function accept(s) {
    if (s.post) return false;
    s.post = { due: Math.floor(now(s)) + 95 };
    return true;
  }
  function decide(s, helped) {
    if (!s.post || s.post.choiceDay || s.scene !== 'world' || Math.hypot(s.x - 380, s.y - 1080) > 65)
      return false;
    Object.assign(s.post, { helped, choiceDay: s.day });
    return true;
  }
  function windowFor(s) {
    const p = s.post;
    return p?.paid && !p.relay && s.day === p.choiceDay + 1 ? (p.helped ? 120 : 75) : 0;
  }
  function relay(s) {
    const minutes = windowFor(s);
    if (!minutes) return false;
    s.post.relay = { due: Math.floor(now(s)) + minutes };
    return true;
  }
  function deliver(s) {
    const ticket = s.post?.relay || s.post;
    if (
      !s.post?.choiceDay ||
      ticket.paid ||
      s.scene !== 'world' ||
      Math.hypot(s.x - 740, s.y - 440) > 65
    )
      return 0;
    const paid = now(s) <= ticket.due ? 35 : 10;
    s.cash += paid;
    ticket.paid = paid;
    return paid;
  }
  function validate(s) {
    const p = s.post,
      b = s.supply,
      n = Number.isSafeInteger;
    if (
      p?.relay !== undefined &&
      (!p.paid || !n(p.relay?.due) || p.relay.due <= 0 || ![undefined, 10, 35].includes(p.relay.paid))
    )
      return false;
    return (
      (s.goods === undefined || (s.goods && n(s.goods.day) && s.goods.day > 0 && s.goods.day <= s.day &&
        n(s.goods.matches) && s.goods.matches >= 0 && s.goods.matches <= 12 &&
        n(s.goods.canteen) && s.goods.canteen >= 0 && s.goods.canteen <= 6)) &&
      (b === undefined ||
        (b && n(b.day) && b.day > 0 && b.day <= s.day && n(b.sold) && b.sold >= 0 && b.sold <= 24)) &&
      (p === undefined ||
        (p &&
          n(p.due) &&
          p.due > 0 &&
          (p.choiceDay === undefined
            ? p.helped === undefined && p.paid === undefined
            : n(p.choiceDay) &&
              p.choiceDay > 0 &&
              p.choiceDay <= s.day &&
              typeof p.helped === 'boolean' &&
              [undefined, 10, 35].includes(p.paid))))
    );
  }
  return {
    river,
    high,
    cliffs,
    places,
    terrain,
    weight,
    edge,
    nearest,
    plan,
    market,
    quote,
    now,
    accept,
    decide,
    windowFor,
    relay,
    deliver,
    validate,
  };
})();
if (typeof module !== 'undefined') module.exports = Willow;
