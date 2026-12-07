// One person at a real iPhone screen: Mobile Safari in the iOS Simulator. iOS itself delivers every touch
// (ios/Finger.m), and the person knows the screen only from its picture and from reading the words in that picture.
// So the screen here is the whole phone: Safari's bars, the keyboard, and anything iOS puts on top.
import { spawn, execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { decode, changed, crop } from './eyes.js';
import { sleep, grow } from './person.js';

const HELPER = 'http://127.0.0.1:4799';
const get = (p) => fetch(HELPER + p);
const post = async (p, body = {}) => (await fetch(HELPER + p, { method: 'POST', body: JSON.stringify(body) })).text();
const sim = (...args) => execFileSync('xcrun', ['simctl', ...args], { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
const SAFARI = 'com.apple.mobilesafari';

export function haveXcode() { try { execFileSync('xcodebuild', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } }

// Boots the phone and starts the helper that touches and looks. Takes about a minute.
export async function startIPhone(root, device) {
  const proj = path.join(root, 'checks/person/ios/Finger.xcodeproj');
  const xcb = spawn('xcodebuild', ['test', '-project', proj, '-scheme', 'Finger', '-destination', `platform=iOS Simulator,name=${device}`, '-derivedDataPath', path.join(root, 'checks/out/person-ios')], { stdio: 'ignore' });
  let gone = false;
  xcb.on('exit', () => { gone = true; });
  for (const t0 = Date.now(); ;) {
    if (await get('/shot').then((r) => r.ok, () => false)) break;
    if (gone || Date.now() - t0 > 300000) throw new Error(`the iPhone helper did not start on "${device}". Try: xcodebuild test -project ${proj} -scheme Finger -destination 'platform=iOS Simulator,name=${device}'`);
    await sleep(1000);
  }
  return { async stop() { await get('/quit').catch(() => {}); await sleep(500); xcb.kill(); try { sim('shutdown', device); } catch { /* already off */ } } };
}

const straight = (s) => s.replace(/[’‘]/g, "'").replace(/…/g, '...');
const label = (w) => (w instanceof RegExp ? w.source.split('|')[0].replace(/[\\^$]/g, '') : w);

export class IPhone {
  constructor({ name, rand, report, outDir }) { Object.assign(this, { name, rand, report, outDir, engine: 'ios', finger: null, done: new Set() }); }
  async opens(url) {
    this.url = url;
    try { sim('terminate', 'booted', SAFARI); } catch { /* not running */ }
    sim('openurl', 'booted', url);
    const img = await this.sees();
    this.size = { width: img.w, height: img.h };
    for (const t0 = Date.now(); Date.now() - t0 < 20000;) { if (/Type your name/.test(await this.reads())) return; await sleep(500); }
    await this.fault('opened the game in Safari and the join screen did not come up');
  }
  viewport() { return this.size; }

  // ---- eyes ----
  async lines() { // every line of words on the screen, top to bottom, without the phone's own status bar
    const all = await (await get('/words')).json();
    return all.map((o) => ({ ...o, t: straight(o.t) })).filter((o) => o.y > 45).sort((a, b) => a.y - b.y || a.x - b.x);
  }
  async reads() { return (await this.lines()).map((o) => o.t).join(' '); }
  async sees(clip) { const img = decode(Buffer.from(await (await get('/shot')).arrayBuffer())); return clip ? crop(img, clip) : img; }
  async still(clip, ms = 4000) {
    const t0 = Date.now();
    let a = await this.sees(clip);
    for (;;) {
      const b = await this.sees(clip);
      if (changed(a, b) < 4) return b;
      if (Date.now() - t0 > ms) return null;
      a = b;
    }
  }
  // The shortest line that says these words: a button's own words, not a sentence that mentions them.
  async finds(words) {
    const hit = (await this.lines()).filter((o) => (words instanceof RegExp ? words.test(o.t) : o.t.toLowerCase().includes(straight(words).toLowerCase())));
    hit.sort((a, b) => a.t.length - b.t.length);
    return hit[0] ? { x: hit[0].x, y: hit[0].y, width: hit[0].w, height: hit[0].h } : null;
  }
  aim(b) { return { x: b.x + b.width * (0.3 + this.rand() * 0.4), y: b.y + b.height * (0.3 + this.rand() * 0.4) }; }

  // ---- finger ----
  // Each finger is a list of [ms, x, y]: down at the first point, up at the last. iOS plays them in real time.
  async touches(fingers, wait = true) { const r = await post('/touch', { fingers, wait }); if (r !== 'ok') throw new Error('iOS refused the touch: ' + r); }
  // Add a slide to a finger's path: a point every 16 ms along a slightly wobbly line.
  glide(pts, to, ms) {
    const [t0, x0, y0] = pts[pts.length - 1];
    for (let t = 16; t <= ms; t += 16) { const k = t / ms, e = k * k * (3 - 2 * k), wob = Math.sin(k * 9) * 1.5 * (1 - k); pts.push([t0 + t, x0 + (to.x - x0) * e + wob, y0 + (to.y - y0) * e - wob]); }
    pts.push([t0 + ms, to.x, to.y]);
    return pts;
  }
  stay(pts, ms) { const [t, x, y] = pts[pts.length - 1]; pts.push([t + ms, x, y]); return pts; }
  async swipes(a, b) { await this.touches([this.glide([[0, a.x, a.y]], b, 400)]); }

  // ---- what a person does ----
  async taps(words) {
    const box = await this.finds(words);
    if (!box) return this.fault(`looked for "${label(words)}" and it is not on the screen`);
    const was = await this.reads(), p = this.aim(box);
    await this.touches([[[0, p.x, p.y], [70, p.x, p.y]]]);
    for (const t0 = Date.now(); Date.now() - t0 < 4000;) if (await this.reads() !== was) return true;
    return this.fault(`tapped "${label(words)}" and nothing happened`);
  }
  // Press and hold. A person gives a hold button under two seconds before deciding it is broken.
  async holds(words, { letGoAt = null } = {}) {
    const box = await this.finds(words);
    if (!box) return this.fault(`looked for "${label(words)}" to hold and it is not on the screen`);
    const p = this.aim(box), clip = grow(box, 30, this.size), ms = letGoAt || 1800;
    const before = await this.still(clip) || await this.sees(clip), said = await this.reads(), t0 = Date.now();
    await this.touches([[[0, p.x, p.y], [ms, p.x, p.y]]], false);
    let shown = ms <= 600; // too short a press to look twice
    while (!shown && Date.now() - t0 < 1200) shown = changed(before, await this.sees(clip)) >= 12;
    if (!shown) await this.fault(`pressed "${label(words)}" and nothing showed it was being held`);
    await sleep(Math.max(0, ms + 500 - (Date.now() - t0)));
    await this.accidents(`holding "${label(words)}"`);
    if (letGoAt) return { early: true };
    if (await this.reads() === said) await this.fault(`held "${label(words)}" for ${ms} ms and the screen never moved on`);
    return {};
  }
  async types(words, text) {
    const box = await this.finds(words);
    if (!box) return this.fault('looked for somewhere to type and found none');
    const p = this.aim(box);
    await this.touches([[[0, p.x, p.y], [70, p.x, p.y]]]);
    await sleep(800); // the keyboard slides up
    await post('/type', { text });
    return true;
  }

  // A guesser's drag on the dial. Slower to start than on the other engines, so that one look can catch the marker
  // arriving under a still finger before it moves.
  async dragsDial(dial, from, to, style) {
    const pts = [[0, from.x, from.y]], fingers = [pts];
    let lead = 0;
    if (style === 'palm on the edge') { // the holding hand lies on the glass first; the playing finger comes down later
      lead = 1500;
      pts[0][0] = lead;
      fingers.push([[0, 5, from.y + 40], [lead + 4000, 6, from.y + 42]]);
    }
    this.stay(pts, style === 'rest' ? 1300 : 800);     // 'rest' is past iOS's own long press (about half a second)
    if (style === 'overshoot') { this.glide(pts, dial.at(this.rand(), 0.9), 450); this.stay(pts, 150); }
    if (style === 'off the edge') { this.glide(pts, { x: this.size.width - 1, y: to.y }, 400); this.stay(pts, 100); }
    this.glide(pts, to, 500); this.stay(pts, 250);
    if (fingers[1]) fingers[1][1][0] = pts[pts.length - 1][0] + 300;
    const total = fingers.reduce((m, f) => Math.max(m, f[f.length - 1][0]), 0);

    let before = lead ? null : await this.still(dial.clip) || await this.sees(dial.clip);
    const t0 = Date.now();
    await this.touches(fingers, false);
    if (lead) { await sleep(500); before = await this.sees(dial.clip); await sleep(Math.max(0, lead - (Date.now() - t0))); }
    let atDown = null;
    while (Date.now() - t0 < lead + 700) { const img = await this.sees(dial.clip); if (changed(before, img) >= 12) { atDown = img; break; } }
    if (!atDown) await this.fault(style === 'palm on the edge' ? 'with the holding hand resting on the edge of the dial, touched the dial with a finger and no marker came to it' : 'touched the dial and no marker appeared');
    await sleep(Math.max(0, total + 400 - (Date.now() - t0)));
    if (atDown && changed(atDown, await this.sees(dial.clip)) < 12) await this.fault('slid a finger on the dial and the marker did not follow');
    await this.accidents(`sliding on the dial (${style})`);
    return !!atDown;
  }
  // A thumb pressed on plain words for a second, then swept over them and up onto the dial.
  async wanders(dial) {
    const start = { x: this.size.width * (0.15 + this.rand() * 0.2), y: Math.min(this.size.height - 120, dial.clip.y + dial.clip.height + 60 + this.rand() * 40) };
    const pts = this.stay([[0, start.x, start.y]], 1100);
    this.glide(pts, { x: this.size.width - start.x, y: start.y + 10 }, 400); this.glide(pts, dial.at(0.3, 0.6), 400); this.glide(pts, dial.at(0.8, 0.7), 400);
    await this.touches([pts]);
    await this.accidents('a finger wandering from the words onto the dial');
  }
  // Pressing on words without moving: the plain iOS way to select text.
  async pressesWords(words) {
    const box = await this.finds(words);
    if (!box) return;
    const p = this.aim(box);
    await this.touches([[[0, p.x, p.y], [1300, p.x + 1, p.y]]]);
    await sleep(400);
    await this.accidents(`pressing a thumb on the words "${label(words)}"`);
  }

  // ---- things only a real phone does ----
  // The phone takes the touch away: the person goes to the home screen with a finger still on the dial, then comes back.
  async leavesAndReturns(dial) {
    const a = dial.at(0.5, 0.7), was = await this.reads();
    await this.touches([[[0, a.x, a.y], [2500, a.x + 2, a.y]]], false);
    await sleep(900);
    await post('/home');
    await sleep(2500);
    await post('/front', { app: SAFARI });
    await sleep(2500);
    const now = await this.reads();
    if (!/Drag|hold/i.test(now)) await this.fault(`went to the home screen and back, and the screen now says: ${now.slice(0, 100)} (before: ${was.slice(0, 60)})`);
  }
  // Safari throws the tab away (it does this to save memory) and loads the page again when the person returns.
  async losesTab() {
    try { sim('terminate', 'booted', SAFARI); } catch { /* not running */ }
    await sleep(800);
    await post('/front', { app: SAFARI });
    let now = '';
    for (const t0 = Date.now(); Date.now() - t0 < 12000;) { now = await this.reads(); if (/Drag|Waiting|clue|Next/.test(now)) return; await sleep(500); }
    await this.fault(`Safari reloaded the game and the seat did not come back. The screen says: ${now.slice(0, 120)}`);
  }

  // What a finger does by accident on an iPhone, seen on the screen itself: the Copy menu means text got selected;
  // the top line of the page in a new place means the page moved.
  async accidents(after) {
    const lines = await this.lines();
    if (lines.some((o) => /^(Copy|Look Up|Translate|Select All|Share\.*|Search Web)$/i.test(o.t) || /Copy.*Look Up/i.test(o.t))) {
      await this.fault(`${after} brought up the iPhone's Copy menu: text was selected`);
      await this.touches([[[0, this.size.width / 2, 70], [60, this.size.width / 2, 70]]]); // tap an empty place to put it away
      await sleep(500);
    }
    const top = lines[0];
    if (top && this.top && top.t === this.top.t && Math.abs(top.y - this.top.y) > 6) await this.fault(`${after} moved the page: "${top.t}" is ${Math.round(top.y - this.top.y)} points from where it was`);
    if (top) this.top = top;
  }

  async keeps(name) { writeFileSync(`${this.outDir}/${name}.png`, Buffer.from(await (await get('/shot')).arrayBuffer())); }
  async fault(what) {
    const n = this.report.fault(this, what);
    try { writeFileSync(`${this.outDir}/fault-${n}-ios-${this.name}.png`, Buffer.from(await (await get('/shot')).arrayBuffer())); } catch { /* the picture is a help, not the result */ }
    return false;
  }
}
