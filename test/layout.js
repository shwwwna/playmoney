// Eight screen sizes, light and dark, at the start, the first step and the last. Run: node test/layout.js
// Checks that nothing is cut off, covered or too small to tap, and leaves pictures in test/shots.
const { serve, launch, watch, voice, OUT } = require('./lib.js');
const SIZES = [
  [320, 568],
  [360, 640],
  [390, 844],
  [667, 375],
  [844, 390],
  [768, 1024],
  [1180, 820],
  [1440, 900],
];
(async () => {
  const site = await serve(),
    browser = await launch(),
    log = [];
  const billRows = (page) =>
    page.$$eval('#bills button:not([hidden])', (l) => new Set(l.map((b) => b.offsetTop)).size);
  const check = async (page, tag, shown) => {
    const bad = await page.evaluate((shown) => {
      const bad = [];
      for (const e of document.querySelectorAll(shown)) {
        const r = e.getBoundingClientRect(),
          name = e.id || e.dataset.v || e.dataset.l || e.tagName;
        if (!r.width) continue;
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
          bad.push(name + ' is cut off');
        if (e.scrollWidth > e.clientWidth + 1) bad.push(name + ' text does not fit');
        if (e.tagName != 'BUTTON') continue;
        if (r.height < 44 || r.width < 44) bad.push(`${name} is ${r.width | 0} by ${r.height | 0}`);
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!e.contains(top)) bad.push(`${name} is covered by ${top?.id || top?.tagName}`);
      }
      return bad;
    }, shown);
    log.push(...bad.map((b) => tag + ': ' + b));
  };
  await Promise.all(
    SIZES.map(async ([width, height]) => {
      for (const colorScheme of ['light', 'dark']) {
        const c = await browser.newContext({ viewport: { width, height }, colorScheme }),
          page = await c.newPage(),
          tag = `${width}x${height}-${colorScheme}`;
        watch(page, log, tag);
        await voice(page, true);
        await page.addInitScript(() => (localStorage.playmoney = JSON.stringify({ stars: 1234, step: 0 })));
        await page.goto(site.url);
        const shot = (n) => page.screenshot({ path: `${OUT}${tag}-${n}.png` });
        for (const l of ['fil', 'en']) {
          await page.click('#lang');
          await check(page, tag + '-start-' + l, '#panel button, h1, #lead, #how li, #by');
          const over = await page.evaluate(() => {
            const at = (q) => document.querySelector(q).getBoundingClientRect(),
              l = ['h1', '#lead', '#hero', '#how', '#more', '#main', '#by'].map((q) => [q, at(q)]);
            return l.flatMap(([q, a], i) =>
              l
                .slice(i + 1)
                .filter(
                  ([, b]) =>
                    a.left < b.right - 1 &&
                    b.left < a.right - 1 &&
                    a.top < b.bottom - 1 &&
                    b.top < a.bottom - 1,
                )
                .map(([r]) => q + ' overlaps ' + r),
            );
          });
          await page.click('#reset');
          await check(page, tag + '-reset-' + l, '#more button');
          await page.evaluate(() => __t.show(false));
          log.push(...over.map((o) => `${tag}-start-${l}: ${o}`));
        }
        await shot('start');
        await page.click('#start');
        await page.waitForTimeout(600);
        await page.click('#m1');
        await page.waitForTimeout(400);
        await check(page, tag + '-first', '#top button, #till button, #say, #order p, #mat, #stars');
        await shot('first');
        // far too much money for a small number: its long name must not push into anything
        const top = () => page.$eval('#n', (e) => Math.round(e.getBoundingClientRect().top));
        const was = await top();
        for (const v of [1000, 500, 200, 100, 50, 20, 10, 5, 1000, 1000]) await page.click('#m' + v);
        await page.waitForTimeout(300);
        await check(page, tag + '-too-much', '#order p, #give, #clr');
        const hit = await page.evaluate(() => {
          const at = (q) => document.querySelector(q).getBoundingClientRect();
          return at('#sw').bottom > at('#mat').top + 1 || at('#wants').top < at('#cust').bottom - 1;
        });
        if (hit) log.push(tag + '-too-much: the words run into the customer or the tray');
        if (Math.abs((await top()) - was) > 1)
          log.push(`${tag}-too-much: the number moved ${(await top()) - was}`);
        await shot('too-much');
        await page.click('#clr');
        await page.evaluate(() => {
          Object.assign(__t.S, { step: 5, row: [true, true, true] });
          __t.turn();
          __t.T.n = 1000;
          __t.drawTurn();
        });
        for (const v of [500, 200, 100, 50, 20, 5, 1, 1]) await page.click('#m' + v);
        await page.waitForTimeout(400);
        await check(page, tag + '-last', '#top button, #till button, #clr, #say, #order p, #mat, #stars');
        const rows = await billRows(page);
        if (rows > 3) log.push(`${tag}-last: the bills take ${rows} rows`);
        const tray = await page.$eval('#mat', (e) => e.clientHeight);
        if (tray < 76) log.push(`${tag}-last: the tray is only ${tray} high`);
        await shot('last');
        await c.close();
      }
    }),
  );
  await browser.close();
  site.close();
  console.log(log.length ? log.join('\n') : `All ${SIZES.length} sizes fit, light and dark.`);
  process.exit(log.length ? 1 : 0);
})();
