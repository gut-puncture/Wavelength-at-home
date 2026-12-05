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
  constructor(port, dataDir = null) {
    this.port = port;
    this.own = !dataDir;
    this.dataDir = dataDir || mkdtempSync(path.join(tmpdir(), 'tz-'));
    this.errors = [];
    this.url = `http://localhost:${port}`;
  }
  async start({ fresh = false } = {}) {
    const args = ['server/index.js', '--port', String(this.port), '--no-open', '--data', this.dataDir];
    if (fresh) args.push('--new');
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
        now: text('[data-now]'), connText: text('[data-conn]'),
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
