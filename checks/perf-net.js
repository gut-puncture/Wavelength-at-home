// node checks/perf-net.js            the speed table for real use: home Wi-Fi, a slow phone, phones that sleep (about 6 minutes)
// node checks/perf-net.js --quick    fewer repeats of everything (about 2 minutes)
//   --only smooth|back|reveal        one part (or several, with commas)
//
// What `npm run perf` cannot see: every phone here talks to the laptop through its own small relay
// that delays, stalls and cuts the line the way Wi-Fi does. The numbers are read on the receiving
// phone itself, frame by frame, from what is drawn. The bundles and targets are in docs/PERF_BUNDLES.md.
// Do not edit a measurement to make a number look better.
import net from 'node:net';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Server, Phone, launch, sleep, until, rng, ROOT } from './lib.js';

const QUICK = process.argv.includes('--quick');
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const part = (name) => !ONLY || ONLY.split(',').includes(name);
const SLOWDOWN = 4;
const OUT = path.join(ROOT, 'checks', 'out');

// ---------- the Wi-Fi ----------
// One way, phone to laptop or back. BUSY is this home's Wi-Fi on a bad evening: 300 pings from the
// laptop to an awake Wi-Fi device here took 26 ms in the middle, 71 ms at 95 in 100 and 159 ms at
// 99 in 100, there and back; one way is half. On top, 1.5% of packets wait 80 to 250 ms (a resend).
// Order is kept, as on a real connection: everything behind a late packet is late too.
const CLEAN = { name: 'laptop only', base: 0, jitter: 0, stallP: 0, stallMin: 0, stallMax: 0 };
const BUSY = { name: 'busy home Wi-Fi', base: 3, jitter: 12, stallP: 0.015, stallMin: 80, stallMax: 250 };
const air = { profile: CLEAN };
const SYN_RETRY = [0, 1000, 3000, 7000, 15000]; // when a phone asks again for a connection nobody answered

class Link {
  constructor(target, seed) { this.target = target; this.rand = rng(seed); this.pairs = new Set(); this.parked = []; this.holdUntil = 0; this.black = false; }
  async listen() {
    this.srv = net.createServer((c) => this.accept(c));
    await new Promise((r) => this.srv.listen(0, '127.0.0.1', r));
    this.port = this.srv.address().port;
    this.url = `http://127.0.0.1:${this.port}`;
  }
  sample() {
    const p = air.profile;
    let d = p.base + (p.jitter ? -Math.log(1 - this.rand()) * p.jitter : 0);
    if (p.stallP && this.rand() < p.stallP) d += p.stallMin + this.rand() * (p.stallMax - p.stallMin);
    return d;
  }
  accept(client) {
    client.on('error', () => {});
    if (this.black) { this.parked.push({ client, t0: performance.now() }); return; }
    this.join(client);
  }
  join(client) {
    const up = net.connect(this.target, '127.0.0.1');
    client.setNoDelay(true); up.setNoDelay(true);
    up.on('error', () => client.destroy());
    const pair = { client, up, zombie: false, black: false };
    this.pairs.add(pair);
    client.on('close', () => this.pairs.delete(pair));
    this.pipe(pair, client, up, this.sample() + this.sample()); // the handshake costs one trip there and back
    this.pipe(pair, up, client, 0);
  }
  pipe(pair, src, dst, first) {
    const q = [];
    let timer = null, last = performance.now() + first;
    const drain = () => {
      timer = null;
      const now = performance.now();
      if (now < this.holdUntil) { timer = setTimeout(drain, this.holdUntil - now); return; }
      while (q.length && q[0].at <= now) {
        const it = q.shift();
        if (pair.black || pair.zombie || dst.destroyed) continue;
        if (it.end) dst.destroy(); else dst.write(it.chunk);
      }
      if (q.length) timer = setTimeout(drain, Math.max(0, q[0].at - performance.now()));
    };
    const push = (item) => {
      const now = performance.now(), at = Math.max(last, now + this.sample(), this.holdUntil);
      last = at;
      q.push({ at, ...item });
      if (!timer) timer = setTimeout(drain, Math.max(0, at - now));
    };
    src.on('data', (chunk) => {
      // the phone spoke on a line that died without a word: the refusal comes back a round trip later
      if (pair.zombie) { if (src === pair.client) setTimeout(() => pair.client.destroy(), this.sample() + this.sample()); return; }
      if (!pair.black) push({ chunk });
    });
    src.on('close', () => { if (!pair.zombie && !pair.black) push({ end: true }); });
    src.on('error', () => {});
  }
  cut() { for (const p of this.pairs) { p.client.destroy(); p.up.destroy(); } }            // the line is reset, and the phone is told
  silence() { for (const p of this.pairs) { p.zombie = true; p.up.destroy(); } }           // the laptop let go; the phone was never told
  hold(ms) { this.holdUntil = performance.now() + ms; }                                    // nothing gets through for a while, then all of it does
  blackout(on) {                                                                           // out of range: packets vanish, new connections go unanswered
    this.black = on;
    if (on) { for (const p of this.pairs) p.black = true; return; }
    for (const p of this.pairs) if (p.black) { p.black = false; p.zombie = true; p.up.destroy(); }
    const now = performance.now();
    for (const { client, t0 } of this.parked.splice(0)) {
      if (client.destroyed) continue;
      const at = SYN_RETRY.map((d) => t0 + d).find((t) => t >= now) ?? now;
      setTimeout(() => { if (!client.destroyed) this.join(client); }, at - now);
    }
  }
  close() { this.cut(); this.srv.close(); }
}

