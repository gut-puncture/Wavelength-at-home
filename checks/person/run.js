// The person-like run: one person plays several seats of the real game, on phone browsers, by looking and touching.
//   node checks/person/run.js            WebKit (Safari's engine), Chrome, and a real iPhone screen: 3 seats, 4 rounds each
//   --engine webkit|chrome|ios   --device "iPhone 17e"   --seats 4   --rounds 6   --seed 7   --say (print what each seat reads)
//   --style "palm on the edge" (every drag done one way, to repeat a fault)
// It exits 1 if anything a person would call broken happened. Pictures of each fault go to checks/out/person/.
//
// The rules it keeps (docs/PROCESS.md): it knows a screen only by its words and its picture; it finds a control by
// what it says or looks like; a touch that changes nothing is a fault the first time; touches are real sequences
// in real time. It needs Playwright's WebKit once: npx playwright-core install webkit (about 320 MB).
// The webkit lane is Safari's engine built for the Mac, not Safari on an iPhone. The ios lane is the real thing:
// Mobile Safari in the iOS Simulator (needs Xcode), with one seat on the iPhone and the others in WebKit beside it.
// It is where the iPhone-only faults show: the Copy menu, a touch the system takes, Safari's bars, a tab thrown away.
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { webkit, chromium, devices } from 'playwright-core';
import { Server, ROOT, rng } from '../lib.js';
import { Person, sleep, grow } from './person.js';
import { IPhone, startIPhone, haveXcode } from './iphone.js';
import { biggestColouredShape, changed } from './eyes.js';

const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : process.argv[i + 1]; };
const SAY = process.argv.includes('--say');
const ENGINES = arg('engine', haveXcode() ? 'webkit,chrome,ios' : 'webkit,chrome').split(','), SEATS = +arg('seats', 3), ROUNDS = +arg('rounds', 4), SEED = +arg('seed', 1);
const OUT = path.join(ROOT, 'checks/out/person', arg('out', ''));
const LOCK = /Hold to lock|Hold, don.t tap/; // the same button, which changes its words after a tap
const NAMES = ['Asha', 'Bala', 'Chitra', 'Dev', 'Esha', 'Farid'];
// The phones people have: an iPhone on Safari's engine, an Android phone on Chrome.
const PHONE = { webkit: devices['iPhone 13'], chrome: devices['Pixel 7'] };
const IOS_STYLES = ['rest', 'palm on the edge', 'plain', 'off the edge', 'overshoot']; // the iPhone seat has few turns, so it takes these in order

class Report {
  constructor() { this.faults = []; this.feels = new Map(); this.notes = new Map(); this.tried = new Map(); this.round = 0; }
  fault(p, what) { this.same = what === this.last ? this.same + 1 : 1; this.last = what; this.faults.push({ engine: p.engine, seat: p.name, round: this.round, what }); console.log(`  FAULT  ${p.engine} round ${this.round} ${p.name}: ${what}`); return this.faults.length; }
  feel(p, what, ms) { const k = `${p.engine} | ${what}`; if (!this.feels.has(k)) this.feels.set(k, []); this.feels.get(k).push(ms); }
  note(key, text) { this.notes.set(key, text); }
  did(what) { this.tried.set(what, (this.tried.get(what) || 0) + 1); }
}

// ---- what a person knows about this game: the dial is the big coloured fan, and its flat edge is at the bottom ----
async function dialOf(p) {
  const img = await p.still() || await p.sees();
  const b = biggestColouredShape(img);
  if (!b) return null;
  const cx = b.x + b.w / 2, base = b.y + b.h, r = Math.min(b.w / 2, b.h);
  return { clip: grow({ x: b.x, y: b.y, width: b.w, height: b.h }, 10, p.viewport()), at: (v, far) => ({ x: cx - Math.cos(Math.PI * v) * r * far, y: base - Math.sin(Math.PI * v) * r * far }) };
}

