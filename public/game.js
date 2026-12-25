// Play Money: hear a number, make it with bills and coins that never run out.
//
// S is what is remembered between visits. T is the number being made right now. Money is a number (500 to 1).

const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)],
  sum = (a) => a.reduce((x, y) => x + y, 0),
  peso = (n) => '₱' + n.toLocaleString('en-PH');

/* how it grows: the numbers each step asks for, and the money it brings in */
const STEPS = [
    { from: 1, to: 10, adds: [1, 5] },
    { from: 6, to: 20, adds: [10] },
    { from: 11, to: 50, adds: [20] },
    { from: 21, to: 100, adds: [50, 100] },
    { from: 101, to: 500, adds: [200] },
    { from: 201, to: 1000, adds: [500, 1000] },
  ],
  ROW = 5, // stars in a row before the numbers can grow
  SURE = 3, // how many of those must be right on the first try
  IDLE = 9000; // quiet time before the game points at something to tap
const moneyAt = (step) => STEPS.slice(0, step + 1).flatMap((s) => s.adds);

/* state */
const fresh = () => ({ step: 0, open: 0, row: [], hard: 0, stars: 0, lang: 'en', mute: false });
let S = fresh(),
  T = null,
  id = 0,
  guard = 0,
  recent = [];
try {
  S = { ...S, ...JSON.parse(localStorage.getItem('playmoney')) };
} catch {}
const save = () => {
  try {
    localStorage.setItem('playmoney', JSON.stringify(S));
  } catch {}
};

/* numbers as words, so they can be read and said */
const EN = (
    'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen ' +
    'seventeen eighteen nineteen'
  ).split(' '),
  EN10 = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function english(n) {
  if (n < 20) return EN[n];
  if (n < 100) return EN10[(n / 10) | 0] + (n % 10 ? '-' + EN[n % 10] : '');
  if (n >= 1e6) return n.toLocaleString('en-PH');
  const [size, name] = n < 1000 ? [100, ' hundred'] : [1000, ' thousand'],
    rest = n % size;
  return english(Math.floor(n / size)) + name + (rest ? ' ' + english(rest) : '');
}
const FIL = (
    'sero isa dalawa tatlo apat lima anim pito walo siyam sampu labing-isa labindalawa labintatlo labing-apat ' +
    'labinlima labing-anim labimpito labingwalo labinsiyam'
  ).split(' '),
  FIL10 = '- - dalawampu tatlumpu apatnapu limampu animnapu pitumpu walumpu siyamnapu'.split(' ');
/** joins a number to what it counts: isang piso, apat na piso, isang daang piso */
const link = (w) => w + (/[aeiou]$/.test(w) ? 'ng' : /n$/.test(w) ? 'g' : ' na');
function filipino(n) {
  if (n < 20) return FIL[n];
  if (n < 100) return FIL10[(n / 10) | 0] + (n % 10 ? '’t ' + FIL[n % 10] : '');
  if (n >= 1e6) return n.toLocaleString('en-PH');
  const size = n < 1000 ? 100 : 1000,
    many = link(filipino(Math.floor(n / size))),
    rest = n % size;
  return (
    many +
    (size == 1000 ? ' libo' : many.endsWith(' na') ? ' raan' : ' daan') +
    (rest ? (rest < 100 ? ' at ' : ', ') + filipino(rest) : '')
  );
}

