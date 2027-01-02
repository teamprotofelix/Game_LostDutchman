const { chromium } = require('playwright');
const assert = require('node:assert/strict');
async function test(browser, touch) {
  const width = touch ? 390 : 1366;
  const p = await browser.newPage({
    viewport: { width, height: touch ? 844 : 768 },
    hasTouch: touch,
    isMobile: touch,
  });
  p.setDefaultTimeout(9000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const shot = async (name) => {
    if (process.env.CAPTURE)
      await p.screenshot({ path: 'docs/pr02/' + name + '-' + width + '.jpg', quality: 88 });
  };
  const click = async (q) => (touch ? p.tap(q) : p.click(q));
  const point = (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
  const stage = async (x, y) => {
    const r = await p.locator('#game').boundingBox();
    return point(r.x + (r.width * x) / 1280, r.y + (r.height * y) / 720);
  };
  const scene = () => p.evaluate(() => GoldfieldDebug.scene());
  const waitStop = () => p.waitForFunction(() => document.querySelector('#cancelMove').disabled);
  await p.goto(process.argv[2]);
  await click('#startBtn');
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    // The camera can move between boundingBox() and the dispatched tap.
    document.querySelector('#game').addEventListener('pointerup', (e) => {
      const r = e.target.getBoundingClientRect();
      window.requestedX = ((e.clientX - r.left) * 1280) / r.width;
    });
  });
  const start = await p.evaluate(() => GoldfieldDebug.state().townX);
  if (!touch) {
    await click('#fold');
    await p.waitForTimeout(100);
    const r = await p.locator('#stage').boundingBox();
    await p.mouse.move(r.x + 120, r.y + 120);
    await p.mouse.down();
    await p.evaluate(() =>
      document.querySelector('#game').dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 })),
    );
    await p.mouse.up();
    assert.ok(await p.isDisabled('#cancelMove'));
    await p.mouse.down();
    await p.mouse.move(r.x + 180, r.y + 120);
    await p.mouse.up();
    await p.waitForTimeout(140);
    assert.equal(await p.evaluate(() => GoldfieldDebug.state().townX), start);
    await click('#fold');
    await p.waitForTimeout(100);
    await stage(630, 318);
    await p.waitForSelector('#modal:not([hidden])');
    assert.equal(await p.textContent('#panelTitle'), '어디로 갈까요?');
    await click('#modalClose');
  }
  await stage(465, 610);
  await p.waitForFunction(x => GoldfieldDebug.state().townX < x, start);
  const mid = await p.evaluate(() => GoldfieldDebug.state().townX);
  assert.ok(mid > 465 && mid < start);
  await click('#cancelMove');
  const stopped = await p.evaluate(() => GoldfieldDebug.state().townX);
  await p.waitForTimeout(150);
  assert.equal(await p.evaluate(() => GoldfieldDebug.state().townX), stopped);
  await stage(408, 315);
  await stage(620, 590);
  await waitStop();
  assert.equal(await scene(), 'town');
  const requested = await p.evaluate(() => window.requestedX);
  assert.ok(requested > stopped);
  assert.ok(Math.abs((await p.evaluate(() => GoldfieldDebug.state().townX)) - requested) < 1.1);
  if (touch) await click('#actionBtns button:nth-child(2)');
  else await stage(408, 315);
  await p.waitForSelector('[data-arg=ration]');
  await shot('store');
  const buy = '[data-act=buy][data-arg=ration]';
  await click(buy);
  assert.deepEqual(
    await p.evaluate(() => [GoldfieldDebug.state().inv.ration, GoldfieldDebug.state().cash]),
    [4, 273],
  );
  if (touch) {
    await click('#nextPage');
    const first = await p.locator('.page:visible [data-act=buy]').first().getAttribute('data-arg');
    await p.setViewportSize({ width: 844, height: 390 });
    await p.waitForTimeout(250);
    assert.ok(await p.locator('[data-arg=' + first + ']').isVisible());
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(250);
    await shot('store-rotated');
  }
  await click('#modalClose');
  await click('#actionBtns button:first-child');
  assert.equal(await scene(), 'world');
  await p.waitForTimeout(250);
  let cash = 273;
  for (let i = 0; i < 10; i++) {
    const here = await scene();
    if (here === 'river') break;
    if (here === 'combat') {
      if (await p.evaluate(() => GoldfieldDebug.state().combat.kind === 'bandit'))
        cash -= Math.ceil(cash * 0.23);
      await click('#actionBtns button:nth-child(2)');
      continue;
    }
    assert.equal(here, 'world');
    // Follow the northern trail, in steps of about 220 world units.
    await stage(640, 118);
    await waitStop();
  }
  assert.equal(await scene(), 'river');
  await p.waitForTimeout(200);
  await shot('river');
  await click('#actionBtns button:first-child');
  await p.waitForTimeout(250);
  await shot('timing');
  for (let i = 0; i < 5; i++) await click('#actionBtns button:first-child');
  await click('#saveBtn');
  await click('#saveNow');
  await click('#ledger form button');
  await p.reload();
  await click('#continueBtn');
  assert.equal(await scene(), 'river');
  assert.deepEqual(
    await p.evaluate(() => [GoldfieldDebug.state().inv.ration, GoldfieldDebug.state().cash]),
    [4, cash],
  );
  assert.deepEqual(errors, []);
  console.log(touch ? 'touch' : 'mouse', 'purchase, river, pan, reload passed');
  await p.close();
}
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    await test(b, false);
    await test(b, true);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
