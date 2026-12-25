// Serves the game to a test browser. The game keeps its state private, so the served copy
// (never the file) also puts its inner parts on window.__t for the checks to use.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '../public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};
const MARK = '/* start */';
const HOOK =
  'window.__t={get S(){return S},get T(){return T},STEPS,moneyAt,fewest,choose,arrange,english,filipino,link,turn,drawTurn,hint,total,show,rest(){guard=0}};\n';

exports.OUT = path.join(__dirname, 'shots/');
fs.mkdirSync(exports.OUT, { recursive: true });
exports.launch = () => chromium.launch();
exports.serve = () =>
  new Promise((ready) => {
    const server = http.createServer((req, res) => {
      const name = req.url.split('?')[0] === '/' ? 'index.html' : path.basename(req.url);
      const file = path.join(ROOT, name);
      if (!fs.existsSync(file)) return res.writeHead(404).end();
      let body = fs.readFileSync(file);
      if (name === 'game.js') {
        body = body.toString();
        if (!body.includes(MARK)) throw Error('game.js lost its "' + MARK + '" line, which the checks need');
        body = body.replace(MARK, HOOK + MARK);
      }
      res
        .writeHead(200, { 'content-type': TYPES[path.extname(name)] || 'application/octet-stream' })
        .end(body);
    });
    server.listen(0, () =>
      ready({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }),
    );
  });
exports.watch = (page, log, tag) => {
  page.on(
    'console',
    (m) => ['error', 'warning'].includes(m.type()) && log.push(`${tag} ${m.type()}: ${m.text()}`),
  );
  page.on('pageerror', (e) => log.push(`${tag} pageerror: ${e.stack}`));
};
/** a pretend voice that writes down what it is told to say, with or without Filipino */
exports.voice = (page, filipino) =>
  page.addInitScript((filipino) => {
    window.__said = [];
    const voices = [
      { lang: 'en-US', name: 'English' },
      ...(filipino ? [{ lang: 'fil_PH', name: 'Filipino' }] : []),
    ];
    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text;
      }
    };
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        speaking: false,
        pending: false,
        getVoices: () => voices,
        cancel() {},
        speak: (u) => window.__said.push({ text: u.text, lang: u.lang }),
      },
    });
  }, filipino);
