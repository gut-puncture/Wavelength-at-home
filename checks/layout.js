// The layout check: one staged game of 12 with long names and the longest cards in the decks,
// stopped at every main screen. At each stop every kind of phone is set to each phone size and
// the big screen to each television size, and the page is searched for anything off the screen,
// cut short, or drawn over something else (layoutFaults in lib.js). Then a game of 3.
// Part of `npm run play`. Alone: node checks/layout.js [--look <folder>] [--shots <folder>]
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, Server, Phone, launch, sleep, until, layoutFaults } from './lib.js';

export const PHONE_SIZES = [[320, 568], [360, 800], [390, 844], [430, 932]];
export const SCREEN_SIZES = [[1366, 768], [1920, 1080]];
const NAMES = ['Chandrashekhar', 'Priya', 'Lakshminarayan', 'Dev', 'Venkatanarayan', 'Zoya', 'Ishita', 'Kabir', 'Meenakshi', 'Arjun', 'Tanvi', 'Rohan'];
const TEAMS = ['Overthinkers United!', 'Five More Minutes Ok']; // 20 characters each, the most a team name may have

// The longest cards the real decks hold, plus one made of the longest left end and the longest right end.
function longestCards() {
  const cards = [];
  for (const f of ['party.txt', 'after-hours.txt']) for (const line of readFileSync(path.join(ROOT, 'cards', f), 'utf8').split('\n')) {
    const parts = line.trim().split('|').map((x) => x.trim());
    if (!line.trim().startsWith('#') && parts.length === 2 && parts[0] && parts[1]) cards.push(parts);
  }
  const by = (fn) => cards.slice().sort((a, b) => fn(b) - fn(a));
  const left = by((c) => c[0].length)[0][0], right = by((c) => c[1].length)[0][1];
  const pick = [[left, right], ...by((c) => Math.max(c[0].length, c[1].length)).slice(0, 6), by((c) => -c[0].length - c[1].length)[0]];
  const dir = mkdtempSync(path.join(tmpdir(), 'tz-cards-'));
  const text = [...new Map(pick.map((c) => [c.join('|').toLowerCase(), c.join(' | ')])).values()].join('\n') + '\n';
  writeFileSync(path.join(dir, 'party.txt'), text);
  writeFileSync(path.join(dir, 'after-hours.txt'), 'A | B\n');
  return dir;
}