// Runs inside every page before the game's own code: clocks and counters, no changes to behaviour.
const IN_PAGE = () => {
  const P = window.__pn = { rec: false, frames: [], input: [], watch: false, heard: 0, firstView: null, backAt: null, reveal: null, counting: false, raf: 0, timers: 0 };
  const wall = () => performance.timeOrigin + performance.now();
  const raf0 = window.requestAnimationFrame.bind(window), st0 = window.setTimeout.bind(window), si0 = window.setInterval.bind(window);
  window.requestAnimationFrame = (f) => { if (P.counting) P.raf++; return raf0(f); };
  window.setTimeout = (f, ...a) => { if (P.counting) P.timers++; return st0(f, ...a); };
  window.setInterval = (f, ...a) => { if (P.counting) P.timers++; return si0(f, ...a); };
  const afterFrame = (fn) => raf0(() => { const c = new MessageChannel(); c.port1.onmessage = fn; c.port2.postMessage(0); });
  let app;
  Object.defineProperty(window, '__tz', {
    configurable: true, get: () => app,
    set(v) {
      app = v;
      app.on('view', () => { P.heard = wall(); if (P.firstView === null) afterFrame(() => { P.firstView = wall(); }); });
      app.on('markers', () => { P.heard = wall(); });
      app.on('status', (s) => { if (s !== 'open') P.heard = 0; }); // words that arrived before the line was lost do not count as live
      app.on('fx', (name) => { if (name === 'reveal') afterFrame(() => { P.reveal = wall(); }); });
    },
  });
  // where a finger is, as this phone's own browser was told (the truth a friend's screen is compared with)
  for (const type of ['pointerdown', 'pointermove']) window.addEventListener(type, (e) => {
    if (!P.watch || !app || !app.geometry) return;
    const g = app.geometry();
    let a = Math.atan2(g.cy - e.clientY, e.clientX - g.cx);
    if (a < 0) a = e.clientX < g.cx ? Math.PI : 0;
    P.input.push([performance.timeOrigin + e.timeStamp, (1 - a / Math.PI) * 1000]);
  }, true);
  // what this screen shows, read once per frame after the frame is drawn: every marker's place on the
  // dial (from where it really is on the glass), and whether the "cannot reach" cover is up
  P.start = () => {
    P.frames = []; P.rec = true;
    const read = (t) => {
      const conn = document.querySelector('#app [data-conn]'), m = {};
      const g = app && app.view && app.view.round && app.geometry ? app.geometry() : null;
      if (g) for (const el of document.querySelectorAll('[data-marker]')) {
        const b = el.getBoundingClientRect();
        if (!b.width) continue;
        const a = Math.atan2(g.cy - (b.top + b.height / 2), b.left + b.width / 2 - g.cx);
        m[el.dataset.marker] = Math.round((1 - Math.max(0, Math.min(Math.PI, a)) / Math.PI) * 10000) / 10;
      }
      P.frames.push({ t, cover: !!(conn && !conn.hidden && conn.getClientRects().length), open: !!(app && app.status === 'open' && app.view), heard: P.heard, made: app && app.view ? app.view.now : 0, m });
    };
    const tick = () => { if (!P.rec) return; const t = wall(); const c = new MessageChannel(); c.port1.onmessage = () => read(t); c.port2.postMessage(0); raf0(tick); };
    raf0(tick);
  };
  P.stop = () => { P.rec = false; return P.frames; };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') P.backAt = wall(); }, true);
};

