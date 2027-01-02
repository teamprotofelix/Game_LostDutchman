const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = process.argv[2];
const url = base || "file://" + process.cwd() + "/index.html";
const before = url.includes("/base/");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 768 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.addInitScript(() => {
      let now = 100,
        frame;
      window.requestAnimationFrame = (f) => (frame = f);
      window.tick = (count = 1) => {
        while (count--) frame((now += 50));
      };
      window.clickSel = (q) => document.querySelector(q)?.click();
    });
    page.on("response", (r) => {
      if (!r.ok() && r.status() !== 304) errors.push(r.url());
    });
    await page.goto(url);
    await page.evaluate(() => {
      window.d = GoldfieldDebug;
      tick();
      d.newGame();
      tick(12);
    });
    const shot = (name) =>
      process.env.CAPTURE &&
      page.screenshot({ path: "docs/pr01/" + name + ".jpg", quality: 85 });
    await shot(before ? "before" : "after");
    if (before && process.env.CAPTURE)
      fs.writeFileSync(
        "tests/v1.json",
        await page.evaluate(() => localStorage.goldfield_remastered_v1),
      );
    const result = await page.evaluate(() => {
      const s = d.state();
      s.combat = { kind: "bandit", hp: 3, shots: 0, clock: 0, foeX: 850 };
      d.setScene("combat");
      clickSel("[data-panel=inventory]");
      tick(80);
      const hp = s.health;
      clickSel("#modalClose");
      tick(80);
      const active = s.health;
      s.combat = null;
      d.enterCave(s.special);
      for (let i = 0; i < 2; i++) {
        d.setScene("treasure");
        clickSel("#actionBtns button");
      }
      for (let i = 0; i < 2; i++) {
        s.townX = 1010;
        d.setScene("town");
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "e" }));
        clickSel("[data-act=claim]");
        clickSel("[data-act=continue]");
        clickSel("#modalClose");
      }
      const cash = s.cash;
      s.health = 1;
      s.water = 0;
      d.setScene("camp");
      clickSel("#actionBtns button");
      return { hp, active, ore: s.ore.length, cash, scene: d.scene() };
    });
    console.log(result, errors);
    if (before) {
      assert.deepEqual(result, {
        hp: 85,
        active: 70,
        ore: 2,
        cash: 3280,
        scene: "world",
      });
      return;
    }
    await page.evaluate(() => tick());
    await shot("ending");
    assert.deepEqual(result, {
      hp: 100,
      active: 85,
      ore: 1,
      cash: 1780,
      scene: "ending",
    });
    assert.equal(await page.evaluate(() => d.load() && d.scene()), "ending");
    const legacy = fs.readFileSync("tests/v1.json", "utf8");
    await page.evaluate((raw) => {
      localStorage.clear();
      localStorage.goldfield_remastered_v1 = raw;
    }, legacy);
    await page.reload();
    await page.evaluate(() => {
      window.d = GoldfieldDebug;
      clickSel("#continueBtn");
      tick(12);
    });
    assert.deepEqual(
      await page.evaluate(() => [
        localStorage.goldfield_remastered_v1,
        JSON.parse(localStorage.goldfield_remastered_v2).state.cash,
      ]),
      [legacy, 280],
    );
    await page.evaluate(() => clickSel("#saveBtn"));
    for (const [width, height] of [
      [360, 640],
      [390, 844],
      [844, 390],
      [768, 1024],
      [1024, 768],
      [1366, 768],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      const sizes = await page.evaluate(() => {
        const root = document.documentElement,
          dialog = document.querySelector("#ledger");
        const overflow = (e) => [
          e.scrollWidth - e.clientWidth,
          e.scrollHeight - e.clientHeight,
        ];
        const bad = [...dialog.querySelectorAll("button")]
          .filter((b) => {
            const r = b.getBoundingClientRect();
            return (
              r.height < 44 ||
              r.width < 44 ||
              document.elementFromPoint(
                r.x + r.width / 2,
                r.y + r.height / 2,
              ) !== b ||
              overflow(b).some((n) => n > 1)
            );
          })
          .map((b) => b.textContent);
        return { root: overflow(root), dialog: overflow(dialog), bad };
      });
      console.log(width, sizes);
      assert.deepEqual(sizes.bad, []);
      assert.ok(sizes.dialog.every((n) => n <= 1));
      const button = await page.locator("#saveNow").boundingBox();
      await page.mouse.click(
        button.x + button.width / 2,
        button.y + button.height / 2,
      );
      assert.match(
        await page.locator("#saveStatus").textContent(),
        /저장했습니다/,
      );
      if ([360, 844, 1366].includes(width)) await shot("ledger-" + width);
    }
    await page.setViewportSize({ width: 1366, height: 768 });
    page.on("dialog", (dlg) => dlg.accept());
    const download = page.waitForEvent("download");
    await page.evaluate(() => clickSel("#exportSave"));
    const file = await (await download).path();
    await page.evaluate(() => {
      d.state().cash = 37;
      clickSel("#saveNow");
    });
    await page.setInputFiles("#saveFile", {
      name: "invalid.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    await page.waitForFunction(
      () =>
        document.querySelector("#saveStatus").textContent.includes("잘못된"),
      null,
      { polling: 50, timeout: 3000 },
    );
    assert.equal(await page.evaluate(() => d.state().cash), 37);
    await page.setInputFiles("#saveFile", file);
    await page.waitForFunction(
      () => !document.querySelector("#ledger").open,
      null,
      { polling: 50, timeout: 3000 },
    );
    assert.equal(await page.evaluate(() => d.state().cash), 280);
    await page.evaluate(() => {
      clickSel("#saveBtn");
      clickSel("#backup");
    });
    assert.equal(await page.evaluate(() => d.state().cash), 37);
    await page.evaluate(() => {
      clickSel("#saveBtn");
      clickSel("#legacy");
    });
    assert.equal(await page.evaluate(() => d.state().cash), 280);
    const paths = await page.evaluate(() => {
      const s = d.state(),
        act = (a) => clickSel("[data-act=" + a + "]");
      function visit(x) {
        clickSel("#modalClose");
        s.townX = x;
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "e" }));
      }
      visit(837);
      act("deposit");
      const bank = s.bank;
      visit(1208);
      s.health = 20;
      act("heal");
      const hp = s.health;
      s.bounty = 2;
      visit(1127);
      act("bounty");
      const bounty = s.bounty;
      visit(180);
      act("wait");
      act("poker");
      act("draw");
      act("check");
      const poker = !!document.querySelector("[data-act=again]");
      clickSel("#modalClose");
      clickSel("#mapExpandBtn");
      const map = !!document.querySelector("#mapSlot canvas");
      clickSel("#modalClose");
      visit(408);
      clickSel('[data-arg="fishing"]');
      clickSel('[data-arg="pick"]');
      clickSel("#modalClose");
      d.setScene("river");
      const finish = () => {
        for (let i = 0; i < 5; i++) clickSel("#actionBtns button");
      };
      d.startMini("pan");
      finish();
      d.startMini("fish");
      clickSel("#helpBtn");
      tick(12);
      clickSel("#modalClose");
      finish();
      d.enterCave(1);
      s.caveX = 325;
      clickSel("#actionBtns button");
      finish();
      const mine = s.caves[1].broken["0-325"];
      const saved = d.save();
      return {
        bank,
        hp,
        bounty,
        poker,
        map,
        mine,
        saved,
        fish: Object.values(s.fishStock)[0],
        clue: s.clues.includes(3),
        ore: s.ore.length,
      };
    });
    assert.deepEqual(paths, {
      bank: 50,
      hp: 100,
      bounty: 0,
      poker: true,
      map: true,
      mine: true,
      saved: true,
      fish: 4,
      clue: true,
      ore: 2,
    });
    assert.deepEqual(
      await page.evaluate(() => {
        const s = d.state();
        s.combat = { kind: "bandit", hp: 3, clock: 3.59, foeX: 850 };
        d.setScene("combat");
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
        tick(3);
        delete document.hidden;
        document.dispatchEvent(new Event("visibilitychange"));
        tick();
        const hp = s.health;
        tick();
        return [hp, s.health];
      }),
      [100, 85],
    );
    await page.evaluate(() => {
      localStorage.goldfield_remastered_v2 = "{";
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "F6" }));
    });
    assert.deepEqual(
      await page.evaluate(() => [
        localStorage.goldfield_remastered_v2,
        document.querySelector("#saveWarning").hidden,
      ]),
      ["{", false],
    );
    await page.reload();
    await page.evaluate(() => {
      clickSel("#saveWarning");
      clickSel("#backup");
    });
    assert.ok(await page.evaluate(() => GoldfieldDebug.state() !== null));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
