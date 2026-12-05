// Stages the dial screen in the real game and photographs it, once per look.
// node checks/shots.js bloom canopy leaf      -> .work/shots/directions/<look>-*.png
// One game of ten: four guessers' markers, the needle, the lock half filled, then the reveal.
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { ROOT, Server, Phone, launch, sleep, until } from './lib.js';

const looks = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const OUT = path.join(ROOT, '.work', 'shots', 'directions');
mkdirSync(OUT, { recursive: true });
const NAMES = ['Rohan', 'Priya', 'Aditi', 'Kabir', 'Meenakshi', 'Zoya', 'Dev', 'Ishaan', 'Tanvi', 'Arjun'];
const browser = await launch();
let port = 4610;
for (const look of looks) {
  const server = new Server(port++);
  await server.start({ fresh: true });
  const shot = (p, name) => p.page.screenshot({ path: path.join(OUT, `${look}-${name}.png`) });
  const screen = new Phone(browser, server, { screen: true, size: [1920, 1080], look });
  await screen.open();
  const phones = NAMES.map((name) => new Phone(browser, server, { name, look }));
  for (const p of phones) { await p.open(); await p.join(); }
  await until(async () => (await phones[0].state()).buttons.includes('start'), { what: 'start' });
  await phones[0].tap('[data-do="start"]');
  await until(async () => (await phones[0].state()).phase === 'clue', { what: 'clue' });
  const roles = await Promise.all(phones.map(async (p) => (await p.state()).role));
  const giver = phones[roles.indexOf('giver')];
  const guessers = phones.filter((_, i) => roles[i] === 'guesser'), bettors = phones.filter((_, i) => roles[i] === 'bettor');
  let target = (await giver.state()).view.round.target;
  if (target < 300 || target > 700) { // a target near the middle shows the whole flower; one swap is allowed
    await giver.tap('[data-do="swap_card"]');
    await until(async () => (await giver.state()).view.round.swapped, { what: 'swap' });
    target = (await giver.state()).view.round.target;
  }
  await giver.tap('[data-do="clue_given"]');
  await until(async () => (await guessers[0].state()).phase === 'guess', { what: 'guess' });
  await guessers[1].page.setViewportSize({ width: 360, height: 800 });
  await sleep(200);
  await shot(guessers[0], 'phone-empty');
  // four opinions: one nearly right, two near each other on the wrong side, one far out
  const clamp = (v) => Math.max(30, Math.min(970, Math.round(v)));
  const away = target > 500 ? -1 : 1;
  const spots = [target + away * 25, target + away * 108, target + away * 132, target + away * 400, target - away * 60].map(clamp);
  for (let i = 0; i < guessers.length; i++) await guessers[i].dragMarker(spots[i % spots.length], { steps: 8 });
  await sleep(400);
  await shot(guessers[0], 'phone');
  await shot(guessers[1], 'phone-360');
  await shot(giver, 'phone-giver');
  await shot(screen, 'big');
  await guessers[2].pressDown('[data-hold]');
  await sleep(850);
  await Promise.all([shot(guessers[0], 'phone-lock'), shot(screen, 'big-lock')]);
  await until(async () => (await bettors[0].state()).phase === 'bet', { what: 'bet' });
  await guessers[2].liftUp();
  await bettors[0].tap(`[data-do="pick"][data-side="${away > 0 ? 'left' : 'right'}"]`);
  await sleep(300);
  await shot(bettors[0], 'phone-bet');
  await bettors[0].pressDown('[data-hold]');
  await until(async () => (await screen.state()).phase === 'reveal', { what: 'reveal' });
  await bettors[0].liftUp();
  await sleep(180);
  await shot(screen, 'big-reveal-opening');
  await sleep(1500);
  await shot(guessers[0], 'phone-reveal');
  await shot(guessers[1], 'phone-360-reveal');
  await shot(screen, 'big-reveal');
  const errors = [...screen.errors, ...phones.flatMap((p) => p.errors), ...server.errors];
  const bad = (await Promise.all([screen, ...phones].map(async (p) => { const s = await p.state(); return s.overflow || s.clipped.length ? `${p.label}: overflow ${s.overflow}, clipped ${s.clipped}` : null; }))).filter(Boolean);
  console.log(look, 'target', target, 'errors', errors.length ? errors : 'none', 'layout', bad.length ? bad : 'ok');
  for (const p of [screen, ...phones]) await p.close();
  await server.stop(); server.cleanup();
}
await browser.close();
