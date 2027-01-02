// Site IDs are appended to Willow's existing map IDs. Never renumber saved discoveries.
const Frontier = (() => {
  const regions = ['골드필드', '버드나무 강', '붉은 협곡', '소금 평원', '바늘바위 산지'];
  const sites = [
    ['적벽 우편역', 1140, 1060, '수레바퀴 자국이 아치 아래로 이어진다. 물통 옆에는 귀환 표식이 있다.'],
    ['메아리 아치', 1460, 860, '붉은 바위 아래서 곡괭이 소리가 두 번씩 울린다.'],
    ['여우 샘', 1220, 1570, '시원한 물줄기가 붉은 사암 사이로 흐른다.'],
    ['황혼 고개', 1650, 1350, '동쪽 지평선 너머에 하얀 소금 길이 빛난다.'],
    ['백염 목장', 2020, 1100, '풍차가 끌어 올린 민물이 돌 구유에 고인다.'],
    ['거울 호수', 2410, 960, '호수의 소금물 대신 길가의 식수통을 이용하자.'],
    ['소금마차 터', 2220, 1570, '바퀴가 빠지지 않도록 굵은 자갈을 깐 길이다.'],
    ['파수꾼 우물', 2640, 1370, '평원의 끝을 지키는 우물이다. 귀환 전 수통을 채우자.'],
    ['측백나무 샘', 1230, 240, '찬 샘물이 소나무 그늘을 가로지른다.'],
    ['독수리 안부', 1660, 350, '안부 아래로 방앗간과 삼나무 다리가 내려다보인다.'],
    ['검은 침봉', 2080, 170, '저녁이면 뾰족한 봉우리의 그림자가 광산 위에 드리운다.'],
    ['은선 폐광촌', 2550, 320, '부서진 광차 수레가 산허리의 갱도를 가리킨다.'],
  ].map(([name, x, y, story], i) => ({ name, x, y, story, id: 6 + i, region: 2 + Math.floor(i / 4) }));
  const town = [
    ['골드필드 시장', 'store'],
    ['사막 마구간', 'stable'],
    ['헤럴드 신문사', 'newspaper'],
  ].map(([name, facility], i) => ({ name, facility, id: i + 18, x: 380, y: 1440, region: 0 }));
  function region(x, y, river) {
    if (Math.abs(y - river) < 100) return 1;
    if (x < 960) return y < 930 ? 1 : 0;
    if (y < river) return 4;
    return x < 1830 ? 2 : 3;
  }
  const types = [
    // name, starting point, passage, exit, seams, obstacle, permanent work, temporary approach, tool, minutes, endurance
    ['직선', 150, 0, 1110, [325, 545, 770], '', '', '', null, 0, 0],
    ['분기', 150, 520, 1090, [290, 445], '갈림길', '안내줄 설치', '벽을 짚고 탐색', 'matches', 14, 3],
    [
      '침수',
      150,
      555,
      1010,
      [360, 740, 905],
      '차오른 갱수',
      '배수로 파기',
      '얕은 물로 건너기',
      'shovel',
      24,
      9,
    ],
    [
      '수직',
      150,
      435,
      645,
      [280, 860, 1060],
      '끊어진 승강줄',
      '도르래 고정',
      '벽 사다리 오르기',
      'rope',
      32,
      14,
    ],
    [
      '폐선',
      1100,
      690,
      170,
      [960, 795, 445],
      '탈선한 광차',
      '레일 복구',
      '침목을 밟고 건너기',
      'pick',
      18,
      7,
    ],
    [
      '붕괴',
      150,
      610,
      950,
      [310, 490, 780],
      '무너진 천장',
      '버팀목 세우기',
      '낙석 틈으로 기어가기',
      'pick',
      42,
      16,
    ],
  ].map(([name, start, gate, exit, nodes, hazard, work, bypass, tool, minutes, fatigue], id) => ({
    id,
    name,
    start,
    gate,
    exit,
    nodes,
    hazard,
    work,
    bypass,
    tool,
    minutes,
    fatigue,
  }));
  function kind(seed, id) {
    let h = Math.imul(seed ^ ((id + 1) * 0x9e3779b1), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 16), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) % 6;
  }
  function layout(s, id = s.curCave, level = s.caveLevel, side = s.crosscut) {
    if (!s.frontier) return types[0];
    const t = types[kind(s.seed, id)];
    if (t.id === 1 && side)
      return { ...t, start: 150, gate: 0, nodes: [280, 565, 835], exit: 1080, side: true };
    const mirror = level === 1;
    const at = (x) => (mirror ? 1280 - x : x);
    return {
      ...t,
      start: at(t.start),
      gate: t.gate ? at(t.gate) : 0,
      exit: at(t.id === 1 ? 520 : t.exit),
      nodes: t.nodes.map((x) => at(x + level * 10)),
    };
  }
  const braced = (s) => !!(s.caves[s.curCave].braces & (1 << s.caveLevel));
  function crossing(s, next) {
    const g = layout(s);
    if (!g.gate || g.id === 1 || braced(s)) return false;
    return (s.caveX - g.gate) * (next - g.gate) <= 0;
  }
  function resolve(s, permanent) {
    const g = layout(s);
    if (s.scene !== 'cave' || !g.gate || braced(s) || Math.abs(s.caveX - g.gate) > 42) return false;
    if (permanent && !s.inv[g.tool]) return false;
    if (!permanent && s.energy < g.fatigue) return false;
    if (permanent) s.caves[s.curCave].braces = (s.caves[s.curCave].braces || 0) | (1 << s.caveLevel);
    else s.energy -= g.fatigue;
    if (g.id === 1) {
      s.crosscut = true;
      s.caveX = 150;
    } else s.caveX = g.gate + (s.caveX < g.gate ? 40 : -40);
    return permanent ? g.minutes + 12 : g.minutes;
  }
  function seam(s, c, key) {
    if (!s.frontier) return /^[012]-(325|545|770)$/.test(key);
    const level = Number(key[0]),
      x = Number(key.slice(2));
    if (!/^[012]-[1-9]\d{2,3}$/.test(key)) return false;
    return (
      layout(s, c.id, level, false).nodes.includes(x) || layout(s, c.id, level, true).nodes.includes(x)
    );
  }
  function valid(s) {
    if (
      s.scene === 'outpost' &&
      (!sites.some((p) => p.id === s.site && Math.hypot(s.x - p.x, s.y - p.y) < 66) ||
        !Array.isArray(s.landmarks) ||
        !s.landmarks.includes(s.site))
    )
      return false;
    if (s.frontier !== undefined && s.frontier !== 1) return false;
    if (
      s.crosscut !== undefined &&
      (typeof s.crosscut !== 'boolean' ||
        (s.crosscut && (!s.frontier || s.curCave == null || kind(s.seed, s.curCave) !== 1)))
    )
      return false;
    if (
      s.landmarks !== undefined &&
      (!Array.isArray(s.landmarks) ||
        !s.landmarks.every((id) => sites.some((p) => p.id === id)) ||
        new Set(s.landmarks).size !== s.landmarks.length)
    )
      return false;
    return s.caves.every(
      (c) =>
        c.braces === undefined ||
        (s.frontier === 1 && Number.isInteger(c.braces) && c.braces >= 0 && c.braces <= 7),
    );
  }
  const water = (s) =>
    s.scene === 'town' ||
    (s.scene === 'outpost' && sites.some((p) => Math.hypot(s.x - p.x, s.y - p.y) <= 65));
  return {
    sites,
    town,
    regions,
    types,
    kind,
    layout,
    crossing,
    resolve,
    braced,
    seam,
    valid,
    region,
    water,
  };
})();
if (typeof module !== 'undefined') module.exports = Frontier;