// Put a finger on the dial and slide it, the way a guesser does. Every touch must show a marker; the marker must follow.
async function dragsDial(p, report, style) {
  const dial = await dialOf(p);
  if (!dial) return p.fault('looked for the dial and could not see it');
  const r = p.rand, from = dial.at(0.08 + r() * 0.84, 0.45 + r() * 0.5), to = dial.at(0.08 + r() * 0.84, 0.45 + r() * 0.5);
  if (p.engine === 'ios') { report.did('iPhone: ' + style); return p.dragsDial(dial, from, to, style); }
  if (style === 'palm on the edge') { const e = dial.at(0.02, 0.98); await p.rests(e.x, e.y); await sleep(400); }
  const before = await p.still(dial.clip) || await p.sees(dial.clip);
  report.did(style);
  const t0 = performance.now();
  await p.down(from.x, from.y);
  const ms = await p.responds(before, dial.clip, t0);
  if (ms === null) await p.fault(style === 'palm on the edge' ? 'with the holding hand resting on the edge of the dial, touched the dial with a finger and no marker came to it' : 'touched the dial and no marker appeared');
  else report.feel(p, 'touch dial, marker shows', ms);
  if (style === 'rest') await sleep(900);              // a thumb resting before it moves: long-press territory
  const atDown = await p.sees(dial.clip);
  if (style === 'overshoot') { const past = dial.at(r(), 0.9); await p.slide(past.x, past.y); await sleep(150); }
  if (style === 'off the edge') { await p.slide(p.viewport().width - 1, to.y); await sleep(100); }
  await p.slide(to.x, to.y);
  await sleep(120);
  const moved = changed(atDown, await p.sees(dial.clip));
  if (ms !== null && moved < 12) await p.fault('slid a finger on the dial and the marker did not follow');
  if (style === 'finger stays down') return true;     // lifted later, after someone else has locked the guess
  await p.up();
  if (p.palm) await p.unrests();
  await p.accidents(`sliding on the dial (${style})`);
  return ms !== null;
}

// A thumb that starts on the words under the dial and wanders up over it. Nothing should be selected, scrolled or zoomed.
async function wanders(p) {
  const dial = await dialOf(p);
  if (!dial) return;
  if (p.engine === 'ios') { p.report.did('iPhone: thumb pressed on the words, then wandering'); return p.wanders(dial); }
  const vp = p.viewport(), start = { x: vp.width * (0.15 + p.rand() * 0.2), y: Math.min(vp.height - 20, dial.clip.y + dial.clip.height + 60 + p.rand() * 40) };
  p.report.did('thumb wandering over the words');
  await p.down(start.x, start.y);
  await sleep(600 + p.rand() * 300);
  await p.slide(vp.width - start.x, start.y + 10);  // sweeps across the words first
  const mid = dial.at(0.3, 0.6), end = dial.at(0.8, 0.7);
  await p.slide(mid.x, mid.y); await p.slide(end.x, end.y);
  await p.up();
  await p.accidents('a finger wandering from the words onto the dial');
}

