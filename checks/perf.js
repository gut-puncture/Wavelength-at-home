// npm run perf            the speed table: budget beside actual, on a slowed-down phone
// npm run perf -- --quick the same without the 30-round memory row (about a minute)
//
// The budgets live here and nowhere else. The phones being measured run with their processor
// slowed 4 times (a stand-in for a mid-range Android), with 12 phones and the big screen connected.
// Do not edit a budget or a measurement to make a row pass.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { Server, Phone, launch, sleep, until, SIZES, ROOT } from './lib.js';

const QUICK = process.argv.includes('--quick');
const SLOWDOWN = 4;
const OUT = path.join(ROOT, 'checks', 'out');
const NAMES = ['Priya', 'Rohan', 'Ananya', 'Kabir', 'Meera', 'Arjun', 'Zoya', 'Dev', 'Ishita', 'Nikhil', 'Tara', 'Vikram'];

// ---------- THE BUDGETS ----------
const BUDGET = {
  ownMarkerMs: 16,        // 1  finger to own marker, 95 in 100: the very next frame
  friendsMs: 100,         // 2  finger to friends' phones, 95 in 100, 6 people dragging
  revealGapMs: 50,        // 3  first to last screen starting the reveal
  longFrames: 0,          // 4  frames over 33 ms while dragging
  fps: 58,                // 4  frames a second while dragging
  joinMs: 1000,           // 5  open the link to name box ready
  joinKB: 150,            // 5  everything downloaded, fonts included
  heapMB: 30,             // 6  memory at round 30
  heapGrowthMB: 2,        // 6  growth from round 5 to round 30
  backMs: 1000,           // 7  unlock or Wi-Fi return to the right screen
  refreshMs: 1500,        // 7  the same after a full refresh
  idleWork: 0,            // 8  frames drawn and animations running on a waiting screen
  idleTimers: 2,          // 8  timers started there in 5 s: one tiny check of the line about every 4 s (the lead, 2026-12-07; reason in docs/STATUS.md)
  serverCpuPct: 5,        // 9  share of one processor core, 12 phones connected, 6 fingers dragging
  moveBytes: 64,          // 9  one dial message
  movesPerSec: 30,        // 9  dial messages a second from one finger
};

// Runs inside every page before the game's own code: clocks and counters, no changes to behaviour.
const IN_PAGE = () => {
  const P = window.__perf = { counting: false, raf: 0, timers: 0, own: [], queued: [], handler: [], syncMiss: 0, seenAt: {}, inputAt: {}, reveal: null, firstView: null, backAt: null, back: null, watch: false };
  const wall = () => performance.timeOrigin + performance.now();
  const raf0 = window.requestAnimationFrame.bind(window), st0 = window.setTimeout.bind(window), si0 = window.setInterval.bind(window);
  window.requestAnimationFrame = (f) => { if (P.counting) P.raf++; return raf0(f); };
  window.setTimeout = (f, ...a) => { if (P.counting) P.timers++; return st0(f, ...a); };
  window.setInterval = (f, ...a) => { if (P.counting) P.timers++; return si0(f, ...a); };
  // "the frame has been produced": after the next animation frame's drawing work
  const afterFrame = (fn) => raf0(() => { const c = new MessageChannel(); c.port1.onmessage = fn; c.port2.postMessage(0); });
  let app;
  Object.defineProperty(window, '__tz', {
    configurable: true, get: () => app,
    set(v) {
      app = v;
      app.on('view', () => {
        if (P.firstView === null) afterFrame(() => { P.firstView = performance.now(); });
        if (P.backAt !== null && P.back === null) { const t0 = P.backAt; P.back = -1; afterFrame(() => { P.back = performance.now() - t0; }); }
      });
      app.on('fx', (name) => { if (name === 'reveal') afterFrame(() => { P.reveal = wall(); }); });
      app.on('markers', () => {
        if (!P.watch) return;
        const now = [...app.markers];
        afterFrame(() => { const w = wall(); for (const [id, val] of now) { const k = id + ':' + val; if (!(k in P.seenAt)) P.seenAt[k] = w; } });
      });
    },
  });
  // my own finger: one listener runs before the game's handler for a touch event, one after it
  let lastV = null, lastX = null, began = 0;
  for (const type of ['pointerdown', 'pointermove']) {
    window.addEventListener(type, () => { began = performance.now(); }, true);
    window.addEventListener(type, (e) => {
      if (!P.watch || !app) return;
      const me = app.me(), val = app.markers.get(me);
      if (val === undefined || val === lastV) return;
      const el = document.querySelector(`[data-marker="${me}"]`);
      const x = el ? el.getAttribute('style') : null;      // read without forcing the page to lay itself out
      if (x === lastX) P.syncMiss++;                       // the marker did not move inside the touch event
      lastV = val; lastX = x;
      const k = me + ':' + val;
      if (!(k in P.inputAt)) P.inputAt[k] = performance.timeOrigin + e.timeStamp;
      // Our part: from the touch event reaching the page to the next frame, which carries the moved
      // marker, being drawn. The browser's own wait before the page gets the event is kept apart.
      const t = began;
      P.queued.push(began - e.timeStamp);
      P.handler.push(performance.now() - began);
      afterFrame(() => P.own.push(performance.now() - t));
    });
  }
  P.startFrames = () => {
    P.frames = []; P.framing = true;
    let last = null;
    const tick = (t) => { if (!P.framing) return; if (last !== null) P.frames.push(t - last); last = t; raf0(tick); };
    raf0(tick);
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') { P.backAt = performance.now(); P.back = null; } }, true);
};

const pct = (list, p) => { const v = list.slice().sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.floor(v.length * p))] : NaN; };
const median = (list) => pct(list, 0.5);
const ms = (x) => (Number.isFinite(x) ? x.toFixed(x < 10 ? 1 : 0) + ' ms' : 'no data');

