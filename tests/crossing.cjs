const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const click = (q) => p.click(q);
    const shot = async (name) => {
      if (process.env.CAPTURE) await p.screenshot({ path: 'docs/pr04/' + name + '.jpg', quality: 88 });
    };
    await p.goto(process.argv[2]);
    await click('#startBtn');
    const frameCount = await p.evaluate(async () => {
      const img = new Image();
      img.src = 'assets/trail-walk.webp';
      await img.decode();
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 160;
      const ctx = c.getContext('2d', { willReadFrequently: true }),
        poses = new Set();
      for (let i = 0; i < 32; i++) {
        ctx.clearRect(0, 0, 128, 160);
        ctx.drawImage(img, 128 * (i % 8), 160 * Math.floor(i / 8), 128, 160, 0, 0, 128, 160);
        const data = ctx.getImageData(0, 0, 128, 160).data;
        for (let j = 3; j < data.length; j += 4) {
          const x = (j >> 2) % 128,
            y = Math.floor(j / 512);
          if (data[j] && (x === 0 || x === 127 || y === 0 || y === 159))
            throw Error('sprite touches frame ' + i);
        }
        poses.add(c.toDataURL());
      }
      return poses.size;
    });
    assert.equal(frameCount, 32);
    await p.evaluate(() => {
      GoldfieldDebug.walkTo(380, 887);
      Object.assign(GoldfieldDebug.state(), { day: 2, minute: 1439 });
    });
    const choose = async (n) => {
      await click('[data-panel=map]');
      await click('#tabs button:nth-child(2)');
      await click('[data-act=route][data-arg="' + n + '"]');
    };
    await choose(5);
    await click('[data-act=depart]');
    await p.waitForSelector('[data-act=detour]');
    await shot('flood');
    await click('[data-act=detour]');
    await p.waitForFunction(() => GoldfieldDebug.state().x > 500);
    await click('#cancelMove');
    const before = await p.evaluate(() => GoldfieldDebug.state().x);
    await p.waitForTimeout(350);
    assert.equal(await p.evaluate(() => GoldfieldDebug.state().x), before);
    await choose(5);
    await shot('detour');
    await click('[data-act=depart]');
    await p.waitForFunction(() => GoldfieldDebug.scene() === 'river');
    assert.equal(await p.evaluate(() => GoldfieldDebug.state().day), 3);
    assert.deepEqual(errors, []);
    console.log('32 poses, high water, detour, cancel, map arrival passed');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
