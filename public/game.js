// Play Money: customers ask for an amount, and you make it with bills and coins that never run out.
// It is Sukli without the change, for 5 year olds.
//
// S is what is remembered between visits. T is the number being made right now. Money is a number (500 to 1).

const $ = (s) => document.querySelector(s),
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

/* everything the game says, in both languages. p is an amount: "₱7" on screen and "seven pesos" out loud. */
const TEXT = {
  en: {
    word: english,
    pesos: (n) => english(n) + (n == 1 ? ' peso' : ' pesos'),
    ask: [(p) => `${p}, please!`, (p) => `Can I have ${p}?`],
    thanks: ['Thank you!', 'Yes! Thank you!', 'That’s right. Thanks!'],
    more: (p) => `${p} more, please.`,
    over: (p) => `That’s ${p} too much.`,
    fresh: (l) => `New money! ${l.join(' and ')}.`,
    later: 'That one comes later!',
    wants: 'Wants',
    have: 'You have',
    hint: 'Your money goes here',
    give: 'Give',
    start: 'Open the store',
    go: 'Continue',
    lead: 'Customers ask for an amount. Give it to them in bills and coins.',
    how: ['Tap money to lay it out or take it back.', 'Any way that adds up is right.'],
    far: 'Numbers start small and grow to ₱1,000.',
    so: (s, to) => `${s} ${s == 1 ? 'star' : 'stars'} so far. Numbers now go up to ${peso(to)}.`,
    reset: 'Start over',
    sure: 'Tap again to start over',
    other: 'Filipino',
    close: 'Close',
    sound: 'Sound',
    clear: 'Take everything back',
    back: (p) => `Take back ${p}`,
    again: 'Hear it again',
    stars: (n) => `${n} ${n == 1 ? 'star' : 'stars'}`,
    cust: 'Customer',
    order: 'Amount',
    tray: 'Money you are giving',
    till: 'Cash drawer',
  },
  fil: {
    word: filipino,
    pesos: (n) => link(filipino(n)) + ' piso',
    ask: [(p) => `${p} nga po!`],
    thanks: ['Salamat po!', 'Tama! Salamat po!', 'Ayos! Salamat.'],
    more: (p) => `Kulang po ng ${p}.`,
    over: (p) => `Sobra po ng ${p}.`,
    fresh: (l) => `Bagong pera! ${l.join(' at ')}.`,
    later: 'Mamaya na ’yan!',
    wants: 'Kailangan',
    have: 'Meron ka',
    hint: 'Dito ang pera mo',
    give: 'Ibigay',
    start: 'Buksan ang tindahan',
    go: 'Ituloy',
    lead: 'May hinihinging halaga ang bawat suki. Ibigay ito sa papel at barya.',
    how: ['Pindutin ang pera para ilatag o ibalik.', 'Tama basta sakto ang kabuuan.'],
    far: 'Maliit muna ang numero, tapos lalaki hanggang ₱1,000.',
    so: (s, to) => `${s} star na. Hanggang ${peso(to)} na ang mga numero.`,
    reset: 'Ulit sa umpisa',
    sure: 'Pindutin ulit para umulit',
    other: 'English',
    close: 'Isara',
    sound: 'Tunog',
    clear: 'Ibalik lahat',
    back: (p) => `Ibalik ang ${p}`,
    again: 'Pakinggan ulit',
    stars: (n) => `${n} star`,
    cust: 'Suki',
    order: 'Halaga',
    tray: 'Perang ibibigay mo',
    till: 'Kaha',
  },
};
const pick = (a) => a[(Math.random() * a.length) | 0],
  upper = (s) => s[0].toUpperCase() + s.slice(1);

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
    if (k == 'open') [523, 784].forEach((f, i) => tone(f, 0.26, 0.06, i * 0.11));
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

/* the people in line, from Sukli */
const TONE = ['#c7d8ce', '#e2d5bf', '#c9d4df', '#e3cdc6', '#d3cfe0', '#dcdcc4'],
  GROWN = [
    'Aling Rosa',
    'Mang Ben',
    'Lola Caring',
    'Kuya Jun',
    'Ate Liza',
    'Mang Tonyo',
    'Aling Cora',
    'Tita Baby',
    'Lolo Pidong',
    'Kuya Marlon',
  ],
  KIDS = ['Totoy', 'Nene', 'Bong', 'Ging'];
