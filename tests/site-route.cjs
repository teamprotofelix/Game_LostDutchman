const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const tap = (q) => p.tap(q, { timeout: 10000 });
    await p.goto(process.argv[2]);
    await tap('#startBtn');
    for (let attempts = 0; attempts < 4; attempts++) {
      await tap('[data-panel=map]');
      await tap('#tabs button:nth-child(2)');
      const place = '[data-act=route][data-arg="6"]';
      while (!(await p.isVisible(place))) {
        assert.ok(await p.isEnabled('#nextPage'));
        await tap('#nextPage');
      }
      await tap(place);
      await tap('[data-act=depart]');
      await p.waitForFunction(() => ['outpost', 'combat'].includes(GoldfieldDebug.scene()));
      if (await p.evaluate(() => GoldfieldDebug.scene() === 'outpost')) break;
      await tap('#actionBtns button:nth-child(2)');
    }
    assert.equal(await p.evaluate(() => GoldfieldDebug.state().site), 6);
    await tap('#actionBtns button:first-child');
    assert.ok(await p.evaluate(() => GoldfieldDebug.state().water > 99));
    await p.reload();
    await tap('#continueBtn');
    assert.equal(await p.evaluate(() => GoldfieldDebug.scene()), 'outpost');
    await tap('#actionBtns button:nth-child(3)');
    await tap('[data-act=depart]');
    await p.waitForFunction(() => GoldfieldDebug.scene() === 'town');
    assert.deepEqual(errors, []);
    console.log('Touch from new game to Red Canyon, refill, reload and safe return passed');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
