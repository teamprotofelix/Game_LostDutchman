const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    await Promise.all(
      [1366, 390].map(async (width) => {
        const p = await browser.newPage({
          viewport: { width, height: width === 390 ? 844 : 768 },
          hasTouch: width === 390,
        });
        p.on("pageerror", console.error);
        await p.goto(process.argv[2]);
        await p.click("#startBtn");
        console.log(
          browser.version(),
          width,
          await p.evaluate(async () => {
            const bytes = [
              ...performance.getEntriesByType("navigation"),
              ...performance.getEntriesByType("resource"),
            ].reduce((n, r) => n + r.transferSize, 0);
            const frames = [];
            let last, start, key;
            await new Promise((resolve) => {
              function measure(t) {
                start ??= t;
                if (last) frames.push(t - last);
                last = t;
                const x = GoldfieldDebug.state().townX;
                const next = x > 1100 ? "a" : x < 100 ? "d" : key || "d";
                if (next !== key) {
                  window.dispatchEvent(
                    new KeyboardEvent("keyup", { key: key || "" }),
                  );
                  key = next;
                  window.dispatchEvent(new KeyboardEvent("keydown", { key }));
                }
                if (t - start >= 60000) resolve();
                else requestAnimationFrame(measure);
              }
              requestAnimationFrame(measure);
            });
            return {
              bytes,
              fps: (frames.length * 1000) / (last - start),
              p95: frames.sort((a, b) => a - b)[
                Math.floor(frames.length * 0.95)
              ],
              minute: GoldfieldDebug.state().minute,
            };
          }),
        );
      }),
    );
  } finally {
    await browser.close();
  }
})();
