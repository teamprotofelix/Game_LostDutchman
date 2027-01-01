const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const v1 = require('./v1.json');
const sizes = [
  [360, 640],
  [390, 844],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1366, 768],
  [1920, 1080],
];
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, hasTouch: true });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    p.setDefaultTimeout(5000);
    const shot = async (name) => {
      if (process.env.CAPTURE) await p.screenshot({ path: 'docs/pr03/' + name + '.jpg', quality: 90 });
    };
    const click = (q) => p.click(q);
    const act = (k) => click('[data-do=' + k + ']');
    const state = () => p.evaluate(() => GoldfieldDebug.state());
    const open = () => click('[data-panel=inventory]');
    const load = async (s) => {
      await p.evaluate((s) => {
        localStorage.clear();
        localStorage.goldfield_remastered_v1 = JSON.stringify(s);
      }, s);
      await p.reload();
      await click('#continueBtn');
    };
    await p.goto(process.argv[2]);
    const seed = {
      ...v1,
      burros: 1,
      ore: Array.from({ length: 5 }, () => ({ grade: '사금', value: 37 })),
    };
    await load(seed);
    await open();
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(220);
      const bad = await p.evaluate(() => {
        const out = [];
        for (const el of [
          document.documentElement,
          ...document.querySelectorAll('.packing .dialog,.packing .dialog *,#cargo'),
        ]) {
          if (!el.getClientRects().length || !el.clientWidth || el instanceof SVGElement) continue;
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          if (
            el.scrollHeight > el.clientHeight + 1 ||
            el.scrollWidth > el.clientWidth + 1 ||
            (el.matches('button:enabled,select') && (r.width < 44 || r.height < 44 || !el.contains(hit)))
          )
            out.push([
              el.id || el.className || el.tagName,
              el.scrollWidth - el.clientWidth,
              el.scrollHeight - el.clientHeight,
            ]);
        }
        return out;
      });
      console.log(width, bad.slice(0, 8));
      if (bad.length) errors.push([width, bad]);
      if ([360, 844, 1366].includes(width)) await shot('pack-' + width);
    }
    await p.setViewportSize({ width: 1366, height: 768 });
    await p.waitForTimeout(180);
    await click('[data-kind=ore]');
    await act('plus');
    await act('plus');
    await shot('transfer');
    await act('move');
    const moved = await state();
    assert.deepEqual(
      moved.cargo.bags.slice(0, 2).map((b) => b.items.find((i) => i.kind === 'ore').qty),
      [2, 3],
    );
    await click('#modalClose');
    await click('#actionBtns button:nth-child(4)');
    await click('[data-act=assay]');
    await act('swap');
    await click('.case:first-child [data-kind=ore]');
    await act('max');
    await act('sell');
    await shot('quote');
    assert.equal((await state()).cash, 280);
    await click('.quote [data-do=clear]');
    assert.equal((await state()).cash, 280);
    await act('sell');
    await act('confirm');
    await p.reload();
    await click('#continueBtn');
    const sold = await state();
    assert.deepEqual([sold.cash, sold.ore.length, sold.ore[0].value], [391, 2, 37]);
    await click('#actionBtns button:nth-child(4)');
    await click('[data-act=assay]');
    await act('receipts');
    await act('confirm');
    assert.deepEqual([(await state()).cash, (await state()).ore.length], [280, 5]);
    await click('#modalClose');
    await open();
    const from = p.locator('[data-kind=ration]'),
      dest = p.locator('.case:nth-child(2) .slots');
    await from.hover();
    await p.mouse.down();
    await dest.hover();
    await p.waitForSelector('.case.drop-ready');
    assert.match(await p.innerText('#cargo-msg'), /이동 후 별이/);
    assert.equal(await p.innerText('.parcel strong'), '×1');
    await shot('drag-preview');
    await p.mouse.up();
    await p.waitForTimeout(350);
    assert.equal((await state()).cargo.bags[1].items.find((i) => i.kind === 'ration').qty, 1);
    await shot('drag');
    await act('park');
    assert.equal((await state()).cargo.bags[1].place.area, 'town');
    await click('#modalClose');
    await click('[data-panel=map]');
    await p.waitForSelector('.big-map');
    await shot('map');
    await click('#modalClose');
    await open();
    await act('park');
    await click('#modalClose');
    await p.setViewportSize({ width: 360, height: 640 });
    await p.tap('[data-panel=inventory]');
    await p.tap('[data-kind=canteen]');
    await p.tap('[data-do=move]');
    await p.tap('[data-do=swap]');
    await p.tap('[data-kind=canteen]');
    await p.tap('[data-do=use]');
    assert.deepEqual([(await state()).fullCanteen, (await state()).inv.canteen], [1, 2]);
    await shot('touch');
    await p.tap('#modalClose');
    await p.tap('#actionBtns button:nth-child(4)');
    await p.tap('[data-act=assay]');
    await p.tap('[data-kind=ore]');
    await p.tap('[data-do=sell]');
    await shot('touch-sale');
    await p.tap('.quote [data-do=clear]');
    await p.tap('#back');
    await p.tap('#modalClose');
    await open();
    await p.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('quota', 'QuotaExceededError');
      };
    });
    const beforeFailure = await state();
    await click('[data-kind=ore]');
    await act('move');
    assert.deepEqual((await state()).cargo, beforeFailure.cargo);
    assert.match(await p.innerText('#cargo-msg'), /저장 실패/);
    await shot('failure');
    await p.setViewportSize({ width: 1366, height: 768 });
    await load({ ...seed, burros: 0, inv: { ...seed.inv, ration: 50 } });
    await p.waitForSelector('#modal:not([hidden])');
    assert.match(await p.innerText('#panelTitle'), /맡긴/);
    await shot('overflow');
    await load({ ...v1, townX: 592 });
    await p.keyboard.press('e');
    await p.dblclick('[data-act=buyBurro]');
    assert.deepEqual([(await state()).cash, (await state()).burros], [130, 1]);
    await click('[data-act=bags]');
    await act('swap');
    await act('release');
    await click('.quote [data-do=clear]');
    assert.equal((await state()).cash, 130);
    await act('release');
    await act('confirm');
    assert.deepEqual([(await state()).cash, (await state()).burros], [205, 0]);
    assert.deepEqual(errors, []);
    console.log('move, confirmation, sale, reload, buyback, drag, migration passed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