async function play(engine, report) {
  const server = new Server(+arg('port', 4710) + ENGINES.indexOf(engine));
  await server.start({ fresh: true });
  const browser = engine === 'chrome' ? await chromium.launch({ channel: 'chrome' }) : await webkit.launch();
  const rand = rng(SEED), people = [];
  let phone = null, turn = 0, looks = 0;
  try {
    if (engine === 'ios') phone = await startIPhone(ROOT, arg('device', 'iPhone 17e'));
    for (const [i, name] of NAMES.slice(0, SEATS).entries()) {
      if (phone && i === 1) { const p = new IPhone({ name, rand, report, outDir: OUT }); await p.opens(server.url); people.push(p); continue; }
      const context = await browser.newContext({ ...(PHONE[engine] || PHONE.webkit) });
      const page = await context.newPage();
      const p = new Person({ name, engine: engine === 'chrome' ? 'chrome' : 'webkit', context, page, rand, report, outDir: OUT });
      if (engine === 'chrome') p.cdp = await context.newCDPSession(page);
      page.on('pageerror', (e) => report.fault(p, `the page broke: ${e.message}`));
      await page.goto(server.url);
      people.push(p);
    }
    const styles = arg('style') ? [arg('style')] : ['plain', 'overshoot', 'rest', 'off the edge', 'palm on the edge'];
    const did = new Map(); // seat -> what it has done this round
    let rounds = 0, idle = 0, impatient = true;
    report.round = 1;
    while (rounds < ROUNDS) {
      let acted = false;
      for (const p of people) {
        const t = await p.reads(), mine = did.get(p) || {};
        if (p.finger && !/Drag|Keep holding|locking the guess/.test(t)) { await sleep(300); await p.up(); await p.accidents('keeping a finger on the dial through the lock'); }
        if (SAY) console.log(`    ${p.name} reads: ${t.slice(0, 230)}`);
        if (SAY && p.engine === 'ios') await p.keeps(`ios-${++looks}`);
        const think = () => sleep(450 + rand() * 500); // nobody taps the instant a screen appears
        if (/Type your name/.test(t)) { await p.types(/name/i, p.name); await p.taps('Join'); acted = true; }
        else if (/Tap Start/.test(t)) { if (people.every((q) => t.includes(q.name))) { await think(); await p.taps('Start'); acted = true; } }
        else if (/Say one clue out loud/.test(t)) { did.clear(); await think(); await p.taps("said my clue"); acted = true; }
        else if (/Drag on the dial|Drag your marker/.test(t)) {
          if (!mine.drags) {
            const ios = p.engine === 'ios';
            if (ios) { // the things only a real phone does, once each, on the turn before the drag they must not break
              const dial = await dialOf(p);
              if (dial && report.round >= 3 && !p.done.has('home')) { p.done.add('home'); report.did('iPhone: home screen and back with a finger on the dial'); await p.leavesAndReturns(dial); }
              else if (report.round >= 4 && !p.done.has('tab')) { p.done.add('tab'); report.did('iPhone: Safari throws the tab away'); await p.losesTab(); }
              else if (!p.done.has('press')) { p.done.add('press'); report.did('iPhone: thumb pressed on a word'); await p.pressesWords(/Drag on the dial|Drag your marker/); }
            }
            if (ios ? turn === 0 : rand() < 0.5) await wanders(p);
            const guessers = people.filter((q) => /Drag on the dial|Drag your marker/.test(q.lastRead || '')).length;
            const can = p.engine === 'chrome' ? styles : styles.filter((s) => s !== 'palm on the edge'); // WebKit here has one pointer only
            const style = ios ? IOS_STYLES[turn++ % IOS_STYLES.length]
              : guessers >= 2 && !people.some((q) => q.finger) && rand() < 0.3 ? 'finger stays down' : (can[Math.floor(rand() * can.length)] || 'plain');
            await dragsDial(p, report, style);
            if (ios) { await sleep(300); await dragsDial(p, report, IOS_STYLES[turn++ % IOS_STYLES.length]); }
            else if (!p.finger && rand() < 0.5) { await sleep(300); await dragsDial(p, report, 'second thoughts'); }
            did.set(p, { drags: 1 }); acted = true;
          } else if (!p.finger && people.every((q) => q === p || !/Drag on the dial/.test(q.lastRead || ''))) {
            await think();
            if (impatient) { // lets go early once, as people do, then holds properly
              impatient = false; report.did('letting go of the lock early');
              const e = await p.holds(LOCK, { letGoAt: 500 });
              if (e && e.early) { await sleep(400); const after = await p.reads(); if (!/Drag your marker|Drag on the dial/.test(after)) await p.fault(`let go of the lock after half a second and the screen now says: ${after.slice(0, 80)}`); }
            }
            const h = await p.holds(LOCK);
            if (h && h.ms) report.feel(p, 'hold to lock the guess', h.ms);
            acted = true;
          }
        }
        else if (/Pick a side/.test(t)) { await think(); await p.taps(rand() < 0.5 ? /left/i : /right/i); acted = true; }
        else if (/hold the button to lock it/.test(t) && !mine.bet) {
          await think(); const h = await p.holds(LOCK);
          if (h && h.ms) report.feel(p, 'hold to lock the bet', h.ms);
          did.set(p, { bet: 1 }); acted = true;
        }
        else if (/Tap Next|Tap to see how/.test(t)) { await think(); if (await p.taps(/^Next|^See/)) { rounds++; report.round = rounds + 1; did.clear(); } acted = true; }
        else if (/Play again/.test(t)) { rounds = ROUNDS; break; }
        else if (!p.finger && /Waiting|Poker face|is guessing/.test(t) && t !== p.lastRead && rand() < 0.5) { // bored: fiddles with the dial while waiting
          const dial = await dialOf(p);
          if (dial) { report.did('fiddling with the dial while waiting'); await p.swipes(dial.at(rand(), 0.7), dial.at(rand(), 0.7)); await p.accidents('fiddling with the dial while waiting'); }
        }
        p.lastRead = await p.reads();
        if (acted) await sizes(p, report);
      }
      if (report.same >= 3) { console.log('  The same fault three times running: this game cannot go on, so this lane stops here.'); report.same = 0; break; }
      idle = acted ? 0 : idle + 1;
      if (idle > 40) { await people[0].fault(`nobody has anything to do. ${people.map((q) => `${q.name} reads: "${(q.lastRead || '').slice(0, 120)}"`).join(' | ')}`); break; }
      if (!acted) await sleep(250);
    }
  } finally {
    if (phone) await phone.stop();
    await browser.close(); await server.stop(); server.cleanup();
  }
}