export async function layoutCheck(browser, port, { look = null, shots = null, allSizes = false, log = () => {} } = {}) {
  const cardsDir = longestCards();
  const faults = [];
  let stops = 0, looks = 0;
  const state = (p) => p.state();
  const at = async (stop, who, sizes) => { // set each of these pages to each size and search it
    stops += 1;
    for (const [label, p] of who) {
      const was = p.page.viewportSize();
      for (const size of sizes(p)) {
        await p.page.setViewportSize({ width: size[0], height: size[1] });
        await p.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        await p.page.evaluate(() => document.getAnimations().forEach((a) => a.finish())).catch(() => {});
        const found = await p.page.evaluate(layoutFaults);
        looks += 1;
        for (const f of found) faults.push(`${stop}, ${label}, ${size[0]}x${size[1]}: ${f}`);
        if (shots && (allSizes || (size[0] === 390 && !p.screen) || (size[0] === 1920 && p.screen))) {
          mkdirSync(shots, { recursive: true });
          await p.page.screenshot({ path: path.join(shots, `${stop.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${label.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}${allSizes ? '-' + size[0] : ''}.png`) });
        }
      }
      await p.page.setViewportSize(was);
    }
  };
  const phoneSizes = () => PHONE_SIZES, screenSizes = () => SCREEN_SIZES;
  const all = (p) => (p.screen ? SCREEN_SIZES : PHONE_SIZES);

  async function game(n, tag) {
    const server = new Server(port++, null, ['--cards', cardsDir]);
    await server.start({ fresh: true });
    const screen = new Phone(browser, server, { screen: true, size: [1920, 1080], look });
    const phones = NAMES.slice(0, n).map((name) => new Phone(browser, server, { name, look }));
    try {
      await screen.open();
      for (const p of phones) await p.open();
      await at(`${tag} join, nobody in`, [['new phone', phones[0]], ['big screen', screen]], all);
      await phones[0].page.fill('[data-join-name]', '');
      await phones[0].tap('[data-join-go]');
      await until(async () => (await state(phones[0])).joinError, { what: 'the empty-name message' });
      await at(`${tag} join, name missing`, [['new phone', phones[0]]], phoneSizes);
      for (const p of phones.slice(0, -1)) await p.join();
      await until(async () => (await state(screen)).view.players.length === n - 1, { what: 'players' });
      await at(`${tag} join, others in`, [['new phone', phones[n - 1]]], phoneSizes);
      await phones[n - 1].join();
      await until(async () => (await state(screen)).view.players.length === n, { what: 'players' });
      if (n >= 4) for (const [i, t] of ['A', 'B'].entries()) {
        await phones[0].page.fill(`[data-team-input="${t}"]`, TEAMS[i]);
        await phones[0].page.locator(`[data-team-input="${t}"]`).blur();
      }
      await sleep(250);
      await at(`${tag} lobby`, [['player', phones[0]], ['big screen', screen]], all);
      if (n >= 4) { // someone's phone drops out: their row gains "away" and a Remove button
        await phones[2].leave();
        await until(async () => (await state(screen)).view.players.some((q) => !q.online), { what: 'a player away' });
        await at(`${tag} lobby, one away`, [['player', phones[0]], ['big screen', screen]], all);
        await phones[2].comeBack();
        await until(async () => (await state(screen)).view.players.every((q) => q.online), { what: 'the player back' });
      }
      await phones[0].tap('[data-do="start"]');
      await until(async () => (await state(phones[0])).phase === 'clue', { what: 'clue' });
      const roles = async () => { const r = await Promise.all(phones.map(async (p) => (await state(p)).role)); return { giver: phones[r.indexOf('giver')], guessers: phones.filter((_, i) => r[i] === 'guesser'), bettors: phones.filter((_, i) => r[i] === 'bettor') }; };
      let { giver, guessers, bettors } = await roles();
      const cast = () => [['clue giver', giver], ['guesser', guessers[0]], ...(bettors.length ? [['other team', bettors[0]]] : []), ['big screen', screen]];
      await at(`${tag} clue`, cast(), all);
      const target = (await state(giver)).view.round.target;
      await giver.tap('[data-do="clue_given"]');
      await until(async () => (await state(guessers[0])).phase === 'guess', { what: 'guess' });
      await at(`${tag} guess, no markers`, cast(), all);
      const spread = async (values, stop) => {
        for (let i = 0; i < guessers.length; i++) await guessers[i].dragMarker(values[i % values.length], { steps: 4 });
        await sleep(250);
        await at(`${tag} guess, ${stop}`, cast(), all);
      };
      await spread([500, 504, 497, 508, 493, 511], 'everyone agrees');
      await spread([0, 1000, 480, 520, 30, 970], 'both ends and the middle');
      await spread([960, 985, 1000, 940, 990, 975], 'all at the right end');
      await spread([40, 15, 0, 60, 10, 25], 'all at the left end');
      const near = target > 500 ? -1 : 1, c = (v) => Math.max(0, Math.min(1000, Math.round(v)));
      await spread([target + near * 20, target + near * 95, target + near * 120, target + near * 300, target - near * 50, target].map(c), 'around the answer');
      await guessers[0].pressDown('[data-hold]');
      await until(async () => (await state(screen)).view.hold, { what: 'the hold' });
      await at(`${tag} locking`, [['guesser', guessers[1] || guessers[0]]], () => [[390, 844]]);
      if (bettors.length) {
        await until(async () => (await state(screen)).phase === 'bet', { what: 'bet' });
        await guessers[0].liftUp();
        await at(`${tag} bet, nothing picked`, cast(), all);
        await bettors[0].tap('[data-do="pick"][data-side="left"]');
        await until(async () => (await state(screen)).view.round.bet, { what: 'the bet' });
        await at(`${tag} bet, side picked`, cast(), all);
        await bettors[0].pressDown('[data-hold]');
      }
      await until(async () => (await state(screen)).phase === 'reveal', { what: 'reveal' });
      await (bettors.length ? bettors[0] : guessers[0]).liftUp();
      const next = await until(async () => phones[(await Promise.all(phones.map(async (p) => (await state(p)).buttons.includes('next')))).indexOf(true)], { ms: 16000, what: 'a Next button after the reveal' });
      await at(`${tag} reveal`, [...cast(), ['next clue giver', next]], all);
      // a second round, so a score is on the board, then the end of the game
      await next.tap('[data-do="next"]');
      ({ giver, guessers, bettors } = await until(async () => { const r = await roles(); return r.giver && r.guessers.length && (await state(r.giver)).phase === 'clue' && r; }, { what: 'the next round' }));
      await at(`${tag} clue, second round`, cast(), all);
      await phones[1].pressDown('[data-end]');
      await until(async () => (await state(screen)).view.endHold, { what: 'the end-game notice' });
      await at(`${tag} ending notice`, [['the one ending', phones[1]], ['someone else', phones[0]], ['big screen', screen]], all);
      await until(async () => (await state(screen)).phase === 'over', { ms: 6000, what: 'over' });
      await phones[1].liftUp();
      await at(`${tag} game over`, [['player', phones[0]], ['big screen', screen]], all);
      const errors = [...screen.errors, ...phones.flatMap((p) => p.errors), ...server.errors];
      for (const e of errors) faults.push(`${tag}: ${e}`);
    } finally {
      for (const p of [screen, ...phones]) await p.close();
      await server.stop(); server.cleanup();
    }
  }
  try {
    await game(12, 'twelve:');
    log('twelve done');
    await game(3, 'three:');
  } finally { rmSync(cardsDir, { recursive: true, force: true }); }
  return { faults, stops, looks };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (n) => { const i = process.argv.indexOf('--' + n); return i >= 0 ? process.argv[i + 1] : null; };
  const browser = await launch();
  try {
    const r = await layoutCheck(browser, 4700 + (process.pid % 200), { look: arg('look'), shots: arg('shots'), allSizes: process.argv.includes('--all-sizes') });
    console.log(r.faults.length ? r.faults.join('\n') : 'no faults');
    console.log(`\nlayout check: ${r.faults.length} faults, ${r.stops} screens, ${r.looks} looks at ${PHONE_SIZES.length} phone and ${SCREEN_SIZES.length} television sizes`);
    process.exitCode = r.faults.length ? 1 : 0;
  } finally { await browser.close(); }
}