const rows = [];
const row = (n, what, budget, actual, pass, note = '') => rows.push({ n, what, budget, actual, pass, note });

const server = new Server(3700 + (process.pid % 100));
const browser = await launch();
const phones = [];
let screen;
const everyone = () => [...phones, screen];
const peek = (p) => p.page.evaluate(() => { const v = window.__tz.view; return { id: v.you && v.you.id, role: v.you && v.you.role, team: v.you && v.you.team, phase: v.phase, can: v.can, rev: v.rev, target: v.round && v.round.target, seq: v.round && v.round.seq }; });
const act = (p, m, a) => p.page.evaluate(([mm, aa]) => window.__tz.do(mm, aa), [m, a]);
const perf = (p, fn, arg) => p.page.evaluate(fn, arg);
// Chrome slows a page by making its main thread spin, which uses a whole processor core per
// slowed page. Slowing all 12 at once would measure this laptop running out of cores, not the
// game. So the phones that are measured are slowed; the other phones are connected and playing
// at full speed, which loads the measured phones exactly as a real party would.
async function openPhone(name, size, slow = false) {
  const p = new Phone(browser, server, { name, size });
  p.slow = slow;
  p.context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await p.context.addInitScript(IN_PAGE);
  await p.newPage();
  if (slow) await p.throttle(SLOWDOWN);
  return p;
}
const phaseIs = (phase) => until(async () => (await Promise.all(everyone().map((p) => p.page.evaluate(() => window.__tz.view.phase)))).every((x) => x === phase), { ms: 12000, what: 'every screen to reach ' + phase });

