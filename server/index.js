#!/usr/bin/env node
// The one command: serves the pages, runs the room, prints the join link and QR code.
//   npm start            (options: --port 3210  --no-open  --new  --data <folder>  --cards <folder>)
import http from 'node:http';
import os from 'node:os';
import { readdirSync, readFileSync, writeFileSync, renameSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import qrcode from 'qrcode-generator';
import { GAME_NAME, DEFAULT_LOOK, MOVE_SEND_MS, MOVE_DIGITS } from '../shared/config.js';
import { loadCards } from './cards.js';
import * as game from './game.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (name) => argv.includes('--' + name);
const opt = (name, fallback) => { const i = argv.indexOf('--' + name); return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback; };
const DATA_DIR = path.resolve(opt('data', path.join(ROOT, '.data')));
const SAVE_FILE = path.join(DATA_DIR, 'room.json');
const STALE_MS = 6 * 60 * 60 * 1000; // a saved game older than this is last night's: start fresh
let port = Number(opt('port', process.env.PORT || 3210));
const fixedPort = argv.includes('--port');

const cards = flag('cards') ? loadCards(pathToFileURL(path.resolve(opt('cards', '')) + path.sep)) : loadCards(); // --cards <folder>: another pair of decks (the layout check uses the longest cards)
const ctx = () => ({ now: Date.now(), rand: Math.random, cards });

// ---------- the room, kept on disk so a restart picks up at the same point ----------
let room = null;
if (!flag('new') && existsSync(SAVE_FILE)) {
  try {
    const saved = JSON.parse(readFileSync(SAVE_FILE, 'utf8'));
    if (saved.v === 1 && Date.now() - saved.savedAt < STALE_MS) { room = saved; game.afterRestart(room, Date.now()); }
  } catch (e) { console.error('Could not read the saved game, starting fresh:', e.message); }
}
if (!room) room = game.createRoom(ctx());

let saveTimer = null;
function saveNow() {
  clearTimeout(saveTimer); saveTimer = null;
  room.savedAt = Date.now();
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(SAVE_FILE + '.tmp', JSON.stringify(room));
  renameSync(SAVE_FILE + '.tmp', SAVE_FILE);
}
const saveSoon = (ms) => { if (!saveTimer) saveTimer = setTimeout(saveNow, ms); };

// ---------- the join link ----------
function lanAddress() {
  const nets = os.networkInterfaces();
  const names = Object.keys(nets).sort((a, b) => (a === 'en0' ? -1 : b === 'en0' ? 1 : 0));
  for (const n of names) for (const i of nets[n] || []) if (i.family === 'IPv4' && !i.internal) return i.address;
  return 'localhost';
}
const joinUrl = () => `http://${lanAddress()}:${port}`;
function qrModules(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount();
  return { n, dark: (r, c) => r >= 0 && c >= 0 && r < n && c < n && q.isDark(r, c) };
}
function qrSvg(text) {
  const { n, dark } = qrModules(text);
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (dark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
function qrTerminal(text) {
  const { n, dark } = qrModules(text);
  let out = '';
  for (let r = -2; r < n + 2; r += 2) {
    out += '  \x1b[47m\x1b[30m';
    for (let c = -2; c < n + 2; c++) {
      const top = dark(r, c), bottom = dark(r + 1, c);
      out += top && bottom ? '█' : top ? '▀' : bottom ? '▄' : ' ';
    }
    out += '\x1b[0m\n';
  }
  return out;
}

// ---------- pages ----------
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.json': 'application/json', '.ico': 'image/x-icon',
};
const COMPRESS = new Set(['.html', '.js', '.css', '.svg', '.json']);
const fileCache = new Map();
// Snapshot the small asset tree together so each module imports the same edition as its page.
let assets;
function readAssets() {
  const files = new Map(), hash = createHash('sha256');
  function visit(dir) {
    for (const item of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const file = path.join(dir, item.name);
      if (item.isDirectory()) visit(file);
      else if (item.isFile()) {
        const body = readFileSync(file);
        files.set(file, body);
        hash.update(path.relative(ROOT, file) + '\0' + body.length + '\0').update(body);
      }
    }
  }
  visit(path.join(ROOT, 'client')); visit(path.join(ROOT, 'shared'));
  const version = hash.digest('hex').slice(0, 20);
  if (assets?.version !== version) {
    assets = { version, files };
    fileCache.clear();
  }
}
function loadFile(file, look, version) {
  const key = file + '|' + look + '|' + version;
  const hit = fileCache.get(key);
  let body, mtime;
  if (version) {
    if (hit) return hit;
    body = assets.files.get(file);
    if (!body) return null;
  } else {
    let st;
    try { st = statSync(file); } catch { return null; }
    if (!st.isFile()) return null;
    mtime = st.mtimeMs;
    if (hit && hit.mtime === mtime) return hit;
    body = readFileSync(file);
  }
  const ext = path.extname(file), suffix = '?v=' + version;
  if (ext === '.html') {
    body = Buffer.from(body.toString().replaceAll('%GAME_NAME%', GAME_NAME).replaceAll('%LOOK%', look)
      .replace(/((?:href|src)="\/[^"]+\.(?:css|js))"/g, '$1' + suffix + '"'));
  } else if (version && ext === '.js') {
    // Includes relative imports and the template literal that selects the look.
    body = Buffer.from(body.toString().replace(/(\bfrom\s+|\bimport\(\s*)(['"`])((?:\/|\.\.?\/)[^'"`\n]+\.js)\2/g,
      (_, start, quote, spec) => start + quote + spec + suffix + quote));
  } else if (version && ext === '.css') {
    body = Buffer.from(body.toString().replace(/url\((\/[^)]+)\)/g, 'url($1' + suffix + ')'));
  }
  const entry = {
    mtime, body, type: TYPES[ext] || 'application/octet-stream',
    gz: COMPRESS.has(ext) ? gzipSync(body, { level: 9 }) : null,
    etag: '"' + createHash('sha1').update(body).digest('base64url').slice(0, 16) + '"',
  };
  fileCache.set(key, entry);
  return entry;
}
function send(req, res, entry, immutable) {
  const headers = { 'Content-Type': entry.type, 'Cache-Control': immutable ? 'max-age=31536000, immutable' : 'no-cache', ETag: entry.etag, Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === entry.etag) { res.writeHead(304, headers); return res.end(); }
  const gz = entry.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (gz) headers['Content-Encoding'] = 'gzip';
  const body = gz ? entry.gz : entry.body;
  headers['Content-Length'] = body.length;
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}
const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    let p = decodeURIComponent(url.pathname);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    if (p === '/qr.svg') {
      const body = Buffer.from(qrSvg(joinUrl()));
      res.writeHead(200, { 'Content-Type': TYPES['.svg'], 'Cache-Control': 'no-store', 'Content-Length': body.length });
      return res.end(body);
    }
    let file, look = '';
    const page = p === '/' || p === '/screen' || p === '/index.html';
    if (page) {
      file = path.join(ROOT, 'client', 'index.html');
      // the page is written for one look: the one asked for with ?look=, if that folder exists, else the default
      const asked = url.searchParams.get('look') || '';
      look = /^[a-z0-9-]+$/.test(asked) && existsSync(path.join(ROOT, 'client', 'look', asked, 'look.js')) ? asked : DEFAULT_LOOK;
    }
    else if (p.startsWith('/shared/')) file = path.join(ROOT, p);
    else file = path.join(ROOT, 'client', p);
    const okRoot = file.startsWith(path.join(ROOT, 'client') + path.sep) || file.startsWith(path.join(ROOT, 'shared') + path.sep);
    const requested = url.searchParams.get('v');
    if (page || (requested && !assets)) readAssets();
    const version = page || (requested && requested === assets?.version) ? assets.version : '';
    const entry = okRoot ? loadFile(file, look, version) : null;
    if (!entry) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    send(req, res, entry, !page && !!version);
  } catch (e) {
    console.error('Page request failed:', e);
    res.writeHead(500); res.end();
  }
});

// ---------- phones and screens ----------
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
const sockets = new Set();
const playerOf = (ws) => (ws.pid ? game.byId(room, ws.pid) : null);

let viewAt = Date.now(); // the moment of the last look at the room; every view of one rev is worked out at this moment
function sendView(ws, now = viewAt) {
  if (ws.readyState === 1 && ws.role) ws.send(JSON.stringify(game.viewFor(room, playerOf(ws), now, ws.secret)));
}
let deadlineTimer = null;
// Call after anything changed: lets due things happen, saves, tells every screen, sets the next alarm.
function changed() {
  const c = ctx();
  while (game.tick(room, c)) { /* a hold finishing can lead straight to a reveal */ }
  saveSoon(100);
  viewAt = c.now;
  for (const ws of sockets) sendView(ws);
  clearTimeout(deadlineTimer);
  const at = game.nextDeadline(room, c.now);
  if (at !== null) deadlineTimer = setTimeout(() => { room.rev += 1; changed(); }, Math.max(1, at - Date.now()));
}
function refreshPresence(p) {
  if (!p) return false;
  let on = false;
  for (const ws of sockets) if (ws.pid === p.id && ws.visible) on = true;
  return game.setOnline(room, p, on, Date.now());
}

// Prefix each five-digit sample with its seat; up to 31 seats need just one digit.
const movePending = new Map();
let moveTimer = null, nextFlush = 0;
function flushMoves() {
  clearTimeout(moveTimer); moveTimer = null;
  const now = performance.now(), gap = Math.max(MOVE_SEND_MS, 1000 / 30);
  nextFlush = Math.max(nextFlush + gap, now + gap - 2);
  const msg = 'm' + [...movePending.values()].join('');
  movePending.clear();
  for (const ws of sockets) if (ws.readyState === 1 && ws.role) ws.send(msg);
}

function greet(ws, role, secret) {
  ws.role = role === 'screen' ? 'screen' : 'phone';
  ws.secret = ws.role === 'phone' && typeof secret === 'string' ? secret : null;
  const p = ws.secret ? game.bySecret(room, ws.secret) : null;
  ws.pid = p ? p.id : null;
  ws.send(JSON.stringify({ t: 'hi', name: GAME_NAME, url: joinUrl() }));
  if (refreshPresence(p)) changed(); else sendView(ws);
}

function onMessage(ws, text) {
  if (text[0] === 'm') { // "m512": this phone's marker moved to 512
    const p = playerOf(ws);
    const stamped = /^m![A-Za-z0-9_-]{5}$/.test(text);
    const v = stamped ? (MOVE_DIGITS.indexOf(text[2]) << 4) + (MOVE_DIGITS.indexOf(text[3]) >> 2)
      : /^m\d{1,4}$/.test(text) ? Number(text.slice(1)) : NaN;
    const r = game.setMarker(room, p, v, Date.now());
    if (!r) return;
    let seat = p.seat, prefix = MOVE_DIGITS[seat % 32];
    while ((seat = Math.floor(seat / 32)) > 0) prefix = MOVE_DIGITS[32 + seat % 32] + prefix;
    let payload = text.slice(2);
    if (!stamped) {
      const sample = (v << 20) + ((Date.now() % 1024) << 10) + 512;
      payload = '';
      for (let shift = 24; shift >= 0; shift -= 6) payload += MOVE_DIGITS[(sample >>> shift) & 63];
    }
    movePending.set(p.seat, prefix + payload);
    // Passed on at once when a batch is due, so a lone finger never waits; at most 30 batches a second.
    const wait = nextFlush - performance.now();
    if (wait <= 2) flushMoves();
    else if (!moveTimer) moveTimer = setTimeout(flushMoves, wait);
    saveSoon(1000);
    if (r.view) changed();
    return;
  }
  let msg;
  try { msg = JSON.parse(text); } catch { return; }
  if (!msg || typeof msg !== 'object') return;
  const refuse = (why, extra) => ws.send(JSON.stringify({ t: 'no', n: msg.n, why, ...extra }));
  if (msg.t === 'hello') {
    greet(ws, msg.role, msg.s);
    return;
  }
  if (!ws.role) return;
  if (msg.t === 'ping') return ws.send(JSON.stringify({ t: 'pong', n: msg.n, now: Date.now() }));
  if (msg.t === 'vis') { ws.visible = msg.on !== false; if (refreshPresence(playerOf(ws))) changed(); return; }
  if (ws.role !== 'phone') return;
  if (msg.t === 'join') {
    const why = game.join(room, ws.secret, msg.name, ctx(), msg.claim === true);
    if (why === 'seat_away') return refuse(why, { name: game.byName(room, msg.name).name }); // the phone asks "Is that you?"
    if (why) return refuse(why);
    const p = game.bySecret(room, ws.secret);
    for (const other of sockets) if (other !== ws && other.pid === p.id) other.pid = null; // a seat taken back by name
    ws.pid = p.id;
    refreshPresence(p);
    return changed();
  }
  if (msg.t === 'do') {
    const why = game.act(room, playerOf(ws), msg.m, msg.a, ctx());
    if (why) return refuse(why);
    return changed();
  }
}

wss.on('connection', (ws, req) => {
  ws.role = null; ws.pid = null; ws.visible = true; ws.alive = true;
  sockets.add(ws);
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', (data, isBinary) => {
    if (isBinary) return;
    try { onMessage(ws, data.toString()); } catch (e) { console.error('Message failed:', e); }
  });
  ws.on('close', () => { sockets.delete(ws); if (refreshPresence(playerOf(ws))) changed(); });
  ws.on('error', () => {});
  const query = new URL(req.url, 'http://x').searchParams, role = query.get('r');
  ws.visible = query.get('h') !== '1'; // opened with its screen off
  if (role === 'phone' || role === 'screen') greet(ws, role, query.get('s'));
});
// A phone that dropped off the Wi-Fi without saying goodbye is noticed within 8 seconds.
setInterval(() => {
  for (const ws of sockets) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    try { ws.ping(); } catch { /* closing */ }
  }
}, 4000).unref();

// ---------- start ----------
function listen() {
  server.listen(port, '0.0.0.0');
}
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE' && !fixedPort && port < 3230) { port += 1; return listen(); }
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. Is the game already running?` : e);
  process.exit(1);
});
server.on('listening', () => {
  const url = joinUrl(), screen = `http://localhost:${port}/screen`;
  console.log(`\n  ${GAME_NAME} is running.\n`);
  console.log(`  Phones: scan this, or open  ${url}\n`);
  console.log(qrTerminal(url));
  console.log(`  Big screen (this laptop or a TV): ${screen}`);
  if (room.players.length) console.log(`  Picked up the saved game (${room.players.length} players). For a clean start: npm start -- --new`);
  console.log('  To stop: Ctrl+C\n');
  if (!flag('no-open')) { const [cmd, ...a] = process.platform === 'darwin' ? ['open'] : process.platform === 'win32' ? ['cmd', '/c', 'start', ''] : ['xdg-open']; execFile(cmd, [...a, screen], () => {}); }
  changed();
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { try { saveNow(); } catch { /* best effort */ } process.exit(0); });
process.on('uncaughtException', (e) => { console.error('Unexpected error (the game keeps running):', e); });
listen();