const pct = (list, p) => { const v = list.slice().sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.floor(v.length * p))] : NaN; };
const ms = (x) => (Number.isFinite(x) ? Math.round(x) + ' ms' : 'never');

// One friend's marker on a watching screen against that friend's finger.
// The shown marker always trails the finger a little; `lag` is the one delay that fits best, and the
// rest is judged after allowing for it: how far the marker is from where the finger was (error), how
// often it stands still while the finger moves (frozen), and how often it leaps to catch up (jumps).
function compare(frames, input, id) {
  const pts = frames.filter((f) => f.m[id] !== undefined).map((f) => [f.t, f.m[id]]);
  const truth = (t) => {
    if (!input.length || t < input[0][0] || t > input[input.length - 1][0]) return null;
    let lo = 0, hi = input.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (input[mid][0] <= t) lo = mid; else hi = mid; }
    const [t0, v0] = input[lo], [t1, v1] = input[hi];
    return t1 === t0 ? v1 : v0 + (v1 - v0) * (t - t0) / (t1 - t0);
  };
  let lag = 0, bestErr = Infinity;
  for (let d = 0; d <= 800; d += 4) {
    let s = 0, n = 0;
    for (const [t, v] of pts) { const x = truth(t - d); if (x !== null) { s += Math.abs(v - x); n++; } }
    if (n > 30 && s / n < bestErr) { bestErr = s / n; lag = d; }
  }
  const errs = [];
  let moving = 0, frozen = 0, jumps = 0, span = 0;
  for (let i = 1; i < pts.length; i++) {
    const [t, v] = pts[i], [t0, v0] = pts[i - 1], a = truth(t - lag), b = truth(t0 - lag);
    if (a === null || b === null) continue;
    errs.push(Math.abs(v - a));
    span += t - t0;
    const fingerStep = Math.abs(a - b), shownStep = Math.abs(v - v0);
    if (fingerStep > 2) { moving++; if (shownStep < 0.5) frozen++; }
    if (shownStep > 2 * fingerStep + 8) jumps++;
  }
  return { lag, errs, moving, frozen, jumps, secs: span / 1000 };
}

const server = new Server(3800 + (process.pid % 100));
const browser = await launch();
const NAMES = ['Priya', 'Rohan', 'Ananya', 'Kabir', 'Meera', 'Arjun'];
const phones = [], results = {};
let failed = null;
let screen;
const everyone = () => [...phones, screen];
const peek = (p) => p.page.evaluate(() => { const v = window.__tz.view; return { id: v.you && v.you.id, role: v.you && v.you.role, phase: v.phase, can: v.can, target: v.round && v.round.target, revealAt: v.round && v.round.revealAt }; });
const act = (p, m, a) => p.page.evaluate(([mm, aa]) => window.__tz.do(mm, aa), [m, a]);
const pn = (p, fn, arg) => p.page.evaluate(fn, arg);
const phaseIs = async (phase, wait = 12000) => {
  let seen;
  await until(async () => (seen = await Promise.all(everyone().map((p) => p.page.evaluate(() => window.__tz.view && window.__tz.view.phase)))).every((x) => x === phase), { ms: wait, what: 'every screen to reach ' + phase }).catch((e) => { throw new Error(e.message + ' (they show: ' + seen.join(', ') + ')'); });
};
// What every screen believes, printed when a run stops where it should not.
const dump = async () => { for (const p of everyone()) console.log('  ' + p.label, await p.page.evaluate(() => { const a = window.__tz, v = a.view; return JSON.stringify({ line: a.status, you: v.you, phase: v.phase, shown: [...a.markers], told: v.round && v.round.markers, giver: v.round && v.round.giver, players: v.players.map((q) => [q.id, q.team, q.online, q.gone]), hold: v.hold, can: v.can }); }).catch((e) => 'no answer: ' + e.message)); };
const lines = [];
const say = (bundle, what, value, note = '') => { lines.push({ bundle, what, value, note }); };