/* everything the game says, in both languages */
const TEXT = {
  en: {
    word: english,
    pesos: (n) => english(n) + (n == 1 ? ' peso' : ' pesos'),
    prompt: (p) => `Can you make ${p}?`,
    right: (p) => `Yes! ${p}!`,
    more: (p) => `${p} more`,
    over: (p) => `${p} too much`,
    fresh: (l) => `New money! ${l.join(' and ')}.`,
    yes: 'Yes!',
    make: 'Make',
    have: 'You have',
    done: 'Done',
    next: 'Next',
    play: 'Play',
    lead: 'Hear a number, then make it with money.',
    how: 'The numbers start small and grow to ₱1,000 as your child gets them right. The money never runs out.',
    so: (s, to) => `${s} ${s == 1 ? 'star' : 'stars'} so far. Now making numbers up to ${peso(to)}.`,
    reset: 'Start over',
    sure: 'Tap again to start over',
    home: 'Go to the start',
    sound: 'Sound',
    clear: 'Take everything back',
    back: (p) => `Take back ${p}`,
    again: (p) => `Make ${p}. Hear it again`,
    row: (n) => `${n} of ${ROW} stars`,
    tray: 'Your money',
    till: 'Money to use',
    lang: 'Language',
  },
  fil: {
    word: filipino,
    pesos: (n) => link(filipino(n)) + ' piso',
    prompt: (p) => `${p} nga!`,
    right: (p) => `Tama! ${p}!`,
    more: (p) => `Kulang pa ng ${p}`,
    over: (p) => `Sobra ng ${p}`,
    fresh: (l) => `Bagong pera! ${l.join(' at ')}.`,
    yes: 'Tama!',
    make: 'Buuin',
    have: 'Meron ka',
    done: 'Tapos na',
    next: 'Sunod',
    play: 'Maglaro',
    lead: 'Pakinggan ang numero, tapos buuin gamit ang pera.',
    how: 'Maliit muna ang mga numero, tapos lalaki hanggang ₱1,000 habang nakukuha ng bata. Hindi nauubos ang pera.',
    so: (s, to) => `${s} star na. Hanggang ${peso(to)} na ang mga numero.`,
    reset: 'Ulit sa umpisa',
    sure: 'Pindutin ulit para magsimula ulit',
    home: 'Bumalik sa umpisa',
    sound: 'Tunog',
    clear: 'Ibalik lahat',
    back: (p) => `Ibalik ang ${p}`,
    again: (p) => `Buuin ang ${p}. Pakinggan ulit`,
    row: (n) => `${n} sa ${ROW} star`,
    tray: 'Pera mo',
    till: 'Perang magagamit',
    lang: 'Wika',
  },
};

/* voice: the one built into the phone, tablet or computer */
const synth = window.speechSynthesis;
let said, soon;
/** Filipino is offered only where the device can say it. English is left to the device, which knows its best voice. */
const pinoy = () => synth?.getVoices().find((v) => /^(fil|tl)([-_]|$)/i.test(v.lang)),
  lang = () => (S.lang == 'fil' && pinoy() ? 'fil' : 'en'),
  t = () => TEXT[lang()];
function speak(text) {
  if (S.mute || !synth) return;
  clearTimeout(soon);
  const go = () => {
    said = new SpeechSynthesisUtterance(text); // kept, or some browsers drop it halfway
    said.lang = 'en-US';
    if (lang() == 'fil') [said.voice, said.lang] = [pinoy(), 'fil-PH'];
    said.rate = 0.9;
    synth.speak(said);
  };
  // the newest words win. Phones need a breath between stopping one voice and starting the next.
  if (synth.speaking || synth.pending) {
    synth.cancel();
    soon = setTimeout(go, 60);
  } else go();
}
const hush = () => {
  clearTimeout(soon);
  synth?.cancel();
};

/* sound effects */
let ac;
function tone(f, d = 0.12, g = 0.1, when = 0) {
  const at = ac.currentTime + when,
    o = ac.createOscillator(),
    v = ac.createGain();
  o.frequency.setValueAtTime(f, at);
  v.gain.setValueAtTime(g, at);
  v.gain.exponentialRampToValueAtTime(0.0001, at + d);
  o.connect(v).connect(ac.destination);
  o.start(at);
  o.stop(at + d);
}
function rustle() {
  const n = (ac.sampleRate * 0.1) | 0,
    b = ac.createBuffer(1, n, ac.sampleRate),
    d = b.getChannelData(0);
  for (let i = 0; i < n; i++)
    d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.6) * (0.6 + 0.4 * Math.sin(i / 90));
  const s = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    v = ac.createGain();
  s.buffer = b;
  f.type = 'bandpass';
  f.frequency.value = 3800;
  f.Q.value = 0.6;
  v.gain.value = 0.2;
  s.connect(f).connect(v).connect(ac.destination);
  s.start();
}
function sound(k, v) {
  if (S.mute) return;
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state != 'running') ac.resume();
    if (k == 'tap' && v >= 50) rustle();
    else if (k == 'tap') {
      const f = { 1: 2900, 5: 2500, 10: 2150, 20: 1800 }[v];
      tone(f, 0.2, 0.04);
      tone(f * 1.47, 0.13, 0.02);
    }
    if (k == 'yes') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 0.06, i * 0.09));
    if (k == 'new') [659, 880, 1319].forEach((f, i) => tone(f, 0.4, 0.05, i * 0.12));
    if (k == 'hmm') [392, 330].forEach((f, i) => tone(f, 0.2, 0.06, i * 0.14));
  } catch {}
}