let line = [],
  came = 0;
const mouth = (c) =>
    `M-7.500 ${(7.5 - c * 0.25).toFixed(1)}Q0 ${(7.5 + c).toFixed(1)} 7.500 ${(7.5 - c * 0.25).toFixed(1)}`,
  face = (p, c = 4) =>
    `<svg viewBox="-25 -25 50 50"><g transform="scale(${p.kid ? 0.84 : 1})"><circle r="24" fill="${TONE[p.tone]}"/><g fill="#14201b"><circle cx="-8" cy="-4" r="2.500"/><circle cx="8" cy="-4" r="2.500"/></g><path id="mo" d="${mouth(c)}" fill="none" stroke="#14201b" stroke-width="2.200" stroke-linecap="round"/></g></svg>`;
/** keeps four people in line, no two with the same name */
function queue() {
  while (line.length < 4) {
    const kid = Math.random() < 0.27,
      names = (kid ? KIDS : GROWN).filter((n) => !line.some((p) => p.name == n));
    line.push({ name: pick(names), kid, tone: (came * 5 + (came >> 2)) % 6 });
    came++;
  }
}
const smile = (c) => $('#who #mo').setAttribute('d', mouth(c));

/* drawing */
const DRAWER = [1000, 500, 200, 100, 50, 20, 10, 5, 1],
  src = (v) => (v < 50 ? 'c' : 'n') + v + '.webp',
  pic = (v) => `<img src="${src(v)}" alt="" class="${v < 50 ? 'coin' : 'bill'}" draggable="false">`,
  still = matchMedia('(prefers-reduced-motion:reduce)');