// Room for a thumb: Apple and Google both ask for controls about 44 to 48 px across, with a gap between neighbours.
async function sizes(p, report) {
  if (!p.page) return; // on the iPhone the person judges room by eye; the other lanes measure it
  const seen = [];
  for (const el of await p.page.getByRole('button').all()) {
    if (!(await el.isVisible())) continue;
    const b = await el.boundingBox(), name = (await el.innerText()).trim();
    if (!b) continue;
    if (b.height < 44 || b.width < 44) report.note(`${p.engine} ${name}`, `${p.engine}: "${name}" is ${Math.round(b.width)} by ${Math.round(b.height)} px to touch (44 is the usual minimum)`);
    for (const o of seen) {
      const gap = Math.max(o.b.x - (b.x + b.width), b.x - (o.b.x + o.b.width), o.b.y - (b.y + b.height), b.y - (o.b.y + o.b.height));
      if (gap < 8) report.note(`${p.engine} ${name} ${o.name}`, `${p.engine}: "${name}" and "${o.name}" are ${Math.max(0, Math.round(gap))} px apart (a thumb needs about 8)`);
    }
    seen.push({ b, name });
  }
}

rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const report = new Report();
const t0 = Date.now();
for (const engine of ENGINES) { console.log(`\n${engine}: ${SEATS} seats, ${ROUNDS} rounds, seed ${SEED}`); await play(engine, report); }

console.log('\nWhat it felt like (time from touch until the screen was seen to change, in ms: median, worst)');
for (const [k, v] of report.feels) { v.sort((a, b) => a - b); console.log(`  ${k.padEnd(46)} ${String(v[v.length >> 1]).padStart(5)} ${String(v[v.length - 1]).padStart(6)}   (${v.length} times)`); }
for (const [k, v] of report.feels) if (/hold to lock/.test(k) && v[v.length >> 1] > 1000) report.note(k, `${k}: ${v[v.length >> 1]} ms from pressing until the screen moved on. A phone's own long press is about 500 ms.`);
if (report.notes.size) { console.log('\nFor a person to judge'); for (const n of report.notes.values()) console.log('  ' + n); }
console.log('\nWhat the person tried: ' + [...report.tried].map(([k, n]) => `${k} x${n}`).join(', '));
if (report.faults.length) {
  console.log('\nFaults (each was a first try; nothing was retried quietly)');
  const groups = new Map();
  for (const f of report.faults) { const k = `${f.engine}: ${f.what}`; groups.set(k, [...(groups.get(k) || []), f.round]); }
  for (const [k, rounds] of groups) console.log(`  ${k}  [${rounds.length} times, first in round ${rounds[0]}]`);
}
console.log(`\n${report.faults.length ? report.faults.length + ' FAULTS' : 'No faults'} in ${Math.round((Date.now() - t0) / 1000)} s.${report.faults.length ? ' Pictures: checks/out/person/' : ''}`);
process.exit(report.faults.length ? 1 : 0);
