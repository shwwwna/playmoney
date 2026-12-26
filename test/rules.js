// Every rule of the game, played in a real browser. Run: node test/rules.js
const { serve, launch, watch, voice } = require('./lib.js');
const log = [];
let passed = 0;
const is = (what, got, want = true) => {
  if (JSON.stringify(got) === JSON.stringify(want)) passed++;
  else log.push(`${what}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
};

(async () => {
  const site = await serve(),
    browser = await launch();
  const open = async (filipino = true, setup) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 760 }, reducedMotion: 'reduce' }),
      p = await c.newPage();
    watch(p, log, 'page');
    await voice(p, filipino);
    if (setup) await p.addInitScript(setup);
    await p.goto(site.url);
    return p;
  };
  const make = (p, n) =>
      p.evaluate((n) => {
        __t.turn();
        __t.T.n = n;
        __t.drawTurn();
        __said.length = 0;
      }, n),
    tap = async (p, ...vs) => {
      for (const v of vs) await p.click('#m' + v);
    },
    text = (p, q) => p.textContent(q),
    last = (p) => p.evaluate(() => __said[__said.length - 1]),
    money = (p) =>
      p.$$eval('#till [data-v]:not(.later):not([hidden])', (l) =>
        l.map((b) => +b.dataset.v).sort((a, b) => a - b),
      ),
    T = (p, k) => p.evaluate((k) => __t.T[k], k),
    S = (p, k) => p.evaluate((k) => __t.S[k], k),
    // a right answer waits for the thank you, then the next customer steps up by itself
    next = (p) => p.evaluate(() => __t.show(true) || __t.leave());

  await Promise.all([
    (async () => {
      // with animation on: a piece flying off its button must not swallow the next fast tap
      const c = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true }),
        p = await c.newPage();
      watch(p, log, 'fast');
      await voice(p, true);
      await p.goto(site.url);
      await p.tap('#start');
      await p.waitForTimeout(500);
      const b = await p.locator('#m1').boundingBox();
      // a real finger stays down for a moment, which Playwright's own tap does not
      const cdp = await c.newCDPSession(p),
        touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      for (const hold of [30, 90, 200]) {
        const was = await p.evaluate(() => __t.T.tray.length);
        await touch('touchStart', [{ x: b.x + b.width / 2, y: b.y + 20 }]);
        await p.waitForTimeout(hold);
        await touch('touchEnd', []);
        await p.waitForTimeout(80);
        is(`one tap held ${hold} ms adds one`, (await p.evaluate(() => __t.T.tray.length)) - was, 1);
      }
      await p.click('#clr');
      for (let i = 0; i < 12; i++) await p.touchscreen.tap(b.x + b.width / 2, b.y + 20);
      is('fast taps all count', await text(p, '#sum'), '₱12');
      await p.waitForTimeout(400);
      const l = await p.locator('#laid .pc').first().boundingBox();
      await p.touchscreen.tap(l.x + l.width / 2, l.y + l.height / 2);
      is('a tap on a coin in the tray takes it back', await text(p, '#sum'), '₱11');
    })(),

    (async () => {
      const p = await open();
      is('English', await p.evaluate(() => [0, 7, 13, 20, 47, 100, 105, 387, 1000, 1234].map(__t.english)), [
        'zero',
        'seven',
        'thirteen',
        'twenty',
        'forty-seven',
        'one hundred',
        'one hundred five',
        'three hundred eighty-seven',
        'one thousand',
        'one thousand two hundred thirty-four',
      ]);
      is(
        'Filipino',
        await p.evaluate(() => [0, 7, 13, 20, 47, 100, 105, 387, 400, 600, 1000, 1234].map(__t.filipino)),
        [
          'sero',
          'pito',
          'labintatlo',
          'dalawampu',
          'apatnapu’t pito',
          'isang daan',
          'isang daan at lima',
          'tatlong daan at walumpu’t pito',
          'apat na raan',
          'anim na raan',
          'isang libo',
          'isang libo, dalawang daan at tatlumpu’t apat',
        ],
      );
      is(
        'Filipino pesos',
        await p.evaluate(() =>
          [1, 4, 6, 7, 9, 10, 100, 1000].map((n) => __t.link(__t.filipino(n)) + ' piso'),
        ),
        [
          'isang piso',
          'apat na piso',
          'anim na piso',
          'pitong piso',
          'siyam na piso',
          'sampung piso',
          'isang daang piso',
          'isang libong piso',
        ],
      );

      // every number asked fits its step, can be made, and new money is used first
      const bad = await p.evaluate(() => {
        const bad = [];
        for (let step = 0; step < __t.STEPS.length; step++)
          for (let stars = 0; stars < 5; stars++)
            for (let i = 0; i < 60; i++) {
              Object.assign(__t.S, { step, open: step, row: Array(stars).fill(true) });
              const n = __t.choose(),
                s = __t.STEPS[step],
                p = __t.fewest(n, __t.moneyAt(step));
              if (!(n >= s.from && n <= s.to)) bad.push([step, stars, n, 'range']);
              if (p.reduce((a, b) => a + b, 0) != n) bad.push([step, stars, n, 'cannot be made']);
              if (p.length > stars + 2) bad.push([step, stars, n, 'too many pieces']);
              if (step && !stars && !p.some((v) => s.adds.includes(v))) bad.push([step, n, 'old money']);
              if (step == 5 && stars == 4 && n != 1000) bad.push([n, 'last star is not 1000']);
            }
        return bad;
      });
      is('numbers asked', bad, []);

      // however much is laid out, it fits and nothing is lost
      const spill = await p.evaluate(() => {
        const bad = [];
        for (const vals of [
          [1],
          Array(5).fill(1),
          Array(47).fill(1),
          Array(400).fill(1),
          Array(60).fill(1000),
          [1000, 500, 200, 100, 50, 20, 10, 5, 1],
        ])
          for (const [w, h] of [
            [300, 90],
            [300, 260],
            [520, 180],
            [900, 600],
          ]) {
            const l = __t.arrange(vals, w, h);
            if (l.length != vals.length || l.some((s) => !s)) bad.push(['lost', vals.length, w, h]);
            if (l.some((s) => s.x < -0.1 || s.y < -0.1 || s.x + s.w > w + 0.1 || s.y + s.h > h + 0.1))
              bad.push(['spills', vals.length, w, h]);
          }
        return bad;
      });
      is('tray', spill, []);
    })(),

    (async () => {
      const p = await open();
      is('language button shown', await p.isVisible('#lang'));
      await p.click('#start');
      is('asks out loud', /^(Can I have .+\?|.+, please!)$/.test((await last(p)).text));
      is('the face asks too', /₱/.test(await text(p, '#say')));
      is('first money', await money(p), [1, 5]);
      await make(p, 7);
      await p.click('#give');
      is('nothing laid out is not a miss', await T(p, 'tries'), 0);
      await p.click('#m10');
      is(
        'money for later stays put',
        [await text(p, '#say'), await text(p, '#sum')],
        ['That one comes later!', '₱0'],
      );
      await tap(p, 5);
      is(
        'counts along',
        [(await last(p)).text, await text(p, '#sum'), await text(p, '#sw'), await text(p, '#give')],
        ['five', '₱5', 'five', 'Give ₱5'],
      );
      await tap(p, 1);
      await p.click('#give');
      is(
        'short',
        [await text(p, '#say'), (await last(p)).text],
        ['₱1 more, please.', 'six. One peso more, please.'],
      );
      await tap(p, 1, 1, 1);
      await p.click('#give');
      is(
        'over',
        [await text(p, '#say'), (await last(p)).text],
        ['That’s ₱2 too much.', 'nine. That’s two pesos too much.'],
      );
      is('points at a coin to take back', await p.$eval('.look', (e) => e.getAttribute('src')), 'c1.webp');
      await p.click('#laid .pc:last-child');
      await p.click('#laid .pc:last-child');
      is('takes back one at a time', [await text(p, '#sum'), await T(p, 'won')], ['₱7', false]);
      await p.click('#give');
      is('right', [await T(p, 'won'), await text(p, '#count'), await S(p, 'stars')], [true, '1', 1]);
      await p.evaluate(
        () => (document.querySelector('#m1').click(), document.querySelector('#give').click()),
      );
      is(
        'extra taps while they say thanks do nothing',
        [await text(p, '#sum'), await S(p, 'stars')],
        ['₱7', 1],
      );
      const who = await text(p, '#name');
      await p.waitForTimeout(2100);
      is(
        'the next customer comes by itself',
        [await T(p, 'won'), await text(p, '#sum'), (await text(p, '#name')) != who],
        [false, '₱0', true],
      );

      // any way that adds up is right
      await make(p, 7);
      await tap(p, 1, 1, 1, 1, 1, 1, 1);
      await p.click('#give');
      is('seven ones', [await T(p, 'won'), await S(p, 'stars')], [true, 2]);

      // keyboards and screen readers
      await next(p);
      await make(p, 5);
      await p.focus('#m5');
      await p.keyboard.press('Enter');
      is('keyboard', await text(p, '#sum'), '₱5');
      await p.click('#clr');
      is(
        'clear',
        [await text(p, '#sum'), await p.isVisible('#clr'), await p.isVisible('#hint')],
        ['₱0', false, true],
      );

      // closing keeps the customer and the tray
      await tap(p, 1);
      await p.click('#close');
      is('says how far', (await text(p, '#how')).includes('2 stars so far'));
      is('offers to continue', await text(p, '#start'), 'Continue');
      await p.click('#start');
      is('comes back to the same number', [await T(p, 'n'), await text(p, '#sum')], [5, '₱1']);

      // closing during the thank you moves on once it opens again
      await tap(p, 1, 1, 1, 1);
      await p.click('#give');
      await p.click('#close');
      await p.waitForTimeout(2100);
      is('nobody new while closed', await T(p, 'won'));
      await p.click('#start');
      is('then the next one', [await T(p, 'won'), await text(p, '#sum')], [false, '₱0']);

      await p.click('#mute');
      const n = await p.evaluate(() => __said.length);
      await tap(p, 1);
      is('muted', await p.evaluate(() => __said.length), n);
      await p.reload();
      is('remembers stars and sound', [await S(p, 'stars'), await S(p, 'mute')], [3, true]);
      await p.click('#reset');
      is('starting over needs a second tap', await S(p, 'stars'), 3);
      await p.click('#reset');
      is(
        'starts over',
        [await S(p, 'stars'), await S(p, 'mute'), await p.isVisible('#reset')],
        [0, true, false],
      );
    })(),

    (async () => {
      const p = await open();
      await p.click('#start');
      const win = async () => {
        const [n, have] = await p.evaluate(() => [__t.T.n, __t.moneyAt(__t.S.open)]);
        for (const v of await p.evaluate(([n, have]) => __t.fewest(n, have), [n, have]))
          await p.$eval('#m' + v, (b) => b.click());
        await p.click('#give');
      };
      const want = [
        [1, 5, 10],
        [1, 5, 10, 20],
        [1, 5, 10, 20, 50, 100],
        [1, 5, 10, 20, 50, 100, 200],
        [1, 5, 10, 20, 50, 100, 200, 500, 1000],
      ];
      for (const m of want) {
        for (let i = 0; i < 5; i++) {
          await win();
          await next(p);
        }
        is('five stars bring ' + m[m.length - 1], [await money(p), await S(p, 'row')], [m, []]);
        is('new money is announced', (await last(p)).text.startsWith('New money!'));
      }
      for (let i = 0; i < 4; i++) {
        await win();
        await next(p);
      }
      is('ends on 1,000', await T(p, 'n'), 1000);
      await win();
      await next(p);
      is('keeps going', [await S(p, 'step'), await S(p, 'stars'), await S(p, 'row')], [5, 30, []]);
    })(),

    (async () => {
      const p = await open(true, () => {
        if (!localStorage.playmoney)
          localStorage.playmoney = JSON.stringify({
            step: 2,
            open: 2,
            row: [false, false, false, true],
            stars: 14,
          });
      });
      await p.click('#start');
      const miss = async (times) => {
        await p.click('#m1');
        for (let i = 0; i < times; i++) {
          await p.evaluate(() => (__t.T.n = 2));
          await p.click('#give');
        }
        await p.evaluate(() => (__t.T.n = 1));
        await p.click('#give');
        await next(p);
      };
      await miss(0);
      is(
        'few first tries: the numbers stay the same size',
        [await S(p, 'step'), await S(p, 'row'), await S(p, 'stars')],
        [2, [], 15],
      );
      await miss(2);
      await miss(2);
      is(
        'two hard ones: smaller numbers, same money and stars',
        [await S(p, 'step'), await S(p, 'row'), await money(p)],
        [1, [false, false], [1, 5, 10, 20]],
      );
    })(),

    (async () => {
      const p = await open();
      await p.click('#lang');
      await p.click('#start');
      await make(p, 7);
      await p.click('#again');
      is('Filipino voice', await last(p), { text: 'Pitong piso nga po!', lang: 'fil-PH' });
      await tap(p, 5);
      await p.click('#give');
      is(
        'Filipino short',
        [await text(p, '#say'), (await last(p)).text],
        ['Kulang po ng ₱2.', 'lima. Kulang po ng dalawang piso.'],
      );
      is('Filipino page', await p.evaluate(() => document.documentElement.lang), 'fil');

      const q = await open(false, () => (localStorage.playmoney = JSON.stringify({ lang: 'fil' })));
      is('no Filipino voice: no switch', await q.isVisible('#lang'), false);
      await q.click('#start');
      is('and it speaks English', (await last(q)).lang, 'en-US');
    })(),

    (async () => {
      const p = await open();
      await p.clock.install();
      await p.click('#start');
      await make(p, 6);
      await p.click('#m1');
      is('no pointing while busy', await p.$$eval('.look', (l) => l.length), 0);
      await p.clock.runFor(9100);
      is('points when it is quiet', await p.$eval('.look', (e) => e.id), 'm5');
      await p.click('#m5');
      await p.clock.runFor(9100);
      is('then at Give', await p.$$eval('.look', (l) => l.map((e) => e.id)).then((l) => l.includes('give')));
    })(),
  ]);

  await browser.close();
  site.close();
  console.log(log.length ? log.join('\n') : 'All ' + passed + ' checks passed.');
  process.exit(log.length ? 1 : 0);
})();