const size = (v, u) => {
  const h = u * (v >= 50 ? 0.76 : { 1: 0.78, 5: 0.84, 10: 0.89, 20: 0.96 }[v]);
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
  for (let u = Math.min(W / 3.2, H * 0.94, 110); ; u *= 0.94) {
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
function drawTray() {
  const box = $('#laid'),
    spots = arrange(
      T.tray.map((p) => p.v),
      box.clientWidth,
      box.clientHeight,
    ),
    live = new Set(T.tray.map((p) => '' + p.id));
  for (const e of [...box.children]) if (!live.has(e.dataset.id) && !e.classList.contains('gone')) e.remove();
  T.tray.forEach((p, i) => {
    const s = spots[i],
      to = `translate(${s.x}px,${s.y}px)`;
    let e = box.querySelector(`[data-id="${p.id}"]`);
    if (!e) {
      e = document.createElement('button');
      e.type = 'button';
      e.className = 'pc new';
      e.dataset.id = p.id;
      e.innerHTML = pic(p.v);
      e.setAttribute('aria-label', t().back(t().pesos(p.v)));
      e.style.transform = to + ' translateY(16px)';
      box.append(e);
      e.getBoundingClientRect();
      e.classList.remove('new');
    }
    e.style.zIndex = i;
    e.style.width = s.w + 'px';
    e.style.height = s.h + 'px';
    e.style.transform = to;
  });
  $('#hint').hidden = T.tray.length > 0;
  $('#clr').hidden = !T.tray.length || T.won;
  $('#laid').inert = T.won;
}
/** long numbers get smaller type so they never leave their half of the screen */
const number = (el, n) => {
  const s = peso(n);
  el.textContent = s;
  el.style.setProperty('--k', Math.min(1, 4.4 / s.length));
};
/** breaks a long number between words, never inside "seventy-eight" */
const words = (el, n) =>
  (el.innerHTML = t()
    .word(n)
    .split(' ')
    .map((w) => `<span>${w}</span>`)
    .join(' '));
function drawSum() {
  const n = total();
  number($('#sum'), n);
  if (n) words($('#sw'), n);
  else $('#sw').textContent = '';
  $('#give').textContent = t().give + (n ? ' ' + peso(n) : '');
}
const say = (text, mood = '') => {
  $('#say').textContent = upper(text);
  $('#say').className = mood;
};
const gain = (text) => {
  const s = document.createElement('span');
  s.textContent = text;
  $('#gain').replaceChildren(s);
};
function drawStars() {
  $('#count').textContent = S.stars;
  $('#stars').setAttribute('aria-label', t().stars(S.stars));
}
/** Money that hasn't come yet is faint, except the ₱1,000 bill, which only joins at the end. */
function drawTill(news = []) {
  const have = moneyAt(S.open);
  for (const v of DRAWER) {
    const b = $('#m' + v);
    b.hidden = v == 1000 && !have.includes(v);
    b.className = !have.includes(v) ? 'later' : news.includes(v) ? 'fresh' : '';
    b.setAttribute('aria-label', t().pesos(v));
  }
  $('#app').dataset.bills = have.includes(1000) ? 5 : 4;
}
function drawPeople() {
  const [p, ...rest] = line;
  $('#who').innerHTML = face(p);
  $('#who').className = '';
  void $('#who').offsetWidth;
  $('#who').className = 'pop';
  $('#line').innerHTML = rest.map((q) => face(q).replace(' id="mo"', '')).join('');
  $('#name').textContent = p.name;
}
/** everything that is words, for when the language changes */
function drawWords() {
  const w = t();
  document.documentElement.lang = lang();
  for (const [q, text] of [
    ['#close', w.close],
    ['#wants', w.wants],
    ['#have', w.have],
    ['#hint', w.hint],
    ['#lead', w.lead],
    ['#lang', w.other],
    ['#reset', w.reset],
    ['#start', T ? w.go : w.start],
  ])
    $(q).textContent = text;
  $('#how').innerHTML = [...w.how, S.stars ? w.so(S.stars, STEPS[S.step].to) : w.far]
    .map((l) => `<li>${l}</li>`)
    .join('');
  $('#lang').hidden = !pinoy();
  $('#reset').hidden = !S.stars;
  $('#more').hidden = !pinoy() && !S.stars;
  for (const [q, label] of [
    ['#mute', w.sound],
    ['#clr', w.clear],
    ['#again', w.again],
    ['#cust', w.cust],
    ['#order', w.order],
    ['#mat', w.tray],
    ['#till', w.till],
  ])
    $(q).setAttribute('aria-label', label);
  $('#mute').setAttribute('aria-pressed', !S.mute);
}
function drawTurn(news) {
  $('#app').classList.toggle('big', S.step > 3);
  number($('#n'), T.n);
  words($('#nw'), T.n);
  drawPeople();
  drawStars();
  drawTill(news);
  drawTray();
  drawSum();
  say(t().ask[T.how % t().ask.length](peso(T.n)));
}

/* pointing at what to tap, when it has been quiet or a second try missed */
let quiet;
function wait() {
  clearTimeout(quiet);
  if (T && !T.won && $('#app').classList.contains('play') && !document.hidden)
    quiet = setTimeout(() => {
      hint();
      wait();
    }, IDLE);
}
function hint() {
  const d = T.n - total();
  let e = $('#give');
  if (d > 0) e = $('#m' + fewest(d, moneyAt(S.open))[0]);
  if (d < 0) {
    const p = T.tray.find((p) => p.v <= -d) || T.tray[T.tray.length - 1];
    e = $(`#laid [data-id="${p.id}"]`).firstChild; // the piece itself is held in place by its own transform
  }
  e.classList.remove('look');
  void e.offsetWidth;
  e.classList.add('look');
}

/* play */
let leaving;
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
  queue();
  T = { n: choose(), how: (Math.random() * 2) | 0, tray: [], tries: 0, won: false };
  recent = [T.n, ...recent].slice(0, 3);
  drawTurn(news);
  if (news.length) {
    sound('new');
    gain('+ ' + news.map(peso).join(' '));
  }
  prompt(news);
}
function prompt(news = []) {
  const w = t();
  speak(
    (news.length ? w.fresh(news.map(w.pesos)) + ' ' : '') + upper(w.ask[T.how % w.ask.length](w.pesos(T.n))),
  );
  wait();
}
function add(v) {
  if (!T || T.won) return;
  if (!moneyAt(S.open).includes(v)) {
    say(t().later);
    speak(t().later);
    return wait();
  }
  T.tray.push({ id: ++id, v });
  T.tray.sort((a, b) => b.v - a.v || a.id - b.id);
  sound('tap', v);
  changed();
}
function changed() {
  drawTray();
  drawSum();
  if (!still.matches)
    $('#sum').animate([{ transform: 'scale(1.14)' }, { transform: 'none' }], {
      duration: 200,
      easing: 'ease-out',
    });
  speak(t().word(total()));
  wait();
}
function give() {
  if (!T || T.won) return;
  const d = T.n - total(),
    w = t();
  if (!T.tray.length) {
    prompt();
    return hint();
  }
  if (d) {
    const msg = d > 0 ? w.more : w.over,
      far = Math.abs(d);
    T.tries++;
    say(msg(peso(far)), 'bad');
    smile(-2);
    sound('hmm');
    speak(`${w.word(total())}. ${upper(msg(w.pesos(far)))}`);
    if (!still.matches)
      $('#mat').animate(
        [
          { transform: 'none' },
          { transform: 'translateX(-5px)' },
          { transform: 'translateX(4px)' },
          { transform: 'none' },
        ],
        { duration: 300 },
      );
    if (T.tries > 1) hint();
    return wait();
  }
  const thanks = pick(w.thanks);
  T.won = true;
  S.row.push(!T.tries);
  S.hard = T.tries > 1 ? S.hard + 1 : 0;
  S.stars++;
  save();
  clearTimeout(quiet);
  say(thanks, 'good');
  smile(8);
  gain('+1');
  drawStars();
  drawTray();
  sound('yes');
  speak(thanks);
  leaving = setTimeout(leave, 1900);
}
/** the customer takes the money and the next one steps up */
function leave() {
  for (const e of $('#laid').children) {
    e.classList.add('gone');
    e.style.transform += ' translateY(-46px)';
    setTimeout(() => e.remove(), 260);
  }
  line.shift();
  turn();
}
function show(play) {
  $('#app').classList.toggle('play', play);
  $('#panel').inert = play;
  for (const q of ['#top', '#cust', '#order', '#mat', '#till']) $(q).inert = !play;
  drawWords();
  clearTimeout(quiet);
  clearTimeout(leaving);
}

/* controls */
$('#till').addEventListener('click', (e) => {
  const v = e.target.closest('button')?.dataset.v;
  if (v) add(+v);
});
$('#laid').addEventListener('click', (e) => {
  const p = T?.tray.find((p) => p.id == e.target.closest('.pc')?.dataset.id);
  if (!p || T.won) return;
  T.tray = T.tray.filter((q) => q != p);
  sound('tap', p.v);
  changed();
});
$('#clr').addEventListener('click', () => {
  T.tray = [];
  drawTray();
  drawSum();
  hush();
  wait();
});
$('#give').addEventListener('click', give);
$('#again').addEventListener('click', () => {
  if (T.won) return;
  say(t().ask[T.how % t().ask.length](peso(T.n)));
  prompt();
});
$('#start').addEventListener('click', () => {
  show(true);
  sound('open');
  if (!T) turn();
  else if (T.won) leave();
  else {
    drawTurn();
    prompt();
  }
});
$('#close').addEventListener('click', () => {
  hush();
  show(false);
});
$('#mute').addEventListener('click', () => {
  S.mute = !S.mute;
  if (S.mute) hush();
  save();
  drawWords();
});
$('#lang').addEventListener('click', () => {
  S.lang = lang() == 'fil' ? 'en' : 'fil';
  save();
  drawWords();
  speak(t().lead);
});
$('#reset').addEventListener('click', (e) => {
  const b = e.target;
  if (b.textContent != t().sure) {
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
const key = (v) =>
  `<button type="button" id="m${v}" data-v="${v}">${pic(v)}${v < 50 ? `<span>${peso(v)}</span>` : ''}</button>`;
$('#bills').innerHTML = DRAWER.slice(0, 5).map(key).join('');
$('#coins').innerHTML = DRAWER.slice(5).map(key).join('');
$('#hero').innerHTML =
  [1000, 500, 200, 100, 50]
    .map((v, i) => `<img class="bill" src="${src(v)}" alt="" style="transform:rotate(${-22 + i * 9.5}deg)">`)
    .join('') +
  [
    [20, 54, 23, 13],
    [10, 69, 20.5, 3],
    [5, 81, 18.5, 16],
    [1, 63, 16.5, -5],
  ]
    .map(([v, x, w, y]) => `<img src="${src(v)}" alt="" style="left:${x}%;width:${w}%;bottom:${y}%">`)
    .join('');
fit();
show(false);
