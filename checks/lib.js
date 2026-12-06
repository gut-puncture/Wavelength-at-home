// Shared by the two standing checks (npm run play, npm run perf): start the real server,
// open real pages in headless Chrome, and touch them the way fingers do.
// Looks are reached only through the data-* hooks, so a new look needs no change here.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function rng(seed) { // small seeded generator so a failing run can be repeated
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  next.int = (n) => Math.floor(next() * n);
  next.pick = (arr) => arr[next.int(arr.length)];
  next.chance = (p) => next() < p;
  return next;
}

export async function until(fn, { ms = 10000, every = 40, what = 'condition' } = {}) {
  const t0 = Date.now();
  let last;
  for (;;) {
    try { last = await fn(); } catch (e) { last = undefined; if (Date.now() - t0 > ms) throw e; }
    if (last) return last;
    if (Date.now() - t0 > ms) throw new Error(`STUCK: waited ${ms} ms for ${what}`);
    await sleep(every);
  }
}

// ---------- the real server, as `npm start` runs it ----------
export class Server {
  constructor(port, dataDir = null, extraArgs = []) {
    this.port = port;
    this.extraArgs = extraArgs;
    this.own = !dataDir;
    this.dataDir = dataDir || mkdtempSync(path.join(tmpdir(), 'tz-'));
    this.errors = [];
    this.url = `http://localhost:${port}`;
  }
  async start({ fresh = false } = {}) {
    const args = ['server/index.js', '--port', String(this.port), '--no-open', '--data', this.dataDir];
    if (fresh) args.push('--new');
    args.push(...this.extraArgs);
    this.proc = spawn(process.execPath, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    this.pid = this.proc.pid;
    this.proc.stderr.on('data', (d) => this.errors.push(String(d)));
    this.proc.stdout.on('data', () => {});
    this.exited = new Promise((r) => this.proc.on('exit', r));
    await until(async () => (await fetch(this.url + '/qr.svg').catch(() => null))?.ok, { ms: 8000, what: `server on port ${this.port}` });
  }
  async stop(signal = 'SIGTERM') {
    if (!this.proc) return;
    this.proc.kill(signal);
    await this.exited;
    this.proc = null;
  }
  cleanup() { if (this.own) rmSync(this.dataDir, { recursive: true, force: true }); }
}

export async function launch() {
  return chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
}

export const SIZES = [[320, 568], [360, 740], [375, 667], [390, 844], [412, 915], [430, 932], [360, 640], [393, 852], [414, 896], [768, 1024], [375, 812], [428, 926]];

// ---------- one phone (or the big screen) ----------
export class Phone {
  constructor(browser, server, { name = null, size = [390, 844], screen = false, look = null, log = () => {} } = {}) {
    Object.assign(this, { browser, server, name, size, screen, look, log });
    this.errors = [];     // page errors, console errors, failed requests
    this.frames = [];     // every message the laptop sent this phone: { t, text }
    this.sent = [];       // every message this phone sent
    this.away = false;
    this.bytes = 0;
  }
  get label() { return this.screen ? 'big screen' : this.name; }
  async open({ touch = true } = {}) {
    this.context = await this.browser.newContext({
      viewport: { width: this.size[0], height: this.size[1] }, hasTouch: touch && !this.screen, isMobile: touch && !this.screen,
      deviceScaleFactor: this.screen ? 1 : 2,
    });
    await this.newPage();
  }
  async newPage() {
    const page = this.page = await this.context.newPage();
    page.on('pageerror', (e) => this.errors.push(`${this.label}: page error: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      // while the server is deliberately down, the browser logs its own refused connections
      if (this.server.proc === null && /ERR_CONNECTION_REFUSED|WebSocket connection/.test(m.text())) return;
      if (/WebSocket connection to .* failed/.test(m.text()) && this.expectDrops) return;
      this.errors.push(`${this.label}: console error: ${m.text()}`);
    });
    page.on('response', (r) => { if (r.status() >= 400) this.errors.push(`${this.label}: ${r.status()} for ${r.url()}`); });
    page.on('websocket', (ws) => {
      ws.on('framereceived', (f) => this.frames.push({ t: Date.now(), text: String(f.payload) }));
      ws.on('framesent', (f) => this.sent.push({ t: Date.now(), text: String(f.payload) }));
    });
    this.cdp = await this.context.newCDPSession(page);
    await page.goto(this.server.url + (this.screen ? '/screen' : '/') + (this.look ? '?look=' + this.look : ''));
    await until(() => page.evaluate(() => !!(window.__tz && window.__tz.view)), { what: `${this.label} to get its first view` });
    this.away = false;
  }
  async close() { await this.context.close().catch(() => {}); }

  // What this screen shows and believes right now.
  async state() {
    return this.page.evaluate(() => {
      const app = window.__tz, v = app.view, root = document.getElementById('app');
      const shown = (el) => !!el && !el.closest('[hidden]') && el.getClientRects().length > 0;
      const text = (sel) => { const el = root.querySelector(sel); return shown(el) ? el.textContent.trim() : null; };
      return {
        phase: root.dataset.phase, role: root.dataset.role, rev: v.rev, conn: app.status,
        now: text('[data-now]'), goal: text('[data-goal-teams]'), connText: text('[data-conn]'),
        buttons: [...root.querySelectorAll('[data-do]')].filter((b) => shown(b) && !b.disabled).map((b) => b.dataset.do),
        holdShown: shown(root.querySelector('[data-hold]')),
        scoreA: text('[data-score="A"]'), scoreB: text('[data-score="B"]'), total: text('[data-total]'),
        cardLeft: text('[data-card-left]'), cardRight: text('[data-card-right]'),
        joinError: text('[data-join-error]'),
        scroll: [window.scrollX, window.scrollY, window.visualViewport ? window.visualViewport.offsetTop : 0],
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        // controls that are shown but run off the edge of the screen (inside a scrolling list does not count)
        clipped: [...root.querySelectorAll('button, input')].filter((el) => {
          if (!shown(el)) return false;
          for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowY)) return false;
          const b = el.getBoundingClientRect();
          return b.left < -1 || b.top < -1 || b.right > window.innerWidth + 1 || b.bottom > window.innerHeight + 1;
        }).map((el) => el.dataset.do || el.textContent.trim().slice(0, 20) || el.tagName),
        markersDrawn: [...root.querySelectorAll('[data-marker]')].filter(shown).map((m) => m.dataset.marker).sort(),
        view: v, markers: Object.fromEntries(app.markers),
      };
    });
  }
  async box(selector) {
    const b = await this.page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el || el.closest('[hidden]') || !el.getClientRects().length) return null;
      el.scrollIntoView({ block: 'nearest' });
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const top = document.elementFromPoint(x, y);
      return { x, y, covered: !(top && (el.contains(top) || top.contains(el))) };
    }, selector);
    if (!b) throw new Error(`${this.label}: nothing to press at ${selector}`);
    if (b.covered) throw new Error(`${this.label}: ${selector} is covered by something else`);
    return b;
  }
  async touch(type, points) {
    await this.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, i) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, id: p.id ?? i })) });
  }
  // A finger tap (or a mouse click on the big screen).
  async tap(selector, { twice = false } = {}) {
    const b = await this.box(selector);
    // a person cannot aim at a button in the first third of a second after the screen changes
    if (!this.screen) await sleep(await this.page.evaluate(() => window.__tz.tapsOpenIn()) + 20);
    for (let i = 0; i < (twice ? 2 : 1); i++) {
      if (this.screen) await this.page.mouse.click(b.x, b.y);
      else { await this.touch('touchStart', [b]); await this.touch('touchEnd', []); }
      if (twice && i === 0) await sleep(70);
    }
  }
  async pressDown(selector) { const b = await this.box(selector); await this.touch('touchStart', [b]); return b; }
  async liftUp() { await this.touch('touchEnd', []); }

  // Where on this phone's glass a dial value sits.
  async dialPoint(value, radiusScale = 1) {
    return this.page.evaluate(([v, k]) => {
      const g = window.__tz.geometry(), a = Math.PI * (1 - v / 1000);
      return { x: g.cx + g.r * k * Math.cos(a), y: g.cy - g.r * k * Math.sin(a) };
    }, [value, radiusScale]);
  }
  // Drag this phone's marker to a value with a real finger path. extraFinger adds a second,
  // stray finger on the dial partway through.
  async dragMarker(value, { steps = 6, from = null, extraFinger = false, stepMs = 12 } = {}) {
    const start = await this.dialPoint(from ?? Math.max(0, Math.min(1000, value + (value > 500 ? -260 : 260))), 0.8);
    const end = await this.dialPoint(value);
    await this.touch('touchStart', [start]);
    for (let i = 1; i <= steps; i++) {
      const p = { x: start.x + (end.x - start.x) * i / steps, y: start.y + (end.y - start.y) * i / steps };
      const pts = [p];
      if (extraFinger && i >= 2 && i < steps) pts.push({ x: start.x, y: start.y - 30, id: 1 });
      if (extraFinger && i === 2) await this.touch('touchStart', pts); else await this.touch('touchMove', pts);
      await sleep(stepMs);
    }
    await this.touch('touchEnd', []);
    return end;
  }
  // The phone's screen locks: the page is hidden and frozen. `dropLine` also cuts the connection, as a long sleep does.
  async lockScreen({ dropLine = false } = {}) {
    this.expectDrops = true;
    await this.page.evaluate((drop) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
      if (drop) window.__tz.net.kill();
    }, dropLine);
    await sleep(30);
    await this.cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
    this.away = true;
  }
  async unlockScreen() {
    await this.cdp.send('Page.setWebLifecycleState', { state: 'active' });
    await this.page.evaluate(() => {
      delete document.visibilityState; delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    this.away = false;
  }
  async refresh() {
    await this.page.reload();
    await until(() => this.page.evaluate(() => !!(window.__tz && window.__tz.view)), { what: `${this.label} to come back after a refresh` });
  }
  async leave() { await this.page.close(); this.away = true; }       // closes the tab; the phone's memory of who it is stays
  async comeBack() { await this.newPage(); }
  async join(name = this.name) {
    await this.page.fill('[data-join-name]', name);
    await this.tap('[data-join-go]');
  }
  // Speak to the laptop directly through this page's own connection (for cheating attempts).
  async sendRaw(text) { await this.page.evaluate((t) => window.__tz.net.send(t), text); }
  async throttle(rate) { await this.cdp.send('Emulation.setCPUThrottlingRate', { rate }); }
}

// ---------- the layout check ----------
// Runs inside a page and lists every fault it can see: anything off the screen, cut short or drawn
// over something else; text smaller than the room allows or with too little contrast; anything to
// press that is under 48 px. It reads only what is drawn; it knows nothing about any look.
// The rules: phones, text at least 16 px; the big screen, at least 3.3% of its height; contrast at least 7 to 1.
export function layoutFaults() {
  const W = window.innerWidth, H = window.innerHeight, root = document.getElementById('app'), out = [];
  const big = window.__tz && window.__tz.role === 'screen';
  const MIN_TEXT = big ? Math.floor(H * 0.033) : 16, MIN_CONTRAST = 7, MIN_TAP = 48;
  const overlay = [...root.querySelectorAll('.overlay')].find((o) => !o.hidden);
  const scope = overlay || root;
  const shown = (el) => { if (el.closest('[hidden]') || !el.getClientRects().length) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.opacity !== '0'; };
  const scroller = (el) => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowY)) return a; return null; };
  const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const name = (el) => `"${(el.textContent || el.getAttribute('aria-label') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 28)}"`;
  const rgba = (c) => { const m = c.match(/[\d.]+/g) || [0, 0, 0, 0]; return [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1]; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
  const ground = (el) => { // the colour behind an element's words, with anything see-through laid over it
    const layers = [];
    for (let a = el; a; a = a.parentElement) {
      const c = rgba(getComputedStyle(a).backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] >= 0.99) break;
    }
    let bg = [255, 255, 255, 1];
    for (const c of layers.reverse()) bg = over(c, bg);
    const btn = el.closest('button');
    for (const f of btn ? btn.querySelectorAll('.fill') : []) if (f.offsetHeight > btn.offsetHeight / 2) bg = over(rgba(getComputedStyle(f).backgroundColor), bg); // a hold filling up darkens the button
    return bg;
  };
  if (document.documentElement.scrollWidth > W + 1) out.push('the page is wider than the screen');
  if (document.documentElement.scrollHeight > H + 1) out.push('the page is taller than the screen');
  const things = [];
  for (const el of scope.querySelectorAll('*')) {
    if (el.closest('svg') && el.tagName !== 'text') continue;
    if (!shown(el)) continue;
    const marker = el.matches('[data-marker]');
    const isText = ownText(el), solid = isText || /^(BUTTON|INPUT|IMG)$/.test(el.tagName) || el.tagName === 'text' || marker;
    if (!solid) continue;
    let b = el.getBoundingClientRect();
    b = { left: b.left, right: b.right, top: b.top, bottom: b.bottom };
    if (isText && !marker && !/^(BUTTON|INPUT)$/.test(el.tagName) && el.tagName !== 'text' && !el.matches('.plate')) { // the words themselves, not the box they sit in
      const r = document.createRange(); r.selectNodeContents(el); const t = r.getBoundingClientRect();
      if (t.width) b = { left: Math.max(b.left, t.left), right: Math.min(b.right, t.right), top: Math.max(b.top, t.top), bottom: Math.min(b.bottom, t.bottom) };
    }
    const sc = scroller(el);
    if (sc) { // inside a list that scrolls: only the part on show counts
      const s = sc.getBoundingClientRect();
      b = { left: Math.max(b.left, s.left), right: Math.min(b.right, s.right), top: Math.max(b.top, s.top), bottom: Math.min(b.bottom, s.bottom) };
      if (b.right - b.left < 1 || b.bottom - b.top < 1) continue;
    }
    things.push({ el, b, name: name(el), marker });
    if (b.left < -0.5 || b.right > W + 0.5 || b.top < -0.5 || b.bottom > H + 0.5) out.push(`${name(el)} runs off the screen (${Math.round(b.left)},${Math.round(b.top)} to ${Math.round(b.right)},${Math.round(b.bottom)} on ${W}x${H})`);
    const cs = getComputedStyle(el);
    if (isText || el.tagName === 'INPUT') {
      if ((cs.overflowX !== 'visible' || el.tagName === 'INPUT') && el.scrollWidth > el.clientWidth + 1) out.push(`${name(el)} is cut short (${el.scrollWidth} px of text in ${el.clientWidth} px)`);
      if (cs.overflowY !== 'visible' && el.tagName !== 'INPUT' && el.scrollHeight > el.clientHeight + 1) out.push(`${name(el)} is cut off at the bottom (${el.scrollHeight} px of text in ${el.clientHeight} px)`);
      const size = parseFloat(cs.fontSize);
      if (size < MIN_TEXT - 0.01) out.push(`${name(el)} is ${size.toFixed(1)} px, under the ${MIN_TEXT} px minimum`);
      const fg = over(rgba(cs.color), ground(el)), bg = ground(el), a = lum(fg), c = lum(bg), ratio = (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
      if (ratio < MIN_CONTRAST) out.push(`${name(el)} has contrast ${ratio.toFixed(1)} to 1, under ${MIN_CONTRAST}`);
      if (el.tagName === 'INPUT' && el.placeholder) {
        const pc = lum(over(rgba(getComputedStyle(el, '::placeholder').color), bg)), pr = (Math.max(pc, c) + 0.05) / (Math.min(pc, c) + 0.05);
        if (pr < MIN_CONTRAST) out.push(`the hint in ${name(el)} has contrast ${pr.toFixed(1)} to 1, under ${MIN_CONTRAST}`);
      }
    }
  }
  // everything a finger presses
  for (const el of scope.querySelectorAll('button, input, [data-do], [data-hold], [data-end]')) {
    if (!shown(el)) continue;
    const t = el.closest('label') || el, b = t.getBoundingClientRect();
    if (b.width < MIN_TAP - 0.5 || b.height < MIN_TAP - 0.5) out.push(`${name(t)} is ${Math.round(b.width)} by ${Math.round(b.height)} px to press, under ${MIN_TAP}`);
  }
  const hit = (a, b, slack = 1) => a.left < b.right - slack && b.left < a.right - slack && a.top < b.bottom - slack && b.top < a.bottom - slack;
  for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) {
    const a = things[i], b = things[j];
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    if (a.marker && b.marker) continue; // two people who agree stand on the same spot; their names must still be apart
    if (hit(a.b, b.b)) out.push(`${a.name} and ${b.name} overlap`);
  }
  // the real lines of words: none may spill out of its own box, and no two may touch
  const lines = [], touching = new Set();
  for (const t of things) {
    if (t.marker || t.el.tagName === 'text' || /^(INPUT|IMG)$/.test(t.el.tagName)) continue;
    const box = t.el.getBoundingClientRect(), sc = scroller(t.el), clip = sc && sc.getBoundingClientRect(), inline = getComputedStyle(t.el).display === 'inline';
    let spilled = false;
    for (const n of t.el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const q of r.getClientRects()) {
        if (q.width < 1) continue;
        const mid = (q.top + q.bottom) / 2;
        if (clip && (mid < clip.top || mid > clip.bottom)) continue;
        if (!spilled && !inline && (mid < box.top - 1 || mid > box.bottom + 1 || q.left < box.left - 1.5 || q.right > box.right + 1.5)) { spilled = true; out.push(`${t.name} spills out of its own box`); }
        const pad = (q.bottom - q.top) * 0.22; // the letters themselves, without the air above and below a line
        lines.push({ el: t.el, name: t.name, b: { left: q.left, right: q.right, top: q.top + pad, bottom: q.bottom - pad } });
      }
      // a line may end only where a word ends (or after a hyphen, dot, colon or slash), never inside a word
      const text = n.textContent;
      if (r.getClientRects().length > 1) for (let i = 1, was = null; i < text.length; i++) {
        const c = document.createRange(); c.setStart(n, i); c.setEnd(n, i + 1);
        const q = c.getClientRects()[0];
        if (!q || q.width < 0.5) continue;
        if (was && q.top > was.bottom - 2 && /\S/.test(text[i]) && /[^\s\-.:\/]/.test(text[i - 1])) { out.push(`${t.name} breaks inside a word, before "${text.slice(i, i + 6).trim()}"`); break; }
        was = q;
      }
    }
  }
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const a = lines[i], b = lines[j];
    if (a.el === b.el || !hit(a.b, b.b)) continue;
    const k = a.name + '|' + b.name;
    if (!touching.has(k)) { touching.add(k); out.push(`the words of ${a.name} and ${b.name} touch`); }
  }
  // the needle against everything on the dial that carries words; each name's line against other names
  const dial = scope.querySelector('[data-dial]'), needle = dial && scope.querySelector('[data-needle]');
  if (dial && shown(dial)) {
    if (needle && shown(needle)) {
      const g = window.__tz.geometry(), deg = parseFloat((needle.style.transform.match(/rotate\(([-\d.]+)deg\)/) || [0, 0])[1]) * Math.PI / 180;
      const len = needle.offsetHeight, half = needle.offsetWidth / 2 + 1, tip = { x: g.cx + Math.sin(deg) * len, y: g.cy - Math.cos(deg) * len };
      const far = (px, py) => { const vx = tip.x - g.cx, vy = tip.y - g.cy, t = Math.max(0, Math.min(1, ((px - g.cx) * vx + (py - g.cy) * vy) / (vx * vx + vy * vy))); return Math.hypot(px - g.cx - vx * t, py - g.cy - vy * t); };
      for (const t of things) {
        if (!dial.contains(t.el) || t.marker) continue;
        const cx = (t.b.left + t.b.right) / 2, cy = (t.b.top + t.b.bottom) / 2, rad = Math.min(t.b.right - t.b.left, t.b.bottom - t.b.top) / 2;
        if (far(cx, cy) < rad * 0.8 + half) out.push(`the needle crosses ${t.name}`);
      }
    }
    const d = dial.getBoundingClientRect(), poles = [];
    const turn = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    for (const line of dial.querySelectorAll('.stems line')) {
      if (getComputedStyle(line).display === 'none') continue;
      const x1 = +line.getAttribute('x1') + d.left, y1 = +line.getAttribute('y1') + d.top, x2 = +line.getAttribute('x2') + d.left, y2 = +line.getAttribute('y2') + d.top;
      // a name's line never runs through someone else's marker, and never crosses another name's line
      for (const t of things) {
        if (!t.marker) continue;
        const cx = (t.b.left + t.b.right) / 2, cy = (t.b.top + t.b.bottom) / 2, rad = (t.b.right - t.b.left) / 2;
        if (Math.hypot(cx - x1, cy - y1) < rad + 3) continue; // its own marker, or one standing on the same spot
        const vx = x2 - x1, vy = y2 - y1, k = Math.max(0, Math.min(1, ((cx - x1) * vx + (cy - y1) * vy) / (vx * vx + vy * vy || 1)));
        if (Math.hypot(cx - x1 - vx * k, cy - y1 - vy * k) < rad - 1) out.push("a name's line runs through a marker");
      }
      const a = { x: x1, y: y1 }, b = { x: x2, y: y2 };
      for (const p of poles) if (turn(a, b, p.a) * turn(a, b, p.b) < 0 && turn(p.a, p.b, a) * turn(p.a, p.b, b) < 0) out.push("two names' lines cross");
      poles.push({ a, b });
      for (const t of things) {
        if (!t.el.classList.contains('plate')) continue;
        for (let k = 0; k <= 20; k++) {
          const x = x1 + (x2 - x1) * k / 20, y = y1 + (y2 - y1) * k / 20;
          if (x > t.b.left + 2 && x < t.b.right - 2 && y > t.b.top + 2 && y < t.b.bottom - 3) { out.push(`a name's line runs through ${t.name}`); break; }
        }
      }
    }
  }
  // the dial keeps its place whatever the words around it say: a long sentence or caption must not move it
  const nowEl = scope.querySelector('[data-now]'), capEl = scope.querySelector('[data-cap]');
  if (!big && dial && shown(dial) && nowEl && capEl) {
    const place = () => { const b = dial.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((v) => Math.round(v * 10) / 10).join(' '); };
    const keepNow = nowEl.innerHTML, keepCap = capEl.innerHTML, before = place();
    const long = 'Last turn. Someone with a long name skipped their turn. Drag your marker and argue with everyone until the needle looks right, then hold the button.';
    nowEl.textContent = long; const a = place();
    nowEl.textContent = ''; const b = place();
    nowEl.innerHTML = keepNow;
    capEl.textContent = long; const c = place();
    capEl.textContent = ''; const d = place();
    capEl.innerHTML = keepCap;
    document.getAnimations().forEach((x) => x.finish()); // putting the caption back restarts its fade
    if (a !== before || b !== before) out.push(`the dial moves when the sentence changes length (${before} / ${a} / ${b})`);
    if (c !== before || d !== before) out.push(`the dial moves when the caption changes length (${before} / ${c} / ${d})`);
  }
  return [...new Set(out)];
}
