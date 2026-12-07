// One person at one phone. They read the screen, decide where to put a finger, and notice what happens.
// Nothing here asks the app's code where a control is, whether it is ready, or what state the game is in.
import { decode, changed } from './eyes.js';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => performance.now();

export class Person {
  constructor({ name, engine, context, page, rand, report, outDir }) {
    Object.assign(this, { name, engine, context, page, rand, report, outDir });
    this.finger = null; // where the finger is while it is down
  }

  // ---- eyes ----
  async reads() { return (await this.page.locator('body').innerText()).replace(/\s+/g, ' ').trim(); }
  async sees(clip) { return decode(await this.page.screenshot({ scale: 'css', clip, animations: 'allow' })); }
  // Where a control with these words is drawn, or null if no such words are on the screen.
  async finds(words) {
    for (const loc of [this.page.getByRole('button', { name: words }), this.page.getByRole('textbox', { name: words }), this.page.getByText(words)]) {
      for (const el of await loc.all()) { if (await el.isVisible()) { const b = await el.boundingBox(); if (b && b.width > 0) return b; } }
    }
    return null;
  }
  // A still picture: waits until two looks 80 ms apart match, so a running animation is not mistaken for a response.
  async still(clip, ms = 3000) {
    const t0 = now();
    let a = await this.sees(clip);
    for (;;) {
      await sleep(80);
      const b = await this.sees(clip);
      if (changed(a, b) < 4) return b;
      if (now() - t0 > ms) return null;
      a = b;
    }
  }

