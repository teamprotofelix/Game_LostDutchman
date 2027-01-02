const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    await Promise.all(
      (process.argv[3] ? [Number(process.argv[3])] : [1366, 390]).map(async (width) => {
        const p = await browser.newPage({
          viewport: { width, height: width === 390 ? 844 : 768 },
          hasTouch: width === 390,
        });
        const errors = [];
        p.on('pageerror', (e) => errors.push(e.message));
        p.on('console', (m) => {
          if (m.type() === 'error') errors.push(m.text());
        });
        await p.goto(process.argv[2]);
        await p.click('#startBtn');
        const trail = process.argv[4] === 'trail';
        if (trail) await p.click('#actionBtns button:first-child');
        const sample = await p.evaluate(async (trail) => {
          const bytes = [
            ...performance.getEntriesByType('navigation'),
            ...performance.getEntriesByType('resource'),
          ].reduce((n, r) => n + r.transferSize, 0);
          const frames = [];
          let last, start, key;
          await new Promise((resolve) => {
            function measure(t) {
              start ??= t;
              if (last) frames.push(t - last);
              last = t;
              const x = GoldfieldDebug.state().townX;
              const y = GoldfieldDebug.state().y;
              const next = trail
                ? y > 1400
                  ? 'w'
                  : y < 580
                    ? 's'
                    : key || 'w'
                : x > 1100
                  ? 'a'
                  : x < 100
                    ? 'd'
                    : key || 'd';
              if (next !== key) {
                window.dispatchEvent(new KeyboardEvent('keyup', { key: key || '' }));
                key = next;
                window.dispatchEvent(new KeyboardEvent('keydown', { key }));
              }
              if (t - start >= 60000) resolve();
              else requestAnimationFrame(measure);
            }
            requestAnimationFrame(measure);
          });
          return {
            bytes,
            fps: (frames.length * 1000) / (last - start),
            p95: frames.sort((a, b) => a - b)[Math.floor(frames.length * 0.95)],
            minute: GoldfieldDebug.state().minute,
          };
        }, trail);
        if (errors.length || sample.minute <= (trail ? 900 : 540))
          throw Error('Invalid movement sample: ' + JSON.stringify({ errors, sample }));
        console.log(browser.version(), width, sample);
      }),
    );
  } finally {
    await browser.close();
  }
})();