async function openPhone(name, i) {
  const link = new Link(server.port, 100 + i);
  await link.listen();
  const p = new Phone(browser, { url: link.url, get proc() { return server.proc; } }, { name, size: [390, 844] });
  p.link = link; p.expectDrops = true;
  p.context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await p.context.addInitScript(IN_PAGE);
  await p.newPage();
  return p;
}
// Every screen has caught up with the laptop: on slow Wi-Fi a screen can be a view behind for a moment.
const settled = () => until(async () => new Set(await Promise.all(everyone().map((p) => p.page.evaluate(() => window.__tz.view && window.__tz.status === 'open' ? window.__tz.view.rev : -1)))).size === 1, { ms: 12000, what: 'every screen to show the same moment of the game' });
const roles = async () => {
  await settled();
  const st = await Promise.all(phones.map(peek));
  const of = (role) => phones.filter((_, i) => st[i].role === role);
  return { st, giver: of('giver')[0], guessers: of('guesser'), bettors: of('bettor') };
};
// From the clue (or the guess) to the reveal by direct moves. Returns how late each screen began the reveal.
async function toReveal() {
  let { st, giver, guessers, bettors } = await roles();
  if (st[0].phase === 'over') { await act(phones[0], 'again'); await phaseIs('clue'); ({ st, giver, guessers, bettors } = await roles()); }
  if (!giver || !guessers.length) throw new Error('no clue giver or no guesser: ' + JSON.stringify(st.map((x) => [x.id, x.role, x.phase])));
  if (st[0].phase === 'clue') { await act(giver, 'clue_given'); await phaseIs('guess'); }
  const target = st[phones.indexOf(giver)].target;
  await Promise.all(guessers.map((g, i) => g.page.evaluate((v) => window.__tz.moveMarker(v), Math.max(0, Math.min(1000, target + 120 + i * 30 - (target > 500 ? 300 : 0))))));
  await until(async () => (await guessers[0].page.evaluate(() => window.__tz.markers.size)) >= guessers.length, { what: 'every marker to arrive' });
  await sleep(500); // a marker landing after the hold begins would rightly cancel it
  await until(async () => { await act(guessers[0], 'hold'); return phaseIs('bet', 2500).then(() => true, () => false); }, { ms: 15000, every: 300, what: 'the guess to lock' });
  await act(bettors[0], 'pick', { side: 'left' });
  await until(async () => (await peek(bettors[0])).can.hold, { what: 'the bet lock to be offered' });
  await Promise.all(everyone().map((p) => pn(p, () => { window.__pn.reveal = null; })));
  await until(async () => { await act(bettors[0], 'hold'); return phaseIs('reveal', 2500).then(() => true, () => false); }, { ms: 15000, every: 300, what: 'the bet to lock' });
  const starts = await until(async () => { const t = await Promise.all(everyone().map((p) => pn(p, () => window.__pn.reveal))); return t.every((x) => x !== null) ? t : null; }, { what: 'every screen to show the reveal' });
  const at = (await peek(phones[0])).revealAt;
  const mover = await until(async () => { const s = await Promise.all(phones.map(peek)); const i = s.findIndex((x) => x.can.next); return i >= 0 ? phones[i] : null; }, { what: 'Next to be offered' });
  await act(mover, 'next');
  await until(async () => (await peek(phones[0])).phase !== 'reveal', { what: 'the next round' });
  await settled();
  return starts.map((t) => t - at);
}