  // ---- finger: a real sequence of down, moves and up, in real time ----
  // Chrome: true touch events through the browser's input pipeline. WebKit: Playwright's WebKit build has
  // no touch drag, so the sequence goes in as a primary pointer (pointerType "mouse"), also through the pipeline.
  async touch(type, pts) { await this.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...(this.palm ? [this.palm] : []), ...pts] }); }
  async down(x, y) {
    this.finger = { x, y };
    if (this.engine === 'chrome') await this.touch('touchStart', [{ x, y, id: 1 }]);
    else { await this.page.mouse.move(x, y); await this.page.mouse.down(); }
  }
  async move(x, y) {
    this.finger = { x, y };
    if (this.engine === 'chrome') await this.touch('touchMove', [{ x, y, id: 1 }]);
    else await this.page.mouse.move(x, y);
  }
  async up() {
    this.finger = null;
    if (this.engine === 'chrome') await this.touch('touchEnd', []);
    else await this.page.mouse.up();
  }
  // The hand holding the phone: its palm or thumb lies on the glass while the other hand plays. Chrome only (true multi-touch).
  async rests(x, y) { this.palm = { x, y, id: 0 }; await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [this.palm] }); }
  async unrests() { this.palm = null; await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  // Slide the finger along a slightly wobbly line, at a human pace.
  async slide(x, y, ms = 300 + this.rand() * 500) {
    const from = this.finger, t0 = now();
    for (;;) {
      const k = Math.min(1, (now() - t0) / ms), e = k * k * (3 - 2 * k), wob = Math.sin(k * 9) * 1.5 * (1 - k);
      await this.move(from.x + (x - from.x) * e + wob, from.y + (y - from.y) * e - wob);
      if (k >= 1) return;
      await sleep(12);
    }
  }
  viewport() { return this.page.viewportSize(); }
  async swipes(a, b) { await this.down(a.x, a.y); await this.slide(b.x, b.y); await this.up(); }
  // A point a thumb would land on: near the middle of the box, never the exact centre.
  aim(b) { return { x: b.x + b.width * (0.3 + this.rand() * 0.4), y: b.y + b.height * (0.3 + this.rand() * 0.4) }; }

  // After a touch at time t0, how long until the picture inside clip is seen to change. Null if it never does.
  // The time is an upper bound: it includes taking the screenshot that showed the change.
  async responds(before, clip, t0, ms = 1000) {
    for (;;) {
      const img = await this.sees(clip), t = now();
      if (changed(before, img) >= 12) return Math.round(t - t0);
      if (t - t0 > ms) return null;
    }
  }

  // ---- what a person does ----
  // Tap the control that says `words`. It must visibly do something: the words on the screen must change.
  async taps(words) {
    const box = await this.finds(words);
    if (!box) return this.fault(`looked for "${label(words)}" and it is not on the screen`);
    const was = await this.reads(), p = this.aim(box);
    let t0;
    if (this.engine === 'chrome') { await this.down(p.x, p.y); await sleep(50 + this.rand() * 70); t0 = now(); await this.up(); } // timed from the finger lifting
    else { t0 = now(); await this.page.touchscreen.tap(p.x, p.y); }
    while (now() - t0 < 2500) {
      if (await this.reads() !== was) { this.report.feel(this, `tap "${label(words)}"`, Math.round(now() - t0)); return true; }
      await sleep(30);
    }
    return this.fault(`tapped "${label(words)}" and nothing happened`);
  }
  // Press and hold the control that says `words` until the words on the screen say something new, or give up.
  async holds(words, { giveUp = 4000, letGoAt = null } = {}) {
    const box = await this.finds(words);
    if (!box) return this.fault(`looked for "${label(words)}" to hold and it is not on the screen`);
    const p = this.aim(box), clip = grow(box, 30, this.viewport());
    const before = await this.still(clip) || await this.sees(clip);
    const said = await this.reads(), t0 = now();
    await this.down(p.x, p.y);
    const seen = await this.responds(before, clip, t0, 600);
    if (seen === null) await this.fault(`pressed "${label(words)}" and nothing showed it was being held`);
    else this.report.feel(this, `press "${label(words)}" shows`, seen);
    let saidHolding = null;
    for (;;) {
      const t = await this.reads(), el = now() - t0;
      if (!saidHolding && t !== said) { saidHolding = t; }
      if (letGoAt && el >= letGoAt) { await this.up(); return { early: true, saidHolding }; }
      if (saidHolding && t !== saidHolding) { await this.up(); return { ms: Math.round(el) }; }
      if (el > giveUp) { await this.up(); await this.fault(`held "${label(words)}" for ${giveUp} ms and the screen never moved on`); return null; }
      await sleep(25);
    }
  }
  async types(words, text) {
    const box = await this.finds(words) || (await this.page.getByRole('textbox').first().boundingBox());
    if (!box) return this.fault('looked for somewhere to type and found none');
    const p = this.aim(box);
    await this.page.touchscreen.tap(p.x, p.y);
    await sleep(200);
    await this.page.keyboard.type(text, { delay: 60 });
    return true;
  }

  // Things a finger does by accident. Read from the browser, not from the app.
  async accidents(after) {
    const a = await this.page.evaluate(() => ({ sel: String(getSelection()), y: scrollY, x: scrollX, zoom: visualViewport ? visualViewport.scale : 1 }));
    if (a.sel.trim()) { await this.fault(`${after} selected text on the screen`); await this.page.evaluate(() => getSelection().removeAllRanges()); }
    if (a.x || a.y) await this.fault(`${after} scrolled the page`);
    if (Math.abs(a.zoom - 1) > 0.01) await this.fault(`${after} zoomed the page`);
  }

  async fault(what) {
    const n = this.report.fault(this, what);
    await this.page.screenshot({ path: `${this.outDir}/fault-${n}-${this.engine}-${this.name}.png` }).catch(() => {});
    return false;
  }
}

const label = (w) => (w instanceof RegExp ? w.source.split('|')[0].replace(/[\\^$]/g, '') : w);
export function grow(b, by, vp) {
  const x = Math.max(0, b.x - by), y = Math.max(0, b.y - by);
  return { x, y, width: Math.min(vp.width, b.x + b.width + by) - x, height: Math.min(vp.height, b.y + b.height + by) - y };
}
