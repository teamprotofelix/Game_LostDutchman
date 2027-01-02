const assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.on('response', (r) => {
      if (!r.ok() && r.status() !== 304) errors.push(r.url());
    });
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await p.addInitScript(() => {
      let frame,
        now = 0;
      window.requestAnimationFrame = (f) => (frame = f);
      window.tick = (n = 1) => {
        while (n--) frame((now += 65));
      };
      window.press = (q) => {
        const button = document.querySelector(q);
        if (!button || button.disabled) throw Error(q + ' unavailable');
        button.click();
        tick(2);
      };
    });
    await p.goto(process.argv[2]);
    const tick = (n) => p.evaluate((n) => tick(n), n);
    const click = (q) => p.evaluate((q) => press(q), q);
    const action = (n) => click('#actionBtns button:nth-child(' + n + ')');
    const shot = async (name) => {
      await p.waitForTimeout(180);
      await tick(2);
      if (process.env.CAPTURE) await p.screenshot({ path: 'docs/pr05/' + name + '.jpg', quality: 89 });
    };
    const state = () => p.evaluate(() => GoldfieldDebug.state());
    await p.evaluate(() => {
      tick();
      const d = GoldfieldDebug;
      d.newGame();
      d.state().townX = 408;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }));
      for (const k of ['pick', 'lantern', 'rope', 'shovel']) press('[data-arg=' + k + ']');
      press('#modalClose');
    });
    await click('[data-panel=map]');
    await shot('map');
    await click('#modalClose');
    for (const [id, name] of [
      [6, 'canyon'],
      [10, 'salt'],
      [14, 'needle'],
    ]) {
      await p.evaluate((id) => {
        const site = Frontier.sites.find((p) => p.id === id);
        GoldfieldDebug.walkTo(site.x, site.y);
        tick();
      }, id);
      await action(1);
      await shot(name);
      assert.equal((await state()).site, id);
      await action(1);
      assert.ok((await state()).water > 99);
      await p.reload();
      await click('#continueBtn');
      assert.equal((await state()).scene, 'outpost');
      await action(3);
      await click('[data-act=depart]');
      await tick(380);
      assert.equal((await state()).scene, 'town');
    }
    assert.deepEqual((await state()).landmarks, [6, 10, 14]);
    for (let i = 0; i < 6; i++) {
      await p.evaluate((i) => {
        const d = GoldfieldDebug,
          s = d.state(),
          c = s.caves.find((c) => Frontier.kind(s.seed, c.id) === i && s.special !== c.id);
        s.minute = 655;
        s.water = 100;
        s.energy = 100;
        s.hunger = 100;
        d.walkTo(c.x, c.y);
        d.enterCave(c.id);
        tick(2);
      }, i);
      await shot('shaft-' + i);
      await action(2);
      await tick(112);
      if (i > 0) {
        if (i === 2) await shot('drain');
        await click('[data-act=brace]');
        await tick(105);
        if (i === 1) {
          assert.ok((await state()).crosscut);
          await action(2);
          await tick(100);
        }
      }
      const s = await state();
      assert.equal(s.caveLevel, 1, 'descent ' + i);
      await p.reload();
      await click('#continueBtn');
      const restored = await state();
      assert.equal(restored.caveLevel, 1);
      if (i) assert.equal(restored.caves[s.curCave].braces, 1);
      await action(3);
      assert.equal((await state()).scene, 'world');
      console.log(i, 'descent, reload and exit passed');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
