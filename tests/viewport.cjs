const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const sizes = [
  [360, 640],
  [390, 844],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1366, 768],
  [1920, 1080],
];
const errors = [];
function inspect() {
  const failures = [];
  const check = (node, name) => {
    if (!node.getClientRects().length) return;
    if (node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1)
      failures.push([name, node.scrollWidth - node.clientWidth, node.scrollHeight - node.clientHeight]);
  };
  check(document.documentElement, 'document');
  const scope = document.querySelector('#modal').hidden
    ? document.querySelector('#app')
    : document.querySelector('.dialog');
  check(scope, scope.className || scope.id);
  for (const el of scope.querySelectorAll(
    'button,.page,.dialog,#modalContent,.actionbar,.bottom-menu,.sidecol,.statline,.desc,.playcol,.title-overlay,#app',
  )) {
    if (!el.getClientRects().length) continue;
    check(el, el.id || el.className || el.textContent);
    if (el.tagName !== 'BUTTON' || el.disabled) continue;
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (r.width < 44 || r.height < 44 || !el.contains(hit))
      failures.push(['button', el.textContent, r.x, r.y, r.width, r.height, hit?.id]);
  }
  return failures;
}
async function screens(browser) {
  const p = await browser.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await p.goto(process.argv[2]);
  await p.evaluate(() => GoldfieldDebug.newGame());
  await p.reload();
  await p.addScriptTag({ content: 'window.inspectLayout = ' + inspect.toString() });
  const shot = async (name, w) => {
    if (process.env.CAPTURE)
      await p.screenshot({ path: 'docs/pr02/' + name + '-' + w + '.jpg', quality: 88 });
  };
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(120);
    if (width === 360) await shot('title', width);
    const bad = await p.evaluate(inspect);
    if (bad.length) errors.push([width, 'title', bad]);
  }
  await p.click('#continueBtn');
  await p.waitForTimeout(300);
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(150);
    await p.evaluate(() => GoldfieldDebug.newGame());
    await p.waitForTimeout(process.env.CAPTURE && [360, 844, 1366].includes(width) ? 2850 : 300);
    if ([360, 844, 1366].includes(width)) await shot('town', width);
    const fails = await p.evaluate(inspect);
    if (fails.length) errors.push([width, 'town', fails]);
    const issues = await p.evaluate(() => {
      const inspect = window.inspectLayout,
        bad = [];
      const d = GoldfieldDebug,
        s = d.state(),
        q = (x) => document.querySelector(x),
        click = (x) => q(x).click();
      function verify(name) {
        const found = inspect();
        if (found.length) bad.push([name, found]);
      }
      function panel(name) {
        const tabs = [...document.querySelectorAll('#tabs button')];
        for (const tab of tabs.length ? tabs : [null]) {
          tab?.click();
          for (let i = 0; i < 100; i++) {
            verify(name + ' ' + (tab?.textContent || '') + ' ' + i);
            if (q('#nextPage').disabled) break;
            click('#nextPage');
          }
        }
        click('#modalClose');
      }
      function lifePanel() {
        click('#more');
        click('#modalContent [data-act="0"]');
      }
      lifePanel();
      panel('life');
      lifePanel();
      click('[data-act=people]');
      panel('residents');
      lifePanel();
      click('[data-act=people]');
      click('[data-act=person]');
      panel('conversation');
      const areas = [
        [1120, 1450], [2000, 1150], [380, Willow.river(380)],
        [1400, 160], [380, 1440], [1400, 160],
      ];
      s.minute = 1100;
      for (let i = 0; i < Life.events.length; i++) {
        const group = Math.floor(i / 4);
        const [x, y] = areas[group];
        Object.assign(s, { x, y, curCave: group === 3 ? 0 : null });
        d.setScene(group === 3 ? 'cave' : group === 4 ? 'town' : 'world');
        if (i === 7) s.burros = 1;
        Life.state(s).pending = { id: i, day: s.day };
        lifePanel();
        click('[data-act=event]');
        panel('encounter ' + i);
      }
      s.life.pending = null;
      Object.assign(s, { x: 380, y: 1440, minute: 540 });
      d.setScene('town');
      click('#helpBtn');
      panel('help');
      click('#more');
      click('#modalContent [data-act="1"]');
      verify('nested journal');
      click('#back');
      if (q('#panelTitle').textContent !== '탐험 메뉴') bad.push(['back failed']);
      click('#modalClose');
      s.logs = Array.from({ length: 55 }, (_, i) => ({
        day: i + 1,
        time: '09:00',
        txt: '슈퍼스티션 산맥을 지나서 감정소를 찾아가는 긴 여정의 기록입니다. '.repeat(3),
      }));
      click('[data-panel=journal]');
      panel('long journal');
      s.logs = s.logs.slice(0, 2);
      click('[data-panel=map]');
      panel('map');
      click('[data-panel=map]'); click('#tabs button:nth-child(2)');
      click('[data-act=route][data-arg="4"]');panel('route');
      click('#cluesBtn');
      panel('clues');
      click('#more');
      panel('more');
      click('[data-panel=journal]');
      panel('logs');
      click('[data-panel=inventory]');
      panel('bag');
      function visit(x) {
        s.townX = x;
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }));
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'e' }));
      }
      visit(408);
      panel('store');
      d.setScene('camp');
      click('#actionBtns button:nth-child(4)');
      panel('rescue');
      s.post={due:Math.floor(Willow.now(s))+95};
      d.walkTo(380,1080);
      click('#actionBtns button:first-child');
      panel('cart');
      s.post.choiceDay=s.day;
      s.post.helped=true;
      d.walkTo(740,440);
      click('#actionBtns button:first-child');
      panel('mill');
      delete s.post;
      s.x=380;
      s.y=1440;
      d.setScene('town');
      for (const x of [592, 837, 1010, 1127, 1208, 671]) {
        visit(x);
        panel('facility ' + x);
      }
      document.documentElement.style.fontSize = '20px';
      visit(408);
      panel('large store');
      click('#helpBtn');
      panel('large help');
      document.documentElement.style.fontSize = '';
      visit(180);
      panel('closed saloon');
      s.minute = 16 * 60;
      visit(180);
      click('[data-act=poker]');
      verify('poker');
      click('[data-act=toggle]');
      verify('selected');
      click('[data-act=draw]');
      verify('bet');
      click('[data-act=check]');
      panel('results');
      s.combat = { kind: 'bandit', hp: 3, shots: 0, clock: 0, foeX: 850 };
      for (const scene of ['world', 'camp', 'river', 'combat', 'treasure', 'ending']) {
        d.setScene(scene);
        verify(scene);
      }
      s.combat = null;
      for (const place of Frontier.sites) {
        d.walkTo(place.x,place.y);
        click('#actionBtns button:first-child');
        if(d.scene()!=='outpost')bad.push(['site',place.id]);
        verify(place.name);
      }
      for(const type of Frontier.types){
        d.enterCave(s.caves.find(c=>Frontier.kind(s.seed,c.id)===type.id).id);
        verify(type.name);
      }
      d.setScene('town');
      s.townX = 624;
      return bad;
    });
    if (issues.length) errors.push([width, ...issues]);
    console.log(width, JSON.stringify(issues.slice(0, 4)), fails);
  }
  // Isolated cave setup. Movement and mining then use real button and canvas coordinates.
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.evaluate(() => {
    GoldfieldDebug.newGame();
    GoldfieldDebug.state().townX=408;
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'e'}));
    for(const kind of ['pick','lantern'])document.querySelector('[data-arg='+kind+']').click();
    document.getElementById('modalClose').click();
    const s=GoldfieldDebug.state();
    GoldfieldDebug.enterCave(s.caves.find(c=>Frontier.layout(s,c.id,0,false).id===0).id);
  });
  await p.waitForTimeout(300);
  const r = await p.locator('#game').boundingBox();
  await p.mouse.click(r.x + (r.width * 325) / 1280, r.y + (r.height * 490) / 720);
  await p.waitForTimeout(120);
  const x = await p.evaluate(() => GoldfieldDebug.state().caveX);
  assert.ok(x > 150 && x < 325);
  await p.waitForSelector('#timing:visible', { timeout: 5000 });
  await p.waitForTimeout(2100);
  await shot('mine', 1366);
  for (let i = 0; i < 5; i++) await p.click('#actionBtns button:first-child');
  assert.ok(await p.evaluate(() => GoldfieldDebug.state().caves[GoldfieldDebug.state().curCave].broken['0-325']));
  await p.click('#actionBtns button:nth-child(2)');
  await p.waitForFunction(() => GoldfieldDebug.state().caveLevel === 1, null, { timeout: 9000 });
  await p.close();
}
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    await screens(b);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
