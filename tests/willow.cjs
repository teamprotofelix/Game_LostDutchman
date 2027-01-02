const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    for (const repair of [true, false]) {
      const p = await b.newPage({
        viewport: repair ? { width: 1366, height: 768 } : { width: 390, height: 844 },
        hasTouch: !repair,
      });
      p.setDefaultTimeout(15000);
      const errors = [];
      p.on('pageerror', (e) => {
        console.log(String(e));
        errors.push(e.message);
      });
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      p.on('response', (r) => {
        if (!r.ok() && r.status() !== 304) errors.push([r.url(), r.status()]);
      });
      const click = (selector) => (repair ? p.click(selector) : p.tap(selector));
      const act = (id) => click('[data-act=' + id + ']');
      const state = () => p.evaluate(() => GoldfieldDebug.state());
      const shot = async (name) => {
        if (process.env.CAPTURE) {
          await p.waitForTimeout(250);
          await p.screenshot({ path: 'docs/pr04/' + name + '.jpg', quality: 90 });
        }
      };
      await p.goto(process.argv[2]);
      await click('#startBtn');
      const visit = async (x) => {
        await p.evaluate((x) => {
          GoldfieldDebug.state().townX = x;
        }, x);
        await p.keyboard.press('e');
      };
      await visit(592);
      await act('buyBurro');
      await click('#modalClose');
      await visit(671);
      await act('post');
      await shot(repair ? 'plan' : 'mobile-plan');
      await act('depart');
      await p.waitForSelector('[data-act=repair]');
      await shot(repair ? 'choice' : 'mobile-choice');
      await act(repair ? 'repair' : 'pass');
      await act('depart');
      await p.waitForFunction(() => GoldfieldDebug.state().y < 900);
      await shot(repair ? 'trail' : 'mobile-trail');
      await p.waitForSelector('[data-act=water]');
      const paid = repair ? 10 : 35;
      assert.deepEqual([(await state()).cash, (await state()).post.paid], [130 + paid, paid]);
      await shot(repair ? 'delivery' : 'mobile-delivery');
      await act('water');
      await p.waitForFunction(() => GoldfieldDebug.scene() === 'river');
      await shot(repair ? 'willow' : 'mobile-river');
      await p.reload();
      await click('#continueBtn');
      assert.equal((await state()).post.paid, paid);
      if (repair) {
        for (const [time, name] of [
          [1140, 'sunset'],
          [1290, 'night'],
        ]) {
          await p.evaluate((t) => {
            GoldfieldDebug.state().minute = t;
          }, time);
          await shot(name);
        }
      }
      await click('#actionBtns button:nth-child(4)');
      // Isolate the following day's stock and shop from the travel clock.
      await p.evaluate(() => {
        const d = GoldfieldDebug,
          s = d.state();
        s.minute = 1439;
        d.setScene('camp');
      });
      await click('#actionBtns button:first-child');
      await click('#actionBtns button:nth-child(2)');
      await click('#actionBtns button:nth-child(4)');
      await act('rescue');
      assert.equal((await state()).day, 2);
      await visit(671);
      assert.match(await p.innerText('#modalContent'), repair ? /풍년/ : /품귀/);
      assert.match(await p.textContent('[data-act=relay]'), repair ? /120분/ : /75분/);
      await shot(repair ? 'news' : 'late');
      await click('#modalClose');
      await visit(408);
      const before = (await state()).cash;
      await click('[data-act=buy][data-arg=ration]');
      assert.equal((await state()).cash, before - (repair ? 5 : 10));
      assert.deepEqual(errors, []);
      console.log(
        repair ? 'repair' : 'pass',
        'delivery, reload, camp, rescue, newspaper, market passed',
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