try {
  mkdirSync(OUT, { recursive: true });
  await server.start({ fresh: true });
  console.log(`Measuring on real-use conditions: 6 phones and the big screen, each phone behind its own Wi-Fi relay; the watching phone is slowed ${SLOWDOWN} times...`);
  screen = new Phone(browser, server, { screen: true, size: [1280, 720] });
  screen.context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await screen.context.addInitScript(IN_PAGE);
  await screen.newPage();
  for (let i = 0; i < 6; i++) phones.push(await openPhone(NAMES[i], i));
  for (const p of phones) await p.join();
  await until(async () => (await screen.page.evaluate(() => window.__tz.view.players.length)) === 6, { what: '6 players' });
  for (;;) { // teams of 4 and 2: three fingers on the dial, two phones watching
    const players = await screen.page.evaluate(() => window.__tz.view.players);
    const a = players.filter((p) => p.team === 'A');
    if (a.length === 4) break;
    const mover = a.length > 4 ? a[0] : players.find((p) => p.team === 'B');
    await act(phones[0], 'move_player', { id: mover.id });
    await until(async () => (await screen.page.evaluate(() => window.__tz.view.players.filter((p) => p.team === 'A').length)) !== a.length, { what: 'team move' });
  }
  await act(phones[0], 'start');
  await phaseIs('clue');
  if ((await screen.page.evaluate(() => window.__tz.view.round.team)) !== 'A') { await toReveal(); await phaseIs('clue'); }
  const { giver, guessers, bettors } = await roles();
  if (guessers.length !== 3 || bettors.length !== 2) throw new Error(`expected 3 guessers and 2 watchers, found ${guessers.length} and ${bettors.length}`);
  const watcher = bettors[0];
  await watcher.throttle(SLOWDOWN);
  await act(giver, 'clue_given');
  await phaseIs('guess');
  const ids = await Promise.all(guessers.map(async (g) => (await peek(g)).id));
  const cpuSecs = () => { const t = execFileSync('ps', ['-o', 'cputime=', '-p', String(server.pid)]).toString().trim().split(':').map(Number); return t.reduce((a, x) => a * 60 + x, 0); };

  // ---------- watching friends' markers ----------
  // Three fingers move for 7 s, 60 touch events a second each: one sweeps the dial fast, one wanders,
  // one moves and stops. A watching phone records where it shows each marker in every frame.
  if (part('smooth')) {
    const PATHS = [
      (t) => 500 + 420 * Math.sin(2 * Math.PI * t / 0.8),
      (t) => 500 + 300 * Math.sin(2 * Math.PI * t / 2.3) + 80 * Math.sin(2 * Math.PI * t / 0.37),
      (t) => { const k = Math.floor(t / 1.7), f = Math.min(1, (t - k * 1.7) / 1.0); return 200 + ((k * 370) % 600) + ((((k + 1) * 370) % 600) - ((k * 370) % 600)) * f; },
    ];
    const SWEEP = QUICK ? 5000 : 7000, STEP = 1000 / 60;
    for (const profile of [CLEAN, BUSY]) {
      air.profile = profile;
      await sleep(300);
      for (const g of guessers) { g.geo = await g.page.evaluate(() => window.__tz.geometry()); await pn(g, () => { window.__pn.input = []; window.__pn.watch = true; }); }
      await pn(watcher, () => window.__pn.start());
      const sentBefore = guessers.map((g) => g.sent.length), gotBefore = watcher.frames.length, c0 = cpuSecs(), w0 = Date.now();
      await Promise.all(guessers.map(async (g, gi) => {
        const at = (t) => { const a = Math.PI * (1 - Math.max(20, Math.min(980, PATHS[gi](t))) / 1000); return { x: g.geo.cx + g.geo.r * Math.cos(a), y: g.geo.cy - g.geo.r * Math.sin(a) }; };
        const begun = Date.now();
        await g.touch('touchStart', [at(0)]);
        for (let i = 1; i <= SWEEP / STEP; i++) {
          const wait = begun + i * STEP - Date.now();
          if (wait > 0) await sleep(wait);
          await g.touch('touchMove', [at((Date.now() - begun) / 1000)]);
        }
        await g.touch('touchEnd', []);
      }));
      const secs = (Date.now() - w0) / 1000, cpu = (cpuSecs() - c0) / secs * 100;
      await sleep(900);
      const frames = await pn(watcher, () => window.__pn.stop());
      const inputs = await Promise.all(guessers.map((g) => pn(g, () => { window.__pn.watch = false; return window.__pn.input; })));
      const c = ids.map((id, i) => compare(frames, inputs[i], id));
      if (process.env.PN_DUMP) writeFileSync(path.join(OUT, `perf-net-dump-${profile === CLEAN ? 'clean' : 'busy'}.json`), JSON.stringify({ ids, frames, inputs })); // for looking at one run by hand
      const errs = c.flatMap((x) => x.errs), moving = c.reduce((a, x) => a + x.moving, 0), frozen = c.reduce((a, x) => a + x.frozen, 0);
      const jumps = c.reduce((a, x) => a + x.jumps, 0) / c.reduce((a, x) => a + x.secs, 0), lag = Math.max(...c.map((x) => x.lag));
      const dts = frames.slice(1).map((f, i) => f.t - frames[i].t), long = dts.filter((d) => d > 33).length;
      const rate = Math.max(...guessers.map((g, i) => g.sent.slice(sentBefore[i]).filter((f) => f.text[0] === 'm').length / secs));
      const got = watcher.frames.slice(gotBefore).filter((f) => f.text[0] === 'm'), bytes = got.reduce((a, f) => a + f.text.length, 0) / secs;
      const key = profile === CLEAN ? 'clean' : 'busy';
      results['smooth_' + key] = { frozenPct: frozen / moving * 100, jumpsPerSec: jumps, err95: pct(errs, 0.95) / 10, err99: pct(errs, 0.99) / 10, lagMs: lag, longFrames: long, frames: frames.length, sendsPerSec: rate, msgsPerSec: got.length / secs, bytesPerSec: bytes, serverCpuPct: cpu };
      const r = results['smooth_' + key], tag = `A  ${profile.name}`;
      say(tag, 'Friend’s marker stands still while the finger moves', r.frozenPct.toFixed(1) + '% of frames', `${moving} frames with a finger moving, 3 fingers, watching phone slowed ${SLOWDOWN} times`);
      say(tag, 'Friend’s marker leaps to catch up', r.jumpsPerSec.toFixed(2) + ' a second', 'a frame’s step over twice the finger’s, plus 0.8% of the dial');
      say(tag, 'Marker’s distance from the finger’s path (95 in 100; 99 in 100)', `${r.err95.toFixed(1)}%; ${r.err99.toFixed(1)}% of the dial`, 'after allowing for the delay below');
      say(tag, 'guard: marker’s delay behind the finger', ms(r.lagMs), 'the one delay that fits the whole run best; worst of 3 markers');
      say(tag, 'guard: watching phone’s frames over 33 ms', String(r.longFrames), `${frames.length} frames`);
      say(tag, 'guard: dial messages a second from one finger; messages and bytes a second to a watcher', `${r.sendsPerSec.toFixed(1)}; ${r.msgsPerSec.toFixed(1)} and ${Math.round(r.bytesPerSec)}`, '');
      say(tag, 'guard: laptop load, 3 fingers', r.serverCpuPct.toFixed(1) + '% of one core', '');
    }
    // after the fingers lift, a watching screen must go quiet again
    await sleep(1500);
    await pn(watcher, () => { const P = window.__pn; P.raf = 0; P.timers = 0; P.counting = true; });
    await sleep(3000);
    const idle = await pn(watcher, () => { const P = window.__pn; P.counting = false; return { drawn: P.raf + document.getAnimations().filter((a) => a.playState === 'running').length, timers: P.timers }; });
    results.settle = idle;
    say('A  busy home Wi-Fi', 'guard: work on the watching phone 1.5 s after the fingers lift, over 3 s', `${idle.drawn} frames and animations, ${idle.timers} timers`, 'must be 0 frames and animations; at most 1 timer, the check of the line every 4 s');
  }

  // ---------- the reveal on busy Wi-Fi ----------
  if (part('reveal')) {
    air.profile = BUSY;
    const late = [], gaps = [];
    for (let i = 0; i < (QUICK ? 3 : 8); i++) { const l = await toReveal(); late.push(...l); gaps.push(Math.max(...l) - Math.min(...l)); }
    results.revealLate95 = pct(late, 0.95); results.revealGapWorst = Math.max(...gaps);
    say('guard  busy home Wi-Fi', 'Reveal: how late a screen starts (95 in 100); first to last screen at worst', `${ms(results.revealLate95)}; ${ms(results.revealGapWorst)}`, `${late.length} screen starts over ${gaps.length} reveals`);
  }
  // ---------- coming back ----------
  // One slowed phone on busy Wi-Fi watches the guess while a friend's marker keeps moving. Each event is
  // judged from that phone's own frames: was the full-screen "cannot reach" cover ever up, and how long
  // from the moment the phone could be live again until it was (open line, fresh word from the laptop, no cover).
  if (part('back')) {
    air.profile = BUSY;
    for (;;) { // the four-person team guesses again, so the slowed phone is watching
      const now = await roles(), team = await screen.page.evaluate(() => window.__tz.view.round && window.__tz.view.round.team);
      if (now.st[0].phase === 'guess' && team === 'A') break;
      if (now.st[0].phase === 'clue' && team === 'A') { await act(now.giver, 'clue_given'); await phaseIs('guess'); break; }
      await toReveal();
    }
    const mover = (await roles()).guessers[0], link = watcher.link;
    if ((await peek(watcher)).role !== 'bettor') throw new Error('the slowed phone is not watching this round');
    await mover.page.evaluate(() => { let i = 0; window.__stream = setInterval(() => window.__tz.net.send('m' + (300 + (i++ * 13) % 400)), 100); });
    // Live again: no cover, an open line, and the screen drawn from a view the laptop made after the phone
    // was back. After a stall the old line carries on, so there any word heard since counts.
    const isLive = (f, back, sameLine) => !f.cover && f.open && (sameLine ? f.heard > back : f.made > back - 20);
    const judge = (frames, from, back, sameLine = false) => {
      let cover = 0, live = null;
      for (let i = 1; i < frames.length; i++) {
        const f = frames[i], dt = f.t - frames[i - 1].t;
        if (f.t < from) continue;
        if (f.cover && dt < 500) cover += dt;
        if (live === null && f.t >= back && isLive(f, back, sameLine)) live = f.t - back;
      }
      return { cover, live: live === null ? Infinity : live };
    };
    const liveAgain = (back, sameLine = false) => until(() => pn(watcher, ([b, same]) => { const P = window.__pn, f = P.frames[P.frames.length - 1]; return !!f && !f.cover && f.open && (same ? f.heard > b : f.made > b - 20); }, [back, sameLine]), { ms: 6000, what: 'the phone to be live again' }).then(() => true, () => false);
    const sleeps = async (how) => { // the phone locks; the line dies while it is asleep; it is unlocked
      await pn(watcher, () => window.__pn.start());
      await watcher.lockScreen();
      if (how === 'told') link.cut(); else link.silence();
      await sleep(800);
      await watcher.unlockScreen();
      const back = await pn(watcher, () => window.__pn.backAt);
      await liveAgain(back);
      await sleep(250);
      return judge(await pn(watcher, () => window.__pn.stop()), back, back);
    };
    const awake = async (what) => {
      await pn(watcher, () => window.__pn.start());
      await sleep(200);
      const from = Date.now();
      let back = from, touched = false;
      if (what === 'reset') link.cut();
      if (what === 'stall') { link.hold(3000); await sleep(3000); back = Date.now(); }
      if (what === 'blackout') { link.blackout(true); await sleep(10000); link.blackout(false); back = Date.now(); }
      if (what === 'restart') { await server.stop(); await sleep(2000); await server.start(); back = Date.now(); }
      const same = what === 'stall';
      if (!(await liveAgain(back, same))) { // a person would touch a screen that has stopped moving
        touched = true;
        await watcher.touch('touchStart', [{ x: 12, y: 12 }]); await watcher.touch('touchEnd', []);
        await liveAgain(back, same);
      }
      await sleep(250);
      return { ...judge(await pn(watcher, () => window.__pn.stop()), from, back, same), touched };
    };
    const reload = async () => { // iPhone Safari threw the page away while it was in the background: a full load on busy Wi-Fi
      const from = Date.now();
      await watcher.page.reload();
      const at = await until(() => pn(watcher, () => window.__pn && window.__pn.firstView), { what: 'the reloaded phone to show the game' });
      return { cover: at - from, live: at - from };
    };
    const n = (full, quick) => (QUICK ? quick : full);
    const classes = [
      ['asleep, line closed meanwhile', n(8, 4), () => sleeps('told'), true],
      ['asleep, line died silently', n(8, 4), () => sleeps('silent'), true],
      ['awake, line reset', n(8, 4), () => awake('reset'), true],
      ['awake, Wi-Fi stalls 3 s', n(4, 2), () => awake('stall'), true],
      ['awake, out of range 10 s', n(2, 1), () => awake('blackout'), false],
      ['laptop restarts the game (2 s)', n(2, 1), () => awake('restart'), false],
      ['page thrown away, full reload', n(6, 3), reload, false],
    ];
    const back = results.back = {};
    for (const [name, count, run, short] of classes) {
      const got = [];
      for (let i = 0; i < count; i++) { got.push(await run()); await sleep(400); }
      back[name] = { short, events: got };
      await until(async () => (await Promise.all(everyone().map((p) => p.page.evaluate(() => !!(window.__tz && window.__tz.view && window.__tz.status === 'open'))))).every(Boolean), { what: 'every screen to be connected again' });
    }
    await mover.page.evaluate(() => clearInterval(window.__stream));
    // after all of that the game must still play: one more round to the reveal
    results.stillPlays = await toReveal().then(() => true, async (e) => { console.log('The game did not play on after the interruptions: ' + e.message); await dump(); return false; });
    const shortOnes = Object.values(back).filter((c) => c.short).flatMap((c) => c.events), sleepers = classes.slice(0, 3).flatMap(([name]) => back[name].events);
    results.coverShare = shortOnes.filter((e) => e.cover > 0).length / shortOnes.length * 100;
    results.coverMs = shortOnes.reduce((a, e) => a + e.cover, 0) / shortOnes.length;
    results.backP95 = pct(sleepers.map((e) => e.live), 0.95);
    say('B  busy home Wi-Fi', 'Short interruptions that put up the full-screen cover', `${results.coverShare.toFixed(0)}% (${shortOnes.filter((e) => e.cover > 0).length} of ${shortOnes.length})`, `the first four kinds below; cover up ${ms(results.coverMs)} on average`);
    say('B  busy home Wi-Fi', 'Phone back to the live game (95 in 100)', ms(results.backP95), `${sleepers.length} returns: the first three kinds below`);
    for (const [name] of classes) {
      const e = back[name].events, touched = e.filter((x) => x.touched).length;
      say('B  busy home Wi-Fi', '  ' + name, `live in ${ms(Math.max(...e.map((x) => x.live)))} at worst; cover ${ms(Math.max(...e.map((x) => x.cover)))} at worst`, `${e.length} times${touched ? `; ${touched} came back only after a touch` : ''}`);
    }
    results.reloadWorst = Math.max(...back['page thrown away, full reload'].events.map((x) => x.live));
    results.blackoutWorst = Math.max(...back['awake, out of range 10 s'].events.map((x) => x.live));
    results.restartWorst = Math.max(...back['laptop restarts the game (2 s)'].events.map((x) => x.live));
    say('guard  busy home Wi-Fi', 'After all of these, the game plays on to the next reveal', results.stillPlays ? 'yes' : 'NO', '');
  }

  if (server.errors.length) throw new Error('server errors during the measurement: ' + server.errors.join(' | '));
} catch (e) {
  failed = e; // the rows measured so far are still printed
  await dump().catch(() => {});
} finally {
  await browser.close();
  for (const p of phones) if (p.link) p.link.close();
  await server.stop();
  server.cleanup();
}

const w = [Math.max(0, ...lines.map((r) => r.bundle.length)), Math.max(0, ...lines.map((r) => r.what.length)), Math.max(0, ...lines.map((r) => r.value.length))];
console.log(`\nReal-use speed table${QUICK ? ' (quick)' : ''}\n`);
for (const r of lines) console.log(`${r.bundle.padEnd(w[0])}  ${r.what.padEnd(w[1])}  ${r.value.padEnd(w[2])}${r.note ? '   (' + r.note + ')' : ''}`);
writeFileSync(path.join(OUT, 'perf-net.json'), JSON.stringify(results, null, 1));
console.log('\nNumbers saved to checks/out/perf-net.json. Bundles and targets: docs/PERF_BUNDLES.md');
if (failed) { console.error('\nThe measurement stopped early:', failed); process.exit(1); }
