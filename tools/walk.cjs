// Offline art source. Draw eight poses per direction around fixed foot anchors.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  const p = await browser.newPage();
  const data = await p.evaluate(() => {
    const sheet = document.createElement('canvas');
    sheet.width = 128 * 8;
    sheet.height = 160 * 4;
    const c = sheet.getContext('2d'),
      ink = '#281921';
    function oval(x, y, w, h, color, b = 0, a = 0) {
      c.beginPath();
      c.ellipse(x, y, w, h, a, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
      if (b) {
        c.strokeStyle = ink;
        c.lineWidth = b;
        c.stroke();
      }
    }
    function line(color, w, ...pts) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.lineJoin = c.lineCap = 'round';
      c.beginPath();
      for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
      c.stroke();
    }
    function limb(color, w, ...pts) {
      line(ink, w + 5, ...pts);
      line(color, w, ...pts);
    }
    for (let d = 0; d < 4; d++)
      for (let f = 0; f < 8; f++) {
        const side = d > 1,
          back = d === 1,
          v = Math.sin((f * Math.PI) / 4),
          u = Math.cos((f * Math.PI) / 4);
        c.save();
        c.translate(64 + 128 * f, 150 + d * 160);
        c.scale(0.94, 0.94);
        if (d === 3) c.scale(-1, 1);
        for (let k of [-1, 1]) {
          const x = side ? 20 * v * k : 11 * k,
            y = -6 - 10 * Math.max(0, k * u) + (side ? 0 : 5 * v * k);
          const knee = side ? x * 0.55 + 6 : k * 10;
          limb('#3e4352', 15, side ? 0 : k * 9, -52, knee, -29, x, y - 6);
          line('#747589', 4, knee - 3, -32, x - 3, y - 6);
          limb('#492b25', 11, x, y - 9, x, y, x + (side ? 10 : k * 4), y);
          line('#b87441', 3, x - 3, y - 10, x + 4, y - 10);
        }
        c.translate(1.6 * v, -3 * u * u);
        function arm(k) {
          const x = side ? -k * 19 * v : 27 * k;
          limb(k === -1 ? '#75402b' : '#aa6034', 13, side ? 0 : 21 * k, -84, x * 0.6, -68, x, -55);
          oval(x, -52, 7, 8, '#dba171', 2);
          line('#e4a35b', 4, x - 4, -60, x + 4, -60);
        }
        arm(-1);
        oval(0, -69, side ? 19 : 25, 30, '#864529', 4);
        oval(-5, -74, side ? 12 : 17, 21, '#bc743b');
        line('#47302a', 8, -18, -50, 17, -50);
        line('#edb455', 6, -4, -50, 3, -50);
        if (!back) {
          line('#efe2b8', 9, 4, -84, 4, -58);
          line('#392633', 4, 0, -86, 0, -55);
        }
        line('#88232a', 10, -19, -91, 11, -81, 18, -92);
        line('#ef5441', 4, -26, -83, -17, -93, 10, -84);
        if (side || back) {
          const x = side ? -19 : 0;
          limb('#674029', side ? 16 : 37, x, -83, x, -66);
          line('#c98a49', side ? 12 : 32, x - 1, -84, x - 1, -74);
          line('#e5be76', 4, x, -86, x, -65);
          limb('#6d8074', 10, x - 14, -91, x + 12, -91);
          line('#b7bca2', 3, x - 13, -94, x + 11, -94);
        }
        arm(1);
        oval(0, -106, 22, 22, '#512d21', 3);
        if (!back) {
          const x = side ? 11 : 0;
          oval(x, -105, 16, 17, '#e3a26b');
          oval(x, -94, 17, 13, '#613523', 2);
          for (const k of side ? [1] : [-1, 1]) {
            oval(x + k * 8, -108, 2.5, 4, ink);
            oval(x + k * 6, -97, 9, 4, '#b07647', 1, k * 0.36);
          }
          oval(side ? 24 : 1, -102, 6, 5, '#efac76', 1);
        } else for (let i = -2; i <= 2; i++) line('#825035', 4, 7 * i, -111, 7 * i - 2, -98);
        oval(0, -117, 39, 9, '#a06531', 4, -0.05);
        limb('#804627', 35, 0, -121, 0, -133);
        line('#ce8943', 6, -12, -144, 10, -144);
        line('#50291d', 8, -19, -122, 20, -122);
        line('#f7be61', 3, -32, -119, -21, -117, 14, -118);
        oval(13, -122, 4, 4, '#ffca60');
        c.restore();
      }
    return sheet.toDataURL('image/webp', 0.96).split(',')[1];
  });
  require('fs').writeFileSync('assets/trail-walk.webp', Buffer.from(data, 'base64'));
  await browser.close();
})();