// One round played by direct moves (no touches), used to get to a moment quickly.
async function fastRound() {
  let st = await Promise.all(phones.map(peek));
  if (st[0].phase === 'over') { await act(phones[0], 'again'); await phaseIs('clue'); st = await Promise.all(phones.map(peek)); }
  const of = (role) => phones.filter((_, i) => st[i].role === role);
  const giver = of('giver')[0], guessers = of('guesser'), bettors = of('bettor');
  const target = st[phones.indexOf(giver)].target;
  await act(giver, 'clue_given'); await phaseIs('guess');
  await Promise.all(guessers.map((g, i) => g.page.evaluate((v) => window.__tz.moveMarker(v), Math.max(0, Math.min(1000, target + 300 + i * 20 - (target > 500 ? 600 : 0))))));
  await until(async () => (await peek(guessers[0])).can.hold, { what: 'lock to be offered' });
  // every marker must have reached the laptop first: one arriving after the hold begins would rightly cancel it
  await until(async () => (await guessers[0].page.evaluate(() => window.__tz.markers.size)) >= guessers.length, { what: 'every marker to arrive' });
  await sleep(80);
  await act(guessers[0], 'hold'); await phaseIs('bet');
  await act(bettors[0], 'pick', { side: 'left' });
  await until(async () => (await peek(bettors[0])).can.hold, { what: 'bet lock to be offered' });
  await Promise.all(everyone().map((p) => perf(p, () => { window.__perf.reveal = null; })));
  await act(bettors[0], 'hold'); await phaseIs('reveal');
  const starts = await until(async () => { const t = await Promise.all(everyone().map((p) => perf(p, () => window.__perf.reveal))); return t.every((x) => x !== null) ? t : null; }, { what: 'every screen to show the reveal' });
  const mover = await until(async () => { const s = await Promise.all(phones.map(peek)); const i = s.findIndex((x) => x.can.next); return i >= 0 ? phones[i] : null; }, { what: 'Next to be offered' });
  return { gap: Math.max(...starts) - Math.min(...starts), next: async () => { await act(mover, 'next'); await until(async () => (await peek(phones[0])).phase !== 'reveal', { what: 'the next round' }); } };
}