/* choosing the next number */
function fewest(n, have) {
  const out = [];
  for (const v of [...have].sort((a, b) => b - a)) for (; n >= v; n -= v) out.push(v);
  return out;
}
/** Each row of stars starts with numbers that take one or two pieces and works up to six.
 *  A row that brings in new money starts with a number that uses it. The last row always ends on ₱1,000. */
function choose() {
  const { step, row } = S,
    { from, to, adds } = STEPS[step],
    have = moneyAt(step);
  if (to == 1000 && row.length == ROW - 1) return to;
  const fits = [];
  for (let n = from; n <= to; n++) {
    const p = fewest(n, have);
    if (p.length > row.length + 2 || recent.includes(n)) continue;
    if (step && !row.length && !p.some((v) => adds.includes(v))) continue;
    fits.push(n);
  }
  return fits[(Math.random() * fits.length) | 0];
}

/* drawing */
const src = (v) => (v < 50 ? 'c' : 'n') + v + '.webp',
  pic = (v) => `<img src="${src(v)}" alt="" class="${v < 50 ? 'coin' : 'bill'}" draggable="false">`,
  STAR =
    '<svg viewBox="0 0 24 24"><path d="M12 3.200l2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 16.900l-5.400 3 1.100-6.100L3.200 9.600l6.100-.8z"/></svg>',
  GO = '<svg viewBox="0 0 24 24"><path d="M5 12h13M12.500 6l6 6-6 6"/></svg>',
  TICK = '<svg viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>',
  still = matchMedia('(prefers-reduced-motion:reduce)');
const size = (v, u) => {
  const h = u * (v >= 50 ? 0.82 : { 1: 0.78, 5: 0.84, 10: 0.89, 20: 0.96 }[v]);
  return [h * (v >= 50 ? 2.4264 : 1), h];
};
/** Where each piece goes: biggest money first, in bunches of up to five of a kind, so five ₱1 coins read as five.
 *  Everything shrinks together until it all fits, because there is no limit on how much can be laid out. */
function arrange(vals, W, H) {
  const bunches = [];
  vals.forEach((v, i) => {
    const b = bunches[bunches.length - 1];
    if (b && b.v == v && b.at.length < 5) b.at.push(i);
    else bunches.push({ v, at: [i] });
  });
  for (let u = Math.min(W / 3.2, H * 0.9, 170); ; u *= 0.94) {
    const rows = [];
    let x = 0,
      row = null;
    for (const b of bunches) {
      const [w, h] = size(b.v, u),
        step = b.v >= 50 ? w * 0.42 : w * 1.03,
        wide = w + step * (b.at.length - 1);
      if (!row || x + wide > W) {
        rows.push((row = { h: 0, w: 0, put: [] }));
        x = 0;
      }
      b.at.forEach((i, k) => row.put.push({ i, x: x + k * step, w, h }));
      row.h = Math.max(row.h, h);
      row.w = Math.max(row.w, x + wide);
      x += wide + u * 0.22;
    }
    const gap = u * 0.1,
      tall = sum(rows.map((r) => r.h)) + gap * (rows.length - 1);
    if ((tall > H || rows.some((r) => r.w > W)) && u > 4) continue;
    const out = [];
    let y = (H - tall) / 2;
    for (const r of rows) {
      for (const p of r.put) out[p.i] = { x: p.x, y: y + (r.h - p.h) / 2, w: p.w, h: p.h };
      y += r.h + gap;
    }
    return out;
  }
}
const total = () => sum(T.tray.map((p) => p.v));
/** the spot in the tray that sits over that money's button, where pieces fly from and back to */
function tillSpot(v, w, h) {
  const a = $(`#m${v} img`).getBoundingClientRect(),
    b = $('#laid').getBoundingClientRect();
  return `translate(${a.left + a.width / 2 - w / 2 - b.left}px,${a.top + a.height / 2 - h / 2 - b.top}px)`;
}
function drawTray() {
  const box = $('#laid'),
    spots = arrange(
      T.tray.map((p) => p.v),
      box.clientWidth,
      box.clientHeight,
    ),
    live = new Set(T.tray.map((p) => '' + p.id));
  for (const e of [...box.children])
    if (!live.has(e.dataset.id) && !e.classList.contains('gone')) {
      e.classList.add('gone');
      e.style.transform = tillSpot(+e.dataset.v, e.offsetWidth, e.offsetHeight);
      setTimeout(() => e.remove(), 260);
    }
  T.tray.forEach((p, i) => {
    const s = spots[i];
    let e = box.querySelector(`[data-id="${p.id}"]`);
    if (!e) {
      e = document.createElement('button');
      e.type = 'button';
      e.className = 'pc fly';
      setTimeout(() => e.classList.remove('fly'), 260);
      e.dataset.id = p.id;
      e.dataset.v = p.v;
      e.innerHTML = pic(p.v);
      e.setAttribute('aria-label', t().back(t().pesos(p.v)));
      e.style.width = s.w + 'px';
      e.style.height = s.h + 'px';
      e.style.transform = tillSpot(p.v, s.w, s.h);
      box.append(e);
      e.getBoundingClientRect();
    }
    e.style.zIndex = i;
    e.style.width = s.w + 'px';
    e.style.height = s.h + 'px';
    e.style.transform = `translate(${s.x}px,${s.y}px)`;
  });
  $('#clr').hidden = !T.tray.length || T.won;
}
/** long numbers get smaller type so they never leave their half of the screen */
const number = (el, n) => {
  const s = peso(n);
  el.textContent = s;
  el.style.setProperty('--k', Math.min(1, 4.2 / s.length));
};
/** breaks a long number between words, never inside "seventy-eight" */
const words = (el, n) =>
  (el.innerHTML = t()
    .word(n)
    .split(' ')
    .map((w) => `<span>${w}</span>`)
    .join(' '));
