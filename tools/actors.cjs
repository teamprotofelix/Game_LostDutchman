// Offline transparent animation atlas. Origin 128,190. Bodies and cargo share the same saddle pivot.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    const page = await b.newPage();
    const data = await page.evaluate(() => {
      const out = document.createElement('canvas');
      out.width = 2048;
      out.height = 1200;
      const c = out.getContext('2d'),
        ink = '#291b23',
        chestnut = '#935334',
        copper = '#d39154',
        light = '#ffd187';
      function line(col, w, ...xy) {
        c.beginPath();
        c.strokeStyle = col;
        c.lineWidth = w;
        c.lineJoin = c.lineCap = 'round';
        for (let n = 0; n < xy.length; n += 2) c.lineTo(xy[n], xy[n + 1]);
        c.stroke();
      }
      function oval(col, x, y, w, h, a = 0, border = 0) {
        c.beginPath();
        c.ellipse(x, y, w, h, a, 0, Math.PI * 2);
        c.fillStyle = col;
        c.fill();
        if (border) {
          c.lineWidth = border;
          c.strokeStyle = ink;
          c.stroke();
        }
      }
      function bar(col, w, ...xy) {
        line(ink, w + 6, ...xy);
        line(col, w, ...xy);
      }
      for (let row = 0; row < 6; row++)
        for (let i = 0; i < 8; i++) {
          const phase = (i * Math.PI) / 4,
            v = Math.sin(phase),
            u = Math.cos(phase);
          c.save();
          c.translate(128 + i * 256, 190 + row * 200);
          if (row < 3) {
            const walking = row === 0,
              dip = row === 2 ? (1 - u) * 0.5 : 0;
            const bounce = walking ? -3 * v * v : 0;
            function leg(side, front) {
              const p = phase + (side < 0 ? Math.PI : 0) + (front ? Math.PI / 2 : 0);
              const x = front ? 26 : -49,
                off = walking ? Math.sin(p) * 15 : side * 5;
              const y = -6 - (walking ? Math.max(0, Math.cos(p)) * 14 : 0) - (side < 0 ? 2 : 0);
              bar(
                side < 0 ? '#634032' : '#a6764c',
                10,
                x,
                -71 + bounce,
                x + off * 0.4 + (front ? 3 : -7),
                -35,
                x + off,
                y - 5,
              );
              line('#f3ceb0', 8, x + off - 1, y - 14, x + off, y - 6);
              line(ink, 9, x + off - 1, y, x + off + 5, y);
            }
            leg(-1, true);
            leg(-1, false);
            c.save();
            c.translate(0, bounce);
            line(ink, 6, -60, -85, -76, -69, -80 + v * 10, -42);
            oval('#3b2625', -80 + v * 10, -39, 6, 14, -v * 0.3);
            oval('#86543b', -12, -74, 56, 29, 0, 4);
            oval('#b67f53', -16, -77, 48, 23);
            oval('#ead0a0', -9, -60, 34, 10);
            c.restore();
            leg(1, false);
            leg(1, true);
            c.translate(0, bounce);
            oval('#b37b50', -48, -76, 19, 21);
            oval('#bd8956', 24, -75, 17, 20);
            c.translate(29, -84);
            c.rotate(-0.06 + v * 0.035 + dip * 1.32);
            bar('#a46c44', 29, 0, 10, 21, -24, 32, -27);
            line(ink, 6, -5, -9, 14, -39, 32, -44);
            c.translate(32, -28);
            for (const k of [-1, 1]) {
              const a = -0.32 + k * 0.28 + 0.1 * u;
              oval('#b58051', k * 6 - 6, -26, 7, 23, a, 3);
              oval('#653e34', k * 6 - 6, -27, 3, 17, a);
            }
            oval('#c28a56', 7, 4, 19, 24, -0.66, 3);
            oval('#f5d7aa', 22, 19, 14, 11, 0.44, 3);
            oval(ink, 27, 17, 3, 2);
            oval(ink, 7, 0, 4, 5);
            oval('white', 8, -1, 1.6, 1.6);
            line('#723220', 4, -9, -14, 1, 17, 17, 7);
            line('#dfac53', 3, -3, 11, 0, 14, 3, 10);
          } else if (row === 3) {
            const load = i % 3;
            bar('#225d60', 32, -45, -87, 16, -87);
            line('#f9ba65', 4, -55, -76, 25, -76);
            bar('#914324', 16, -39, -100, 14, -100);
            line('#55332a', 5, -35, -97, -32, -53, 2, -52, 7, -97);
            if (load) {
              bar('#ab6433', 22, -34, -78, -6, -78);
              line('#edaf63', 7, -40, -82, 0, -82);
              line('#593226', 5, -22, -88, -22, -67);
              oval('#ffcd75', -22, -75, 4, 4, 0, 2);
              bar('#639093', 12, -41, -112, 7, -112);
              if (load === 2) {
                bar('#b36c33', 18, -42, -130, -2, -130);
                line(light, 4, -50, -136, 4, -136);
              }
              for (const x of [-34, -10]) line('#f4d18d', 4, x, load === 2 ? -141 : -119, x, -103);
            }
          } else if (row === 4) {
            // Scorpion. Eight legs, two independently moving pincers and segmented, curved tail.
            c.translate(0, -55);
            for (const k of [-1, 1]) {
              for (let n = 0; n < 4; n++) {
                const x = n * 16 - 28;
                bar('#975028', 5, x, 0, x + 5, k * 22, x + 10 + (n - 1) * 6 + v * k * 4, k * 34);
              }
              bar('#974724', 9, -30, 0, -46, k * 30, -65, k * (31 + 6 * v));
              oval('#b85024', -76, k * (31 + 6 * v), 18, 10, k * 0.4, 3);
              line('#d77231', 6, -84, k * (35 + 6 * v), -100, k * (26 + 6 * v));
              line('#853422', 5, -84, k * (26 + 6 * v), -97, k * (20 + 6 * v));
            }
            oval('#462129', -2, 0, 50, 19, 0, 3);
            for (let n = 0; n < 6; n++) oval('#783323', -32 + n * 13, 0, 10, 17 - n, 0, 2);
            for (let n = 0; n < 9; n++) {
              const a = n * 0.41;
              oval(
                '#a44b21',
                38 + 41 * Math.sin(a) + u * n * 0.7,
                -36 + 36 * Math.cos(a) + v * n * 0.85,
                11,
                9,
                -a,
                3,
              );
              oval(
                '#ef9740',
                36 + 41 * Math.sin(a) + u * n * 0.7,
                -41 + 36 * Math.cos(a) + v * n * 0.85,
                5,
                2,
                -a,
              );
            }
            line(ink, 7, 32 + 6 * u, -70 + v * 7, 17 + 6 * u, -63 + v * 7, 13 + 6 * u, -51 + v * 7);
            for (let k of [-1, 1]) oval(light, -37, k * 6, 3, 3);
          } else {
            // Porter hoists a wooden sample chest. The hand and grip use the same coordinates.
            const lift = (1 - u) * 0.5,
              x = 19 + 36 * lift,
              y = -33 - 83 * lift;
            for (const k of [-1, 1])
              bar('#384153', 13, 0, -50, k * 11 + 12 * (1 - lift), -29, k * 14, -9);
            for (const k of [-1, 1]) line('#4b291d', 12, k * 14, -7, k * 14 + 9, -7);
            const a = 1 - lift,
              h = 17 * a - 11,
              top = -85 + 28 * a;
            bar('#a45a35', 34, 0, -51, h, top);
            line('#bf3525', 8, h - 15, top - 10, h + 13, top - 3);
            oval('#693821', h + 3, top - 29, 21, 24, 0, 3);
            oval('#e4a572', h + 12, top - 31, 15, 13);
            oval(ink, h + 18, top - 33, 2, 4);
            bar('#874521', 29, h, top - 48, h, top - 55);
            oval(copper, h, top - 42, 36, 7, 0, 3);
            bar('#bd733d', 29, x - 13, y, x + 13, y);
            for (const k of [-1, 1]) line(light, 4, x + k * 12, y - 15, x + k * 12, y + 15);
            bar('#ad6234', 11, h - 10, top, h - 6, y + 13, x - 18, y);
            oval('#f0bc79', x - 18, y, 8, 8, 0, 2);
          }
          c.restore();
        }
      return out.toDataURL('image/webp', 0.96).split(',')[1];
    });
    require('fs').writeFileSync('assets/actors.webp', Buffer.from(data, 'base64'));
  } finally {
    await b.close();
  }
})();