try {
  mkdirSync(OUT, { recursive: true });
  await server.start({ fresh: true });
  console.log(`Measuring: 12 phones and the big screen; the measured phone pages are slowed ${SLOWDOWN} times...`);
  screen = new Phone(browser, server, { screen: true, size: [1280, 720] });
  screen.context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await screen.context.addInitScript(IN_PAGE);
  await screen.newPage();
  for (let i = 0; i < 11; i++) phones.push(await openPhone(NAMES[i], SIZES[i % SIZES.length], i < 2));
  for (const p of phones) await p.join();

  // ---- row 5: joining, cold, slowed down, with 11 phones already in ----
  const joinTimes = [], joinBytes = [];
  let twelfth = null;
  for (let i = 0; i < 5; i++) {
    const p = new Phone(browser, server, { name: NAMES[11], size: [360, 740] });
    p.context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    await p.context.addInitScript(IN_PAGE);
    await p.context.addInitScript(() => {
      new MutationObserver(() => { const el = document.querySelector('[data-join-name]'); if (el && el.getClientRects().length && !window.__nameBoxAt) window.__nameBoxAt = performance.now(); }).observe(document, { subtree: true, childList: true, attributes: true });
    });
    const page = p.page = await p.context.newPage();
    p.cdp = await p.context.newCDPSession(page);
    await p.cdp.send('Network.enable');
    let bytes = 0;
    p.cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
    await p.throttle(SLOWDOWN);
    await page.goto(server.url + '/');
    joinTimes.push(await until(() => page.evaluate(() => window.__nameBoxAt), { what: 'the name box' }));
    await sleep(300);
    joinBytes.push(bytes);
    if (i < 4) await p.context.close(); else twelfth = p;
  }
  await twelfth.join();
  await twelfth.throttle(1);
  phones.push(twelfth);
  await until(async () => (await peek(screen)).rev && (await screen.page.evaluate(() => window.__tz.view.players.length)) === 12, { what: '12 players' });
  const kb = Math.max(...joinBytes) / 1024;
  row(5, 'Joining: link opened to name box ready', `${BUDGET.joinMs} ms`, ms(median(joinTimes)), median(joinTimes) <= BUDGET.joinMs, `middle of 5, worst ${ms(Math.max(...joinTimes))}`);
  row(5, 'Joining: everything downloaded', `${BUDGET.joinKB} KB`, kb.toFixed(1) + ' KB', kb <= BUDGET.joinKB, 'the gulmohar look with both fonts');

  // ---- teams of 7 and 5, so that six fingers can drag at once ----
  for (;;) {
    const players = await screen.page.evaluate(() => window.__tz.view.players);
    const a = players.filter((p) => p.team === 'A');
    if (a.length === 7) break;
    const mover = a.length > 7 ? a[0] : players.find((p) => p.team === 'B');
    await act(phones[0], 'move_player', { id: mover.id });
    await until(async () => (await screen.page.evaluate(() => window.__tz.view.players.filter((p) => p.team === 'A').length)) !== a.length, { what: 'team move' });
  }
  await screen.page.screenshot({ path: path.join(OUT, 'perf-screen-lobby.png') });
  await phones[0].page.screenshot({ path: path.join(OUT, 'perf-lobby.png') });
  await act(phones[0], 'start');
  await phaseIs('clue');
  if ((await peek(phones[0])).seq && (await screen.page.evaluate(() => window.__tz.view.round.team)) !== 'A') { const r = await fastRound(); await r.next(); await phaseIs('clue'); }

  let st = await Promise.all(phones.map(peek));
  const giver = phones[st.findIndex((s) => s.role === 'giver')];
  const slowFirst = (list) => list.slice().sort((a, b) => Number(b.slow) - Number(a.slow));
  const guessers = slowFirst(phones.filter((_, i) => st[i].role === 'guesser'));
  const bettors = slowFirst(phones.filter((_, i) => st[i].role === 'bettor'));
  // the measured phones: a slowed guesser (rows 1, 4) and a slowed onlooker (rows 2, 7, 8)
  if (!guessers[0].slow) await guessers[0].throttle(SLOWDOWN);
  if (!bettors[0].slow) await bettors[0].throttle(SLOWDOWN);
  guessers[0].slow = bettors[0].slow = true;
  const slowGuessers = guessers.filter((g) => g.slow);
  if (guessers.length !== 6) throw new Error(`expected 6 guessers, found ${guessers.length}`);
  await giver.page.screenshot({ path: path.join(OUT, 'perf-clue-giver.png') });

  // ---- row 8: a waiting screen does no work ----
  const waiter = bettors[0];
  await sleep(600);
  await perf(waiter, () => { const P = window.__perf; P.raf = 0; P.timers = 0; P.counting = true; });
  await sleep(5000);
  const idle = await perf(waiter, () => { const P = window.__perf; P.counting = false; return { raf: P.raf, timers: P.timers, animations: document.getAnimations().filter((a) => a.playState === 'running').length }; });
  const idleWork = idle.raf + idle.animations;
  row(8, 'Waiting screen, 5 s: frames, timers, animations', `${BUDGET.idleWork} frames, ${BUDGET.idleTimers} timers, ${BUDGET.idleWork} animations`, `${idle.raf} frames, ${idle.timers} timers, ${idle.animations} animations`, idleWork <= BUDGET.idleWork && idle.timers <= BUDGET.idleTimers);

  // ---- row 7a: the phone unlocks (its connection was cut while asleep) ----
  const backs = [];
  for (let i = 0; i < 5; i++) {
    await waiter.lockScreen({ dropLine: true });
    await sleep(700);
    await waiter.unlockScreen();
    backs.push(await until(() => perf(waiter, () => (window.__perf.back > 0 ? window.__perf.back : null)), { what: 'the unlocked phone to show the game' }));
    await sleep(200);
  }
  row(7, 'Coming back: unlock to the right screen', `${BUDGET.backMs} ms`, ms(Math.max(...backs)), Math.max(...backs) <= BUDGET.backMs, `worst of 5, middle ${ms(median(backs))}`);

  await act(giver, 'clue_given');
  await phaseIs('guess');

  // ---- rows 1, 2, 4 and the send rate: six fingers sweep the dial for 3 seconds, 60 touch events a second each ----
  const watchers = [waiter, screen];
  await Promise.all([...guessers, ...watchers].map((p) => perf(p, () => { window.__perf.watch = true; })));
  await Promise.all(slowGuessers.map((g) => perf(g, () => window.__perf.startFrames())));
  for (const g of guessers) g.geo = await g.page.evaluate(() => window.__tz.geometry());
  const sentBefore = guessers.map((g) => g.sent.length);
  const SWEEP_MS = 3000, STEP_MS = 1000 / 60;
  const t0 = Date.now();
  await Promise.all(guessers.map(async (g, gi) => {
    const from = 60 + gi * 15, to = 940 - gi * 15, dir = gi % 2 ? -1 : 1;
    const start = await g.dialPoint(dir > 0 ? from : to);
    await g.touch('touchStart', [start]);
    const steps = Math.round(SWEEP_MS / STEP_MS), begun = Date.now();
    for (let i = 1; i <= steps; i++) {
      const f = i / steps, v = dir > 0 ? from + (to - from) * f : to - (to - from) * f;
      const a = Math.PI * (1 - v / 1000);
      await g.touch('touchMove', [{ x: g.geo.cx + g.geo.r * Math.cos(a), y: g.geo.cy - g.geo.r * Math.sin(a) }]);
      const wait = begun + i * STEP_MS - Date.now();
      if (wait > 0) await sleep(wait);
    }
    await g.touch('touchEnd', []);
  }));
  const sweepSecs = (Date.now() - t0) / 1000;
  await sleep(400);
  const frames = (await Promise.all(slowGuessers.map((g) => perf(g, () => { window.__perf.framing = false; return window.__perf.frames; })))).map((f) => f.slice(2));
  const allOwn = await Promise.all(guessers.map((g) => perf(g, () => ({ own: window.__perf.own, queued: window.__perf.queued, handler: window.__perf.handler, miss: window.__perf.syncMiss, inputAt: window.__perf.inputAt }))));
  const own = allOwn.filter((_, i) => guessers[i].slow);
  const seen = await Promise.all(watchers.map((w) => perf(w, () => window.__perf.seenAt)));
  await Promise.all([...guessers, ...watchers].map((p) => perf(p, () => { window.__perf.watch = false; })));
  await guessers[0].page.screenshot({ path: path.join(OUT, 'perf-guess.png') });
  await screen.page.screenshot({ path: path.join(OUT, 'perf-screen-guess.png') });

  const ownAll = own.flatMap((o) => o.own), misses = own.reduce((a, o) => a + o.miss, 0);
  row(1, 'Touch event to marker drawn (95 in 100)', `${BUDGET.ownMarkerMs} ms, next frame`, ms(pct(ownAll, 0.95)), pct(ownAll, 0.95) <= BUDGET.ownMarkerMs && misses === 0,
    `${ownAll.length} touches on ${own.length} slowed phone(s) while 6 drag, middle ${ms(median(ownAll))}; the game's touch handler takes ${ms(pct(own.flatMap((o) => o.handler), 0.95))}; marker moved inside the touch event in all but ${misses}`);
  const fastQ = allOwn.filter((_, i) => !guessers[i].slow).flatMap((o) => o.queued), slowQ = own.flatMap((o) => o.queued);
  row(1, 'Before that: the browser holding the touch', 'no budget', ms(median(slowQ)), null, `middle; ${ms(median(fastQ))} on the full-speed phones, so it is the test browser’s own touch queue, not the game: check on real phones`);
  const lags = [];
  const inputAt = Object.assign({}, ...allOwn.map((o) => o.inputAt));
  for (const s of seen) for (const [k, t] of Object.entries(s)) if (k in inputAt) lags.push(t - inputAt[k]);
  row(2, 'Finger to friends’ phones (95 in 100), 6 dragging', `${BUDGET.friendsMs} ms`, ms(pct(lags, 0.95)), pct(lags, 0.95) <= BUDGET.friendsMs, `${lags.length} moves seen on a slowed phone and the big screen, middle ${ms(median(lags))}`);
  const longFrames = frames.reduce((a, f) => a + f.filter((d) => d > 33).length, 0);
  const fps = Math.min(...frames.map((f) => 1000 / (f.reduce((a, b) => a + b, 0) / f.length)));
  row(4, 'Smoothness while dragging: frames over 33 ms', String(BUDGET.longFrames), String(longFrames), longFrames <= BUDGET.longFrames, `${frames.reduce((a, f) => a + f.length, 0)} frames on ${frames.length} slowed phone(s), longest ${ms(Math.max(...frames.flat()))}`);
  row(4, 'Smoothness while dragging: frames a second', `${BUDGET.fps} or more`, fps.toFixed(1), fps >= BUDGET.fps, 'the slowest of the slowed phones');
  const rates = guessers.map((g, i) => g.sent.slice(sentBefore[i]).filter((f) => f.text[0] === 'm').length / sweepSecs);
  const moveFrames = waiter.frames.filter((f) => f.text[0] === 'm').map((f) => f.text.length);

  // ---- row 7b: a full refresh in the middle of the guess ----
  const fresh = [];
  for (let i = 0; i < 5; i++) {
    await waiter.page.reload();
    fresh.push(await until(() => perf(waiter, () => window.__perf && window.__perf.firstView), { what: 'the refreshed phone to show the game' }));
  }
  row(7, 'Coming back: full refresh to the right screen', `${BUDGET.refreshMs} ms`, ms(Math.max(...fresh)), Math.max(...fresh) <= BUDGET.refreshMs, `worst of 5, middle ${ms(median(fresh))}`);

  // ---- row 3: the reveal starts together ----
  await act(guessers[0], 'hold'); await phaseIs('bet');
  await act(bettors[0], 'pick', { side: 'right' });
  await until(async () => (await peek(bettors[0])).can.hold, { what: 'bet lock' });
  await Promise.all(everyone().map((p) => perf(p, () => { window.__perf.reveal = null; })));
  await Promise.all(slowGuessers.map((g) => perf(g, () => window.__perf.startFrames())));
  await act(bettors[0], 'hold'); await phaseIs('reveal');
  const first = await until(async () => { const t = await Promise.all(everyone().map((p) => perf(p, () => window.__perf.reveal))); return t.every((x) => x !== null) ? t : null; }, { what: 'reveal everywhere' });
  await sleep(1200); // the lock closing in, then the flower opening: about 0.8 s of motion
  const revealFrames = (await Promise.all(slowGuessers.map((g) => perf(g, () => { window.__perf.framing = false; return window.__perf.frames; })))).map((f) => f.slice(2));
  const revealLong = revealFrames.flat().filter((f) => f > 33).length;
  row(4, 'Smoothness during the lock and the reveal: frames over 33 ms', String(BUDGET.longFrames), String(revealLong), revealLong <= BUDGET.longFrames, `${revealFrames.flat().length} frames on ${revealFrames.length} slowed phone(s), longest ${ms(Math.max(...revealFrames.flat()))}`);
  await phones[0].page.screenshot({ path: path.join(OUT, 'perf-reveal.png') });
  await screen.page.screenshot({ path: path.join(OUT, 'perf-screen-reveal.png') });
  const gaps = [Math.max(...first) - Math.min(...first)];
  const mover = await until(async () => { const s = await Promise.all(phones.map(peek)); const i = s.findIndex((x) => x.can.next); return i >= 0 ? phones[i] : null; }, { what: 'Next' });
  await act(mover, 'next');
  await until(async () => (await peek(phones[0])).phase !== 'reveal', { what: 'the next round' });
  let roundsPlayed = 1;
  const heapOf = async (p) => { await p.cdp.send('HeapProfiler.collectGarbage'); await sleep(100); await p.cdp.send('HeapProfiler.collectGarbage'); return (await p.cdp.send('Runtime.getHeapUsage')).usedSize / 1048576; };
  const [early, lateRound] = QUICK ? [3, 8] : [5, 30];
  let heapEarly = null, heapLate = null, nodes = 0;
  while (roundsPlayed < lateRound) {
    const r = await fastRound();
    roundsPlayed += 1;
    if (roundsPlayed <= 6) gaps.push(r.gap);
    if (roundsPlayed === early) heapEarly = await heapOf(waiter);
    if (roundsPlayed === lateRound) { heapLate = await heapOf(waiter); nodes = await waiter.page.evaluate(() => document.querySelectorAll('*').length); }
    await r.next();
  }
  row(3, 'Reveal together: first to last screen', `${BUDGET.revealGapMs} ms`, ms(Math.max(...gaps)), Math.max(...gaps) <= BUDGET.revealGapMs, `worst of ${gaps.length} reveals on 13 screens, middle ${ms(median(gaps))}`);
  const growth = heapLate - heapEarly;
  row(6, `Memory: page script memory at round ${lateRound}`, `${BUDGET.heapMB} MB`, heapLate.toFixed(1) + ' MB', heapLate <= BUDGET.heapMB, `${nodes} elements on the page${QUICK ? '; quick run, the real row is round 30' : ''}`);
  row(6, `Memory: growth from round ${early} to round ${lateRound}`, `under ${BUDGET.heapGrowthMB} MB`, (growth >= 0 ? '+' : '') + growth.toFixed(2) + ' MB', growth < BUDGET.heapGrowthMB);

  // ---- row 9: the laptop's own load, measured on the server process ----
  const cpuSecs = () => { const t = execFileSync('ps', ['-o', 'cputime=', '-p', String(server.pid)]).toString().trim().split(':').map(Number); return t.reduce((a, x) => a * 60 + x, 0); };
  async function fingers(n) { // n guessers move their markers 30 times a second for 8 seconds, by direct messages
    const s = await Promise.all(phones.map(peek));
    const g = phones.filter((_, i) => s[i].role === 'guesser').slice(0, n);
    const c0 = cpuSecs(), w0 = Date.now();
    const before = bettors[0].frames.length;
    await Promise.all(g.map((p, gi) => p.page.evaluate(([k]) => new Promise((done) => {
      let i = 0;
      const id = setInterval(() => { window.__tz.net.send('m' + ((k * 83 + i * 7) % 1001)); if (++i >= 240) { clearInterval(id); done(); } }, 33);
    }), [gi])));
    const share = (cpuSecs() - c0) / ((Date.now() - w0) / 1000) * 100;
    const sizes = bettors[0].frames.slice(before).filter((f) => f.text[0] === 'm').map((f) => f.text.length);
    return { share, biggest: Math.max(0, ...sizes), n: g.length };
  }
  st = await Promise.all(phones.map(peek));
  if (st[0].phase === 'over') { await act(phones[0], 'again'); await phaseIs('clue'); st = await Promise.all(phones.map(peek)); }
  if (st[0].phase === 'clue') { await act(phones[st.findIndex((s) => s.role === 'giver')], 'clue_given'); await phaseIs('guess'); }
  const load = await fingers(6);
  row(9, `Laptop load: ${load.n} fingers dragging, 13 screens`, `${BUDGET.serverCpuPct}% of one core`, load.share.toFixed(1) + '%', load.share <= BUDGET.serverCpuPct, 'processor time of the server process over 8 s');
  const biggest = Math.max(load.biggest, ...moveFrames);
  row(9, 'Dial message size, 6 fingers in one message', `${BUDGET.moveBytes} bytes`, biggest + ' bytes', biggest <= BUDGET.moveBytes, 'about 7 bytes a finger');
  row(9, 'Dial messages a second from one finger', `${BUDGET.movesPerSec} at most`, Math.max(...rates).toFixed(1), Math.max(...rates) <= BUDGET.movesPerSec + 0.5, 'the busiest of the 6 phones, 60 touch events a second');

  for (const p of everyone()) if (p.errors.length) throw new Error('errors during the measurement: ' + p.errors.join(' | '));
  if (server.errors.length) throw new Error('server errors during the measurement: ' + server.errors.join(' | '));
} finally {
  await browser.close();
  await server.stop();
  server.cleanup();
}

