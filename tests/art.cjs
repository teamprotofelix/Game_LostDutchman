const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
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
      window.tick = (n = 2) => {
        while (n--) frame((now += 50));
      };
      window.press = (q) => {
        const btn = document.querySelector(q);
        if (!btn || btn.disabled) throw Error(q);
        btn.click();
        tick();
      };
    });
    await p.goto(process.argv[2]);
    const shot = async (key) => {
      await p.waitForTimeout(160);
      await p.evaluate(() => tick());
      if (process.env.CAPTURE)
        await p.screenshot({ path: 'docs/pr07/' + key + '.jpg', quality: 90 });
    };
    await p.evaluate(async () => {
      for (const [name, w, h, n] of [
        ['actors', 256, 200, 48],
        ['fixtures', 320, 320, 6],
        ['trail-walk', 128, 160, 32],
      ]) {
        const img = new Image();
        img.src = 'assets/' + name + '.webp';
        await img.decode();
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true }),
          cols = img.width / w;
        if ((cols * img.height) / h !== n) throw Error('bad grid ' + name);
        for (let i = 0; i < n; i++) {
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, w * (i % cols), h * Math.floor(i / cols), w, h, 0, 0, w, h);
          const rgba = ctx.getImageData(0, 0, w, h).data;
          let bottom = 0,
            edge = 0;
          for (let j = 0; j < w * h; j++) {
            const a = rgba[j * 4 + 3],
              x = j % w,
              y = Math.floor(j / w);
            if (a > 128) bottom = y;
            if (x === 0 || x === w - 1 || y === 0 || y === h - 1) edge = Math.max(a, edge);
          }
          if (!bottom || edge > 0)
            throw Error(name + ' cell ' + i + ' alpha ' + edge + ' bottom ' + bottom);
          if (name === 'actors' && (i < 24 || i >= 40) && Math.abs(bottom - 189) > 4)
            throw Error('feet ' + i + ' ' + bottom);
        }
      }
      tick();
      GoldfieldDebug.newGame();
      tick();
    });
    for (const [m, key] of [
      [650, 'town'],
      [1145, 'dusk'],
      [1300, 'night'],
    ]) {
      await p.evaluate((m) => {
        GoldfieldDebug.state().minute = m;
        tick();
      }, m);
      await shot(key);
    }
    for (const [x, key] of [
      [354, 'store'],
      [805, 'bank'],
      [986, 'assay'],
      [1207, 'clinic'],
    ]) {
      await p.evaluate((x) => {
        const s = GoldfieldDebug.state();
        s.minute = 600;
        s.townX = x;
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }));
        press('[data-act=look]');
      }, x);
      await shot(key);
      await p.evaluate(() => press('#actionBtns button:nth-child(2)'));
    }
    await p.evaluate(() => {
      const d = GoldfieldDebug,
        s = d.state();
      s.townX = 551;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }));
      press('[data-act=buyBurro]');
      press('#modalClose');
      press('[data-panel=inventory]');
      for (const kind of ['canteen', 'ration', 'pan', 'matches']) {
        press('[data-bag=pack] [data-kind=' + kind + ']');
        press('[data-do=max]');
        press('[data-do=move]');
      }
      press('#modalClose');
      tick(12);
    });
    await shot('loading');
    await p.evaluate(() => {
      tick(30);
      GoldfieldDebug.setScene('camp');
    });
    await shot('pack');
    await p.evaluate(() => {
      const d = GoldfieldDebug,
        s = d.state();
      s.combat = { kind: 'scorpion', hp: 2, shots: 0, clock: 0, foeX: 850 };
      d.setScene('combat');
    });
    await shot('scorpion');
    await p.evaluate(() => {
      const d = GoldfieldDebug,
        s = d.state();
      s.combat = null;
      s.flags.heatWave = true;
      d.walkTo(1110, 1170);
      press('#more');
      const btn = [...document.querySelectorAll('#modalContent button')].find(
        (b) => b.textContent === '효과 축소',
      );
      btn.click();
      press('#more');
      const restore = [...document.querySelectorAll('#modalContent button')].find(
        (b) => b.textContent === '효과 복원',
      );
      restore.click();
    });
    await shot('desert');
    await p.evaluate(() => {
      const d = GoldfieldDebug,
        s = d.state();
      s.flags.heatWave = false;
      d.setScene('town');
      s.townX = 354;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }));
      press('[data-arg=lantern]');
      press('[data-arg=pick]');
      press('#modalClose');
    });
    for (let i = 0; i < 6; i++) {
      await p.evaluate((i) => {
        const d = GoldfieldDebug,
          s = d.state(),
          c = s.caves.find((c) => Frontier.kind(s.seed, c.id) === i);
        d.enterCave(c.id);
        s.caveX = Frontier.layout(s).gate ? Frontier.layout(s).gate - 112 : 420;
      }, i);
      await shot('mine-' + i);
    }
    if (process.env.CAPTURE) {
      await p.evaluate(() => {
        GoldfieldDebug.newGame();
        tick();
      });
      for (const [width, height] of [
        [360, 640],
        [390, 844],
        [844, 390],
        [768, 1024],
        [1024, 768],
        [1920, 1080],
      ]) {
        await p.setViewportSize({ width, height });
        await shot('town-' + width);
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      '86 atlas cells, foot anchors, four rooms, loading, scorpion, effects toggle and six cave props passed',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