function drawSum() {
  number($('#sum'), total());
  $('#say').className = 'word';
  if (T.tray.length) words($('#say'), total());
  else $('#say').textContent = '';
}
function drawRow(n = S.row.length) {
  $('#row').innerHTML = Array.from(
    { length: ROW },
    (_, i) => `<span class="${i < n ? 'full' : ''}">${STAR}</span>`,
  ).join('');
  $('#row').setAttribute('aria-label', t().row(n));
}
function drawTill(news = []) {
  const have = moneyAt(S.open),
    key = (v) =>
      `<button type="button" id="m${v}" data-v="${v}" class="${news.includes(v) ? 'new' : ''}" aria-label="${t().pesos(v)}">${pic(v)}${v < 50 ? `<span>${peso(v)}</span>` : ''}</button>`,
    coins = have.filter((v) => v < 50),
    bills = have.filter((v) => v >= 50);
  $('#coins').innerHTML = coins.map(key).join('');
  $('#bills').innerHTML = bills.map(key).join('');
  $('#app').dataset.coins = coins.length;
  $('#app').dataset.bills = bills.length;
}
function drawDone() {
  $('#done').innerHTML = T.won ? t().next + GO : t().done + TICK;
  $('#app').classList.toggle('won', T.won);
}
/** everything that is words, for when the language changes */
function drawWords() {
  const w = t();
  document.documentElement.lang = lang();
  $('#make').textContent = w.make;
  $('#got').textContent = w.have;
  $('#lead').textContent = w.lead;
  $('#how').textContent = S.stars ? w.so(S.stars, STEPS[S.step].to) : w.how;
  $('#play').innerHTML = w.play + GO;
  $('#reset').hidden = !S.stars;
  $('#reset').textContent = w.reset;
  $('#lang').hidden = !pinoy();
  for (const b of $$('#lang button')) b.setAttribute('aria-pressed', b.dataset.l == lang());
  for (const [q, l] of [
    ['#home', w.home],
    ['#mute', w.sound],
    ['#clr', w.clear],
    ['#mat', w.tray],
    ['#till', w.till],
    ['#lang', w.lang],
  ])
    $(q).setAttribute('aria-label', l);
  $('#mute').setAttribute('aria-pressed', !S.mute);
}
function drawTurn(news) {
  number($('#n'), T.n);
  words($('#nw'), T.n);
  $('#goal').setAttribute('aria-label', t().again(t().pesos(T.n)));
  drawRow(S.row.length + (T.won ? 1 : 0));
  drawTill(news);
  drawTray();
  drawSum();
  drawDone();
}

