// Real input only. Read visible controls and labels, no game state or clock overrides.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    for (const mode of process.argv[3] ? [process.argv[3]] : ['mouse', 'touch']) {
      const touch = mode === 'touch';
      const p = await b.newPage({
        viewport: touch ? { width: 390, height: 844 } : { width: 1366, height: 768 },
        hasTouch: touch,
        isMobile: touch,
      });
      p.setDefaultTimeout(12000);
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      p.on('response', (r) => {
        if (!r.ok() && r.status() !== 304) errors.push(r.url());
      });
      const hit = async (q) => (touch ? p.tap(q) : p.click(q));
      const act = (a) => '[data-act="' + a + '"]';
      const see = (q) => p.isVisible(q);
      const button = (i) => '#actionBtns button:nth-child(' + i + ')';
      const label = () => p.innerText(button(1));
      const shot = async (n) => {
        if (process.env.CAPTURE) {
          await p.waitForTimeout(250);
          await p.screenshot({ path: 'docs/pr07/' + mode + '-' + n + '.jpg', quality: 88 });
        }
      };
      const status = async (msg) =>
        console.log(
          mode,
          msg,
          await p.innerText('#dateText'),
          await p.innerText('#cashText'),
          await p.innerText('#clueText'),
        );
      const close = () => hit('#modalClose');
      async function pick(q) {
        if (!(await see(q))) {
          if (!(await p.locator(q).count())) await p.waitForSelector(q, { state: 'attached' });
          for (let i = 0; i < 24 && !(await see(q)) && (await p.isEnabled('#prevPage')); i++)
            await hit('#prevPage');
          for (let i = 0; i < 24 && !(await see(q)) && (await p.isEnabled('#nextPage')); i++)
            await hit('#nextPage');
        }
        await hit(q);
      }
      async function route(q) {
        for (let n = 0; n < 5; n++) {
          await hit('[data-panel=map]');
          await hit('#tabs button:nth-child(2)');
          await pick(q);
          await pick(act('depart'));
          await p.waitForFunction(() => document.querySelector('#cancelMove').disabled, null, {
            timeout: 70000,
          });
          if (await see(act('detour'))) {
            await hit(act('detour'));
            await p.waitForFunction(() => document.querySelector('#cancelMove').disabled, null, {
              timeout: 70000,
            });
          }
          if ((await label()) !== '사격') return;
          await hit(button(2));
        }
        throw Error('route interrupted');
      }
      async function visit(i) {
        await hit(button(i));
        await p.waitForSelector('#modal:visible');
        if (await see(act('wait'))) await hit(act('wait'));
      }
      async function life(a) {
        await hit('#more');
        await hit(act('0'));
        await pick(act(a));
      }
      async function bag(kind) {
        const pane = '[data-bag=pack] ',
          item = pane + '[data-kind=' + kind + ']';
        for (
          let i = 0;
          i < 16 && !(await see(item)) && (await p.isEnabled(pane + '[data-do=prev]'));
          i++
        )
          await hit(pane + '[data-do=prev]');
        for (
          let i = 0;
          i < 16 && !(await see(item)) && (await p.isEnabled(pane + '[data-do=next]'));
          i++
        )
          await hit(pane + '[data-do=next]');
        await hit(item);
      }
      try {
        await p.goto(process.argv[2]);
        await hit('#startBtn');
        await hit('[data-panel=inventory]');
        for (const k of ['canteen', 'pan']) {
          await bag(k);
          await hit('[data-do=max]');
          await hit('[data-do=move]');
        }
        await close();
        await visit(2);
        for (const k of ['pick', 'lantern']) await pick('[data-act=buy][data-arg=' + k + ']');
        await close();
        await route('[data-act=route][data-arg="20"]');
        await p.waitForSelector(act('archive'), { state: 'attached' });
        await pick(act('archive'));
        await close();
        await status('equipped');
        for (let i = 0; i < 6; i++) {
          await route(act('survey'));
          await hit(button(1));
          await p.waitForSelector('#timing:visible');
          if (i === 0) await shot('mining');
          for (let j = 0; j < 5; j++) await hit(button(1));
          await p.waitForSelector('#timing', { state: 'hidden' });
          await hit(button(3));
          await status('ore ' + (i + 1));
        }
        await route('[data-act=route][data-arg="0"]');
        await life('sleep');
        await life('work');
        await close();
        await visit(4);
        await pick(act('assay'));
        for (let i = 0; i < 6; i++) {
          await bag('ore');
          await hit('[data-do=sell]');
          await hit('.quote [data-do=confirm]');
        }
        await close();
        await status('assayed');
        for (let day = 0; day < 4 && !(await p.innerText('#clueText')).startsWith('4'); day++) {
          await visit(3);
          await pick(act('poker'));
          for (let n = 0; n < 15; n++) {
            if (await see(act('wait'))) break;
            await pick(act('draw'));
            await pick(act('check'));
            if ((await p.innerText('#clueText')).startsWith('4') || n === 14) break;
            await pick(act('again'));
          }
          await close();
          await status('poker');
          if (!(await p.innerText('#clueText')).startsWith('4')) {
            await life('sleep');
            await life('work');
            await close();
          }
        }
        await life('sleep');
        await life('work');
        await close();
        await visit(2);
        for (const k of ['rope', 'shovel']) await pick('[data-act=buy][data-arg=' + k + ']');
        await close();
        await route(act('star'));
        await status('star');
        for (let i = 0; i < 14 && (await label()) === '채굴'; i++) {
          await hit(button(2));
          await p.waitForFunction(() => document.querySelector('#cancelMove').disabled, null, {
            timeout: 24000,
          });
          if (await see('#modal')) {
            await pick((await p.isEnabled('[data-act=brace]')) ? act('brace') : act('bypass'));
            await p.waitForFunction(() => document.querySelector('#cancelMove').disabled, null, {
              timeout: 24000,
            });
          }
        }
        assert.match(await label(), /금광 발견/);
        await shot('treasure');
        await hit(button(1));
        await hit(button(3));
        // Cover both return options. A long walk in the heat can deplete the last water.
        if (touch || Number(await p.innerText('#waterText')) < 40) {
          await status('rescue');
          await hit(button(2));
          await hit(button(4));
          await pick(act('rescue'));
        } else {
          await route('[data-act=route][data-arg="0"]');
        }
        await visit(4);
        await pick(act('claim'));
        await p.waitForSelector(act('continue'), { state: 'attached' });
        await shot('registration');
        assert.match(await p.textContent('#modalContent'), /채광권을 등록/);
        assert.deepEqual(errors, []);
        await status('registered');
      } catch (e) {
        console.error(
          await p.innerText('#actionBtns'),
          await p.innerText('#panelTitle'),
          await p.innerText('#toast'),
          errors,
        );
        await p.screenshot({ path: '/tmp/fail7' + mode + '.jpg' });
        throw e;
      }
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