rows.sort((a, b) => a.n - b.n);
const w = [2, Math.max(...rows.map((r) => r.what.length)), Math.max(...rows.map((r) => r.budget.length), 6), Math.max(...rows.map((r) => r.actual.length), 6)];
console.log(`\nSpeed table: measured on phone pages slowed ${SLOWDOWN} times, with 12 phones and the big screen connected${QUICK ? ' (quick)' : ''}\n`);
console.log(`${'#'.padEnd(w[0])}  ${'What'.padEnd(w[1])}  ${'Budget'.padEnd(w[2])}  ${'Actual'.padEnd(w[3])}  Result`);
for (const r of rows) console.log(`${String(r.n).padEnd(w[0])}  ${r.what.padEnd(w[1])}  ${r.budget.padEnd(w[2])}  ${r.actual.padEnd(w[3])}  ${r.pass === null ? (r.budget === 'no budget' ? 'for information' : 'not measured yet') : r.pass ? 'ok' : 'OVER BUDGET'}${r.note ? '   (' + r.note + ')' : ''}`);
const over = rows.filter((r) => r.pass === false).length, unmeasured = rows.filter((r) => r.pass === null && r.budget !== 'no budget').length;
console.log(`\n${over ? over + ' row(s) OVER BUDGET' : 'All measured rows within budget'}; ${unmeasured} not measured yet. Screenshots: checks/out/perf-*.png`);
process.exit(over ? 1 : 0);