/* pointing at what to tap, when it has been quiet or a second try missed */
let quiet;
function wait() {
  clearTimeout(quiet);
  if (T && $('#app').classList.contains('play') && !document.hidden)
    quiet = setTimeout(() => {
      hint();
      wait();
    }, IDLE);
}
function hint() {
  const d = T.n - total();
  let e = $('#done');
  if (!T.won && d > 0) e = $('#m' + fewest(d, moneyAt(S.open))[0]);
  if (!T.won && d < 0) {
    const p = T.tray.find((p) => p.v <= -d) || T.tray[T.tray.length - 1];
    e = $(`#laid [data-id="${p.id}"]`);
  }
  if (e.classList.contains('pc')) e = e.firstChild; // the piece itself is held in place by its own transform
  e.classList.remove('look');
  void e.offsetWidth;
  e.classList.add('look');
}

/* play */
function turn() {
  const news = [];
  if (S.row.length >= ROW) {
    if (S.row.filter(Boolean).length >= SURE && S.step < STEPS.length - 1) S.step++;
    S.row = [];
  }
  // two hard ones in a row: go back to smaller numbers, but keep the stars and the money
  if (S.hard > 1 && S.step) {
    S.step--;
    S.hard = 0;
  }
  while (S.open < S.step) news.push(...STEPS[++S.open].adds);
  save();
  T = { n: choose(), tray: [], tries: 0, won: false };
  recent = [T.n, ...recent].slice(0, 3);
  drawTurn(news);
  if (news.length) sound('new');
  prompt(news);
}
function prompt(news = []) {
  const w = t();
  speak((news.length ? w.fresh(news.map(w.pesos)) + ' ' : '') + w.prompt(w.pesos(T.n)));
  wait();
}
function add(v) {
  if (!T || T.won) return;
  T.tray.push({ id: ++id, v });
  T.tray.sort((a, b) => b.v - a.v || a.id - b.id);
  sound('tap', v);
  changed();
}
function take(which) {
  if (T.won || !which) return;
  T.tray = T.tray.filter((p) => p != which);
  sound('tap', which.v);
  changed();
}
function changed() {
  drawTray();
  drawSum();
  if (!still.matches)
    $('#sum').animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], {
      duration: 220,
      easing: 'ease-out',
    });
  speak(t().word(total()));
  wait();
}
function done() {
  if (!T || performance.now() < guard) return;
  if (T.won) return turn();
  const d = T.n - total(),
    w = t();
  wait();
  if (!T.tray.length) {
    prompt();
    return hint();
  }
  if (d) {
    T.tries++;
    const msg = d > 0 ? w.more : w.over,
      far = Math.abs(d);
    $('#say').textContent = msg(peso(far));
    $('#say').className = 'word tip';
    sound('hmm');
    speak(`${w.word(total())}. ${msg(w.pesos(far))}.`);
    if (!still.matches)
      $('#mat').animate(
        [
          { transform: 'none' },
          { transform: 'translateX(-6px)' },
          { transform: 'translateX(5px)' },
          { transform: 'none' },
        ],
        { duration: 300 },
      );
    if (T.tries > 1) hint();
    return;
  }
  T.won = true;
  guard = performance.now() + 900; // an excited double tap must not skip the good part
  drawTray();
  drawDone();
  $('#say').textContent = w.yes;
  $('#say').className = 'word yes';
  sound('yes');
  speak(w.right(w.pesos(T.n)));
  cheer(S.row.length);
  S.row.push(!T.tries);
  S.hard = T.tries > 1 ? S.hard + 1 : 0;
  S.stars++;
  save();
}
/** the money hops, and a star flies from the tray to its place at the top */
function cheer(i) {
  drawRow(i + 1);
  if (still.matches) return;
  $$('#laid .pc:not(.gone) img').forEach((e, k) =>
    e.animate([{ transform: 'none' }, { transform: 'translateY(-22%)' }, { transform: 'none' }], {
      duration: 380,
      delay: Math.min(k * 60, 700),
      easing: 'ease-in-out',
    }),
  );
  const star = $$('#row span')[i].firstChild,
    a = star.getBoundingClientRect(),
    b = $('#mat').getBoundingClientRect(),
    from = `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px)`;
  star.animate(
    [
      { transform: from + ' scale(0) rotate(-40deg)', easing: 'cubic-bezier(.2,.8,.3,1.3)' },
      { transform: from + ' scale(4.500)', offset: 0.35 },
      { transform: from + ' scale(4.500)', offset: 0.55, easing: 'cubic-bezier(.6,0,.3,1)' },
      { transform: 'none' },
    ],
    { duration: 1100 },
  );
}
function show(play) {
  $('#app').classList.toggle('play', play);
  $('#panel').inert = play;
  for (const q of ['#top', '#ask', '#mat', '#till']) $(q).inert = !play;
  drawWords();
  clearTimeout(quiet);
}

