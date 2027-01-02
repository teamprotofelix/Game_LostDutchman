// Stable IDs are used by saves. Only indices, never imported dialogue, enter the UI.
const Life = (() => {
  const people = [
    ['에이브', '잡화상', 8, 18, '골드필드', '육포는 수레가 들어온 날 사 두세요.'],
    ['루시아', '역참지기', 6, 20, '적벽 우편역', '우물에서 물을 보내 주면 운임을 깎아 드리죠.'],
    ['첸', '감정사', 9, 17, '골드필드', '올드 네드와 함께 감정서를 대조하고 있어요.'],
    ['루스', '편집장', 7, 19, '골드필드', '방앗간 우편은 신문사에서 맡아요.'],
    ['에즈라', '갱도 반장', 5, 17, '갱도', '세 번 두드리면 구조 신호라네.'],
    ['마테오', '목장주', 5, 19, '백염 목장', '파수꾼 우물에서 물길을 살펴 줘요.'],
    ['리나', '강 안내인', 6, 18, '버드나무 강', '사흘마다 여울이 잠겨요. 다리는 열려 있죠.'],
    ['메이블', '살롱 주인', 16, 24, '골드필드', '불이 꺼져도 숙박 손님은 받아요.'],
  ];
  const groups = ['운송', '목장', '강', '광산', '마을', '황야'];
  // Each option has its own time, resource changes and follow-up.
  const events = [
    [
      '우편 배달',
      '봉랍이 젖은 편지 한 묶음',
      1,
      ['역참까지 속달', 35, { cash: 14, energy: -6 }, '전보보다 먼저 편지가 닿았다.'],
      ['우편낭 말리기', 15, { trust: 1 }, '번지던 잉크가 말랐다.'],
    ],
    [
      '바퀴 파손',
      '수레가 한쪽으로 기울었다',
      0,
      ['차축 깎기', 50, { energy: -12, price: -15 }, '수레가 장터로 향했다.'],
      ['짐 나누기', 25, { cash: 6, water: -5 }, '짐꾼들이 나눠 날랐다.'],
    ],
    [
      '야간 호위',
      '어둠 저편에서 등불이 흔들린다',
      1,
      ['선두 호위', 65, { cash: 26, energy: -14 }, '야간 마차가 무사히 도착했다.'],
      ['횃불 신호', 10, { trust: 2 }, '뒷마차가 길을 찾았다.'],
    ],
    [
      '끊긴 다리',
      '떠내려가는 다리 널빤지',
      1,
      ['임시 가교 설치', 80, { energy: -16, trust: 3 }, '우편 마차가 계곡을 넘었다.'],
      ['우회로 안내', 35, { price: 12, cash: 7 }, '장거리 운송료가 붙었다.'],
    ],
    [
      '길 잃은 송아지',
      '어미 소가 울타리 밖을 살핀다',
      5,
      ['발굽 추적', 45, { water: -8, cash: 19 }, '송아지가 무리로 돌아왔다.'],
      ['어미를 풀어 주기', 20, { trust: 2 }, '어미가 새끼를 이끌고 돌아왔다.'],
    ],
    [
      '우물 고장',
      '펌프에서 모래가 튄다',
      5,
      ['관 청소', 40, { water: 45, energy: -9 }, '맑은 물이 솟았다.'],
      ['예비 물통 배분', 15, { water: -8, trust: 2 }, '목장 식구들이 갈증을 면했다.'],
    ],
    [
      '건초 거래',
      '비구름 아래 건초 더미',
      5,
      ['건초 운반', 45, { cash: 15, hunger: -6 }, '겨울 사료를 창고에 쌓았다.'],
      ['가축 먹이기', 25, { price: -12, trust: 1 }, '여물값이 내려 식량도 싸졌다.'],
    ],
    [
      '나귀 편자 손상',
      '돌길에 쇳소리가 난다',
      5,
      ['편자 맞추기', 35, { energy: -5, pace: 15 }, '나귀가 보폭을 되찾았다.'],
      ['천으로 감싸기', 8, { pace: -15 }, '나귀가 조심스레 걷는다.'],
    ],
    [
      '갑작스러운 증수',
      '상류에서 탁한 거품이 온다',
      6,
      ['둔덕에서 대기', 45, { energy: 15 }, '거센 물살이 잦아들었다.'],
      ['밧줄로 인도', 18, { trust: 2, energy: -9 }, '행인들이 물살을 피했다.'],
    ],
    [
      '떠내려온 상자',
      '갈대 사이에 나무 상자가 보인다',
      6,
      ['주인 찾기', 30, { trust: 2, cash: 5 }, '방앗간이 분실물을 받았다.'],
      ['비상식 나누기', 12, { hunger: 25 }, '뱃사공과 한 끼를 나눴다.'],
    ],
    [
      '어군 이동',
      '물비늘 아래 은빛 떼',
      6,
      ['물길 터주기', 35, { fish: 3, energy: -6 }, '물고기가 얕은 곳에 모였다.'],
      ['그물질 돕기', 15, { fish: -2, cash: 12 }, '어부가 오늘 몫을 채웠다.'],
    ],
    [
      '사금 자리 경쟁',
      '접시 두 개가 같은 자리를 겨눈다',
      6,
      ['모래 나누기', 25, { trust: 2, cash: 4 }, '강변의 다툼이 끝났다.'],
      ['자리 양도', 5, { cash: 9, trust: -1 }, '자리세 소문이 돌았다.'],
    ],
    [
      '낙석',
      '천장에서 자갈이 부서진다',
      4,
      ['안전망 설치', 40, { energy: -10, guard: 1 }, '다음 하강에 쓸 망이 생겼다.'],
      ['바위 걷어내기', 12, { health: -4, cash: 9 }, '바위 밑에서 은화가 나왔다.'],
    ],
    [
      '통풍구 발견',
      '램프 불꽃이 옆으로 눕는다',
      4,
      ['환기구 뚫기', 28, { health: 12, trust: 1 }, '갱도 공기가 맑아졌다.'],
      ['바람 곁 휴식', 14, { energy: 18 }, '숨을 돌렸다.'],
    ],
    [
      '침수 펌프',
      '수위 눈금에 물이 찬다',
      4,
      ['펌프 돌리기', 25, { energy: -12, cash: 17 }, '작업장이 물 위로 드러났다.'],
      ['배수 홈 파기', 55, { guard: 1, trust: 2 }, '아래층 길이 안전해졌다.'],
    ],
    [
      '광맥 공동 개발',
      '맞은편 벽에서 곡괭이 소리',
      4,
      ['광맥 시료 나누기', 35, { cash: 16, trust: 2 }, '광부들이 시료를 함께 팔았다.'],
      ['혼자 선별', 50, { cash: 24, energy: -15, trust: -1 }, '혼자 광석을 추려 냈다.'],
    ],
    [
      '신문 제보',
      '인쇄소 앞 백지 속보판',
      3,
      ['취재 동행', 38, { trust: 3, energy: -4 }, '목격담이 1면에 실렸다.'],
      ['사진 판매', 8, { cash: 7 }, '사진이 호외에 실렸다.'],
    ],
    [
      '위조 감정서',
      '감정서 도장이 거꾸로 찍혔다',
      2,
      ['원본 대조', 32, { cash: 11, trust: 1 }, '위조범의 필체를 찾았다.'],
      ['거래 중지 요청', 10, { price: 10, trust: 2 }, '장터 검문이 강화됐다.'],
    ],
    [
      '살롱 카드 대회',
      '살롱 창문에 걸린 하트 퀸',
      7,
      ['딜러 일', 60, { cash: 20, energy: -8 }, '마지막 판이 끝났다.'],
      ['저녁상 차리기', 25, { hunger: 30, trust: 1 }, '선수와 저녁을 나눴다.'],
    ],
    [
      '진료소 배달',
      '흰 붕대가 담긴 바구니',
      3,
      ['왕진 동행', 55, { health: 18, trust: 2 }, '의사가 상처도 돌봐 줬다.'],
      ['약 상자 배달', 20, { cash: 10, water: -3 }, '환자에게 약이 도착했다.'],
    ],
    [
      '먼지폭풍',
      '지평선이 갈색으로 물든다',
      1,
      ['바위 뒤 대피', 65, { energy: 10, water: -4 }, '모래가 가라앉았다.'],
      ['폭풍 돌파', 12, { water: -14, pace: 10 }, '바람을 등지고 걸었다.'],
    ],
    [
      '조난 탐광인',
      '모자 옆에 빈 수통이 뒹군다',
      4,
      ['식수 나누기', 10, { water: -15, trust: 3 }, '탐광인이 고개를 들었다.'],
      ['구조대 부르기', 50, { cash: 8, trust: 1 }, '구조대가 찾아왔다.'],
    ],
    [
      '수배범 협상',
      '바위 너머에서 흰 깃발이 보인다',
      7,
      ['투항 설득', 70, { bounty: 1, energy: -14 }, '보안관이 신병을 인수했다.'],
      ['인질 먼저 구출', 30, { trust: 3, health: -3 }, '인질이 살롱으로 돌아갔다.'],
    ],
    [
      '야생동물 흔적',
      '바싹 마른 땅에 새 발자국',
      6,
      ['샘 찾기', 28, { water: 38 }, '발자국 끝에 샘이 있었다.'],
      ['사냥꾼 안내', 45, { cash: 13, hunger: -4 }, '사냥꾼이 길삯을 냈다.'],
    ],
  ];
  const state = (s) =>
    (s.life ??= {
      distance: 0,
      quiet: false,
      pending: null,
      history: {},
      rep: Array(8).fill(0),
      talk: Array(8).fill(0),
      memory: Array(8).fill(-1),
      well: 0,
      mine: 0,
      shaft: null,
      guard: 0,
    });
  const active = (s, i) => s.minute >= people[i][2] * 60 && s.minute < people[i][3] * 60;
  function hours(s, id) {
    const i = { store: 0, assay: 2, saloon: 7 }[id];
    if (i === undefined || active(s, i)) return null;
    const [, , start, end] = people[i];
    return { start, end, wait: (start * 60 - s.minute + 1440) % 1440 };
  }
  function zone(s) {
    if (s.scene === 'town') return 4;
    if (s.scene === 'cave') return 3;
    if (s.scene !== 'world') return -1;
    const w = typeof module === 'undefined' ? Willow : require('./trail');
    if (Math.abs(s.y - w.river(s.x)) < 100) return 2;
    if (s.x >= 1830 && s.y > w.river(s.x)) return 1;
    if ((s.y > w.river(s.x) && s.x > 900) || (s.y >= 950 && s.x >= 300 && s.x < 550)) return 0;
    return 5;
  }
  const when = (s, i) =>
    i === 2
      ? s.minute >= 1080 || s.minute < 360
      : i === 7
        ? s.burros > 0
        : i === 18
          ? active(s, 7)
          : true;
  function pending(s) {
    const p = s.life?.pending;
    return p && p.day === s.day && Math.floor(p.id / 4) === zone(s) && when(s, p.id) ? p : null;
  }
  function travel(s, len, safe, roll) {
    const l = state(s);
    l.distance += len;
    if (l.distance < 250) return;
    l.distance -= 250;
    if (safe || l.quiet) {
      l.quiet = false;
      return;
    }
    const z = zone(s);
    if (z < 0 || pending(s)) return;
    const pool = events
      .map((_, i) => i)
      .filter(
        (i) =>
          Math.floor(i / 4) === z && when(s, i) && (!l.history[i] || s.day - l.history[i].day >= 2),
      );
    if (pool.length) {
      const id = pool[Math.floor(roll() * pool.length)];
      l.pending = { id, day: s.day };
      return events[id][1];
    }
  }
  function remember(s, i, n, key) {
    const l = state(s);
    l.rep[i] = Math.max(-99, Math.min(99, l.rep[i] + n));
    l.memory[i] = key;
  }
  function choose(s, id, opt) {
    if (pending(s)?.id !== id || ![0, 1].includes(opt)) return false;
    const l = state(s),
      e = events[id],
      [, minutes, fx, story] = e[3 + opt];
    if (['health', 'energy', 'water', 'hunger'].some((k) => fx[k] < 0 && s[k] <= -fx[k]))
      return false;
    for (const [k, n] of Object.entries(fx)) {
      if (k === 'fish') {
        const a = Math.floor(s.x / 260);
        s.fishStock[a] = Math.max(0, Math.min(5, (s.fishStock[a] ?? 5) + n));
      } else if (k === 'guard') l.guard = 1;
      else if (['price', 'pace'].includes(k)) l[k] = { day: s.day, n };
      else if (k !== 'trust')
        s[k] = Math.min(
          ['health', 'energy', 'water', 'hunger'].includes(k) ? 100 : Infinity,
          s[k] + n,
        );
    }
    remember(s, e[2], fx.trust || 0, id * 2 + opt);
    l.history[id] = { day: s.day, opt };
    l.pending = null;
    l.quiet = true;
    return { minutes, story };
  }
  const memories = [
    '물을 가축에게 먼저 줬지요.',
    '역참 수조를 채워 주셨죠.',
    '샘을 보존해 줬군요.',
    '무너진 돌을 치워 줬지.',
    '같이 캔다니 든든하네.',
    '혼자 가겠다니 조심하게.',
    '일손을 보태 줘서 고마워요.',
    '우편 수레를 살렸군요.',
    '우편을 먼저 챙겼군요.',
  ];
  function memory(s, i) {
    const l = state(s),
      k = l.memory[i];
    return k < 0
      ? l.talk[i]
        ? '지난번에 들려주신 얘기, 기억해요.'
        : people[i][4]
      : k >= 48
        ? memories[k - 48]
        : events[k >> 1][3 + (k % 2)][3];
  }
  function job(s, key) {
    const l = state(s),
      site = s.scene === 'outpost' ? s.site : null,
      cave = s.scene === 'cave',
      town = s.scene === 'town';
    if (key === 'inspect' && site === 13 && !l.well) {
      l.well = 1;
      return 25;
    }
    if (key === 'allocate' && l.well === 1 && [6, 10].includes(site)) {
      l.well = site === 10 ? 2 : 3;
      remember(s, site === 10 ? 5 : 1, 3, l.well + 46);
      return 20;
    }
    if (key === 'decline' && l.well === 1) {
      l.well = 4;
      remember(s, 5, 0, 50);
      return 5;
    }
    if (key === 'rescue' && cave && !l.mine) {
      l.mine = 1;
      l.shaft = s.curCave;
      remember(s, 4, 2, 51);
      return 40;
    }
    if (key === 'witness' && cave && l.mine === 1 && l.shaft === s.curCave) {
      l.mine = 2;
      return 10;
    }
    if (['share', 'solo'].includes(key) && cave && l.mine === 2 && l.shaft === s.curCave) {
      l.mine = key === 'share' ? 3 : 4;
      remember(s, 4, l.mine === 3 ? 2 : 0, l.mine + 49);
      return 10;
    }
    if (key === 'work' && (town || site === 10)) {
      const i = town ? 0 : 5;
      s.cash += 12 + (l.rep[i] >= 3 ? 6 : 0);
      s.hunger = Math.max(55, s.hunger);
      s.water = Math.max(55, s.water);
      s.energy = Math.max(45, s.energy);
      remember(s, i, 1, 54);
      return 60;
    }
    if (key === 'coach' && [6, 10].includes(site)) {
      const cost = l.well === 3 ? 6 : 15;
      if (s.cash < cost) return false;
      s.cash -= cost;
      return 45;
    }
    return false;
  }
  const shared = (s) => s.life?.mine === 3 && s.curCave === s.life.shaft;
  function valid(s) {
    const l = s.life;
    if (l === undefined) return true;
    const int = (x, min, max) => Number.isSafeInteger(x) && x >= min && x <= max;
    const arr = (a, min, max) =>
      Array.isArray(a) && a.length === 8 && a.every((x) => int(x, min, max));
    return (
      !!l &&
      Number.isFinite(l.distance) &&
      l.distance >= 0 &&
      l.distance < 250 &&
      typeof l.quiet === 'boolean' &&
      (l.pending === null ||
        (l.pending && int(l.pending.id, 0, 23) && int(l.pending.day, 1, s.day))) &&
      l.history &&
      typeof l.history === 'object' &&
      !Array.isArray(l.history) &&
      Object.entries(l.history).every(
        ([i, v]) =>
          String(+i) === i && int(+i, 0, 23) && v && int(v.day, 1, s.day) && int(v.opt, 0, 1),
      ) &&
      arr(l.rep, -99, 99) &&
      arr(l.talk, 0, s.day) &&
      arr(l.memory, -1, 56) &&
      int(l.well, 0, 4) &&
      int(l.mine, 0, 4) &&
      (l.mine ? int(l.shaft, 0, 103) : l.shaft === null) &&
      int(l.guard, 0, 1) &&
      ['price', 'pace'].every(
        (k) => l[k] === undefined || (l[k] && int(l[k].day, 1, s.day) && int(l[k].n, -15, 15)),
      )
    );
  }
  return {
    people,
    groups,
    events,
    state,
    active,
    hours,
    zone,
    pending,
    travel,
    choose,
    remember,
    memory,
    job,
    shared,
    valid,
  };
})();
if (typeof module !== 'undefined') module.exports = Life;
