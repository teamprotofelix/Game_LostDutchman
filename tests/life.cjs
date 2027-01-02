const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    for (const width of [1366, 390]) {
      const p = await b.newPage({
        viewport: { width, height: width === 390 ? 844 : 768 },
        hasTouch: width === 390,
      });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      p.on('response', (r) => {
        if (!r.ok() && r.status() !== 304) errors.push(r.url());
      });
      p.setDefaultTimeout(6000);
      const click = async (q) => {
        for (let i = 0; i < 10 && !(await p.isVisible(q)) && (await p.isEnabled('#nextPage')); i++)
          await p.locator('#nextPage').click();
        if (width === 390) await p.tap(q);
        else await p.click(q);
      };
      const act = (a) => click('[data-act="' + a + '"]');
      const close = () => click('#modalClose');
      const life = async () => {
        await click('#more');
        await act('0');
      };
      const state = () => p.evaluate(() => GoldfieldDebug.state());
      const reload = async () => {
        await p.reload();
        await click('#continueBtn');
      };
      const shot = async (name) => {
        if (!process.env.CAPTURE) return;
        await p.waitForTimeout(300);
        await p.screenshot({ path: 'docs/pr06/' + name + '-' + width + '.jpg', quality: 88 });
      };
      await p.goto(process.argv[2]);
      await click('#startBtn');
      await life();
      await act('people');
      await shot('residents');
      await click('[data-act=person][data-arg="0"]');
      await act('talk');
      assert.equal((await state()).life.rep[0], 1);
      await close();
      await p.keyboard.down('d');
      await p.waitForFunction(() => GoldfieldDebug.state().life.pending);
      await p.keyboard.up('d');
      await life();
      await act('event');
      await shot('event');
      const id = (await state()).life.pending.id;
      await act('resolve');
      await reload();
      assert.equal((await state()).life.history[id].opt, 0);
      await life();
      await act('history');
      assert.match(await p.innerText('#modalContent'), /일 ·/);
      await close();
      await click('#actionBtns button:nth-child(3)');
      await p.waitForSelector('[data-act=wait]');
      await shot('hours');
      await act('wait');
      assert.ok(await p.isVisible('[data-act=poker]'));
      await close();
      const site = async (id) =>
        p.evaluate((id) => {
          const d = GoldfieldDebug,
            s = d.state(),
            { x, y } = Frontier.sites.find((v) => v.id === id);
          Object.assign(s, {
            site: id,
            x,
            y,
            landmarks: [...new Set([...(s.landmarks || []), id])],
          });
          d.setScene('outpost');
        }, id);
      await site(13);
      await life();
      await act('inspect');
      await reload();
      assert.equal((await state()).life.well, 1);
      await site(6);
      await life();
      await shot('well');
      await act('allocate');
      await reload();
      const before = (await state()).cash;
      await life();
      await act('coach');
      assert.equal((await state()).cash, before - 6);
      assert.equal((await state()).scene, 'town');
      await site(10);
      await p.evaluate(() => {
        GoldfieldDebug.state().cash = 0;
      });
      await life();
      await act('work');
      assert.equal((await state()).cash, 12);
      await act('food');
      assert.equal((await state()).cash, 6);
      await close();
      await p.evaluate(() => GoldfieldDebug.setScene('camp'));
      const n = (await state()).inv.ration;
      await life();
      await act('cook');
      assert.equal((await state()).inv.ration, n - 1);
      await p.evaluate(() => GoldfieldDebug.enterCave(3));
      await life();
      await act('rescue');
      await act('witness');
      await shot('mine');
      await act('share');
      await reload();
      assert.equal((await state()).life.mine, 3);
      await life();
      await act('emergency');
      await act('rescue');
      assert.equal((await state()).scene, 'town');
      assert.deepEqual(errors, []);
      console.log(
        width,
        'dialogue, real movement signal, choice, hours, fare, work, purchase, cooking, rescue, partnership and persistence passed',
      );
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