/* controls */
// Money answers the moment a finger lands, since small hands slide and press hard. Keyboards and screen readers only send a click.
const till = $('#till');
let landed = null;
till.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-v]');
  if (!b || e.button) return;
  landed = b;
  add(+b.dataset.v);
});
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => setTimeout(() => (landed = null)));
till.addEventListener('click', (e) => {
  const b = e.target.closest('[data-v]');
  if (b && b != landed) add(+b.dataset.v);
  landed = null;
});
// a tap in the tray takes back the nearest piece, however small the pieces have become
$('#laid').addEventListener('click', (e) => {
  let b = e.target.closest('.pc');
  if (!b && T) {
    let far = 28;
    for (const p of $$('#laid .pc:not(.gone)')) {
      const r = p.getBoundingClientRect(),
        d = Math.hypot(
          Math.max(r.left - e.clientX, 0, e.clientX - r.right),
          Math.max(r.top - e.clientY, 0, e.clientY - r.bottom),
        );
      if (d < far) [far, b] = [d, p];
    }
  }
  if (b) take(T.tray.find((p) => p.id == b.dataset.id));
});
$('#clr').addEventListener('click', () => {
  T.tray = [];
  sound('tap', 50);
  drawTray();
  drawSum();
  hush();
  wait();
});
$('#done').addEventListener('click', done);
$('#goal').addEventListener('click', () => prompt());
$('#play').addEventListener('click', () => {
  show(true);
  sound('tap', 1);
  if (!T || T.won) turn();
  else {
    drawTurn();
    prompt();
  }
});
$('#home').addEventListener('click', () => {
  hush();
  show(false);
});
$('#mute').addEventListener('click', () => {
  S.mute = !S.mute;
  if (S.mute) hush();
  save();
  drawWords();
  if (!S.mute) prompt();
});
$('#lang').addEventListener('click', (e) => {
  const l = e.target.dataset.l;
  if (!l) return;
  S.lang = l;
  save();
  drawWords();
  speak(t().lead);
});
$('#reset').addEventListener('click', (e) => {
  const b = e.target;
  if (b.textContent == t().reset) {
    b.textContent = t().sure;
    return setTimeout(() => (b.textContent = t().reset), 3000);
  }
  S = { ...fresh(), lang: S.lang, mute: S.mute };
  T = null;
  recent = [];
  $('#laid').textContent = '';
  save();
  drawWords();
});
addEventListener('contextmenu', (e) => e.preventDefault()); // a long press on money is not a menu
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hush();
  wait();
});
synth?.addEventListener?.('voiceschanged', drawWords);
const fit = () => {
  // the height that is really visible, which vh gets wrong on phones
  $('#app').style.setProperty('--h', $('#app').clientHeight / 100 + 'px');
  if (T) drawTray();
};
new ResizeObserver(fit).observe($('#app'));

/* start */
$('#hero').innerHTML =
  [1000, 500, 200, 100, 50]
    .map((v, i) => `<img class="bill" src="${src(v)}" alt="" style="transform:rotate(${-22 + i * 9.5}deg)">`)
    .join('') +
  [
    [20, 54, 23, 18],
    [10, 69, 20.5, 9],
    [5, 81, 18.5, 21],
    [1, 63, 16.5, 2],
  ]
    .map(
      ([v, x, w, y]) =>
        `<img class="coin" src="${src(v)}" alt="" style="left:${x}%;width:${w}%;bottom:${y}%">`,
    )
    .join('');
fit();
show(false);
