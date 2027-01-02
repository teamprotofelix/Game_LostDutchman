const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const errors = [];
    p.on('pageerror', (e) => {
      console.log(e);
      errors.push(e.message);
    });
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await p.addInitScript(() => {
      let now = 0,
        cb;
      window.requestAnimationFrame = (f) => (cb = f);
      window.tick = (n = 1) => {
        while (n-- > 0) cb((now += 69));
      };
      window.click = (q) => {
        const el = document.querySelector(q);
        if (!el || el.disabled) throw Error(q + ' not usable');
        el.click();
        tick(2);
      };
    });
    await p.goto(process.argv[2]);
    const shot = async (name) => {
      if (process.env.CAPTURE) {
        await p.waitForTimeout(200);
        await p.evaluate(() => tick());
        await p.screenshot({ path: 'docs/pr05/' + name + '.jpg', quality: 90 });
      }
    };
    for (let i = 0; i < 6; i++) {
      await p.evaluate((i) => {
        const d = GoldfieldDebug;
        tick();
        d.newGame();
        const s = d.state();
        s.townX = 408;
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }));
        for (const k of ['pick', 'lantern', 'rope', 'shovel']) click('[data-arg=' + k + ']');
        click('#modalClose');
        const c = s.caves.find((c) => Frontier.kind(s.seed, c.id) === i);
        s.special = c.id;
        d.walkTo(c.x, c.y);
        d.enterCave(c.id);
        tick(2);
        // Work one vein on the entrance side before taking the first passage.
        s.caveX = Frontier.layout(s).nodes[0];
        click('#actionBtns button:first-child');
        for (let n = 0; n < 5; n++) click('#actionBtns button:first-child');
        if (!s.caves[s.curCave].broken['0-' + s.caveX]) throw Error('mine failed ' + i);
      }, i);
      await p.reload();
      await p.evaluate(() => {
        click('#continueBtn');
        const s = GoldfieldDebug.state();
        if (!s.caves[s.curCave].broken['0-' + s.caveX]) throw Error('ore regenerated');
      });
      if (i === 2) {
        await p.evaluate(() => {
          GoldfieldDebug.state().caveX = 455;
          tick();
        });
        await shot('mobile-flooded');
      }
      for (let level = 0; level < 3; level++) {
        await p.evaluate(
          ({ level, i }) => {
            const s = GoldfieldDebug.state();
            if (s.caveLevel !== level) throw Error('floor mismatch ' + s.caveLevel);
            const down = () => {
              click('#actionBtns button:nth-child(2)');
              tick(99);
            };
            down();
            if (i) {
              click(level === 0 ? '[data-act=bypass]' : '[data-act=brace]');
              tick(105);
              if (i === 1) down();
            }
          },
          { level, i },
        );
      }
      const result = await p.evaluate(() => {
        const s = GoldfieldDebug.state();
        return [s.scene, s.caves[s.curCave].braces || 0];
      });
      assert.deepEqual(result, ['treasure', i === 0 ? 0 : 6]);
      await p.evaluate(() => click('#actionBtns button:first-child'));
      assert.ok(await p.evaluate(() => GoldfieldDebug.state().found));
      console.log('mine', i, 'ore, bypass, reinforcement, discovery passed');
    }
    await p.evaluate(() => {
      const d = GoldfieldDebug;
      d.newGame();
      d.walkTo(2410, 960);
      click('#actionBtns button:first-child');
    });
    await p.waitForTimeout(2600);
    await shot('mobile-salt');
    const v1 = require('./v1.json');
    v1.caves[1].visited = true;
    v1.caves[1].broken['0-325'] = true;
    await p.evaluate((s) => {
      localStorage.clear();
      localStorage.goldfield_remastered_v1 = JSON.stringify(s);
    }, v1);
    await p.reload();
    const legacy = await p.evaluate(() => {
      click('#continueBtn');
      GoldfieldDebug.enterCave(1);
      const s = GoldfieldDebug.state();
      return [
        Frontier.layout(s).nodes,
        s.caves[1].visited,
        s.caves[1].broken['0-325'],
        JSON.parse(localStorage.goldfield_remastered_v1),
      ];
    });
    assert.deepEqual(legacy, [[325, 545, 770], true, true, v1]);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
