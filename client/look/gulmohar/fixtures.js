// Made-up moments of a game, for the specimen page (/specimen). Each is a view exactly as the laptop would send it.
import { needle } from '/shared/rules.js';

const NAMES = ['Rohan', 'Priya', 'Aditi', 'Kabir', 'Chandrashekhar', 'Zoya', 'Dev', 'Ishaan', 'Tanvi', 'Arjun', 'Meenakshi', 'Sana'];
const people = (n, away = []) => NAMES.slice(0, n).map((name, i) => ({ id: 'p' + (i + 1), name, team: i % 2 ? 'B' : 'A', seat: i + 1, online: !away.includes(i + 1), gone: away.includes(i + 1) }));
const CARD = { left: 'Snack', right: 'Full meal' }, LONG = { left: 'One person doing yoga alone in park', right: 'Full thali with starters, mains and sweets and drinks' };

function base(n, phase, extra = {}) {
  const players = extra.players || people(n);
  return {
    t: 'view', rev: 1, now: Date.now(), you: null, phase, mode: phase === 'lobby' ? null : n >= 4 ? 'teams' : 'together',
    players, teams: { A: { name: 'Chai Gang', score: 4 }, B: { name: 'Coffee Gang', score: 6 } }, total: 9, cardsPlayed: 3, afterHours: false,
    full: players.length >= 12, round: null, hold: null, endHold: null, over: null, can: {}, startBlock: null, ...extra,
  };
}
const me = (v, id, role) => { const p = v.players.find((q) => q.id === id); v.you = { id, name: p.name, team: p.team, role }; return v; };
// A round with team A guessing, p1 giving the clue; markers: { id: value }
function round(n, phase, markers, extra = {}) {
  const v = base(n, phase);
  v.round = { seq: 3, n: 3, team: 'A', giver: 'p1', card: CARD, swapped: false, markers, guess: null, bet: null, betAt: null, ...extra };
  if (phase !== 'clue' && phase !== 'guess' && v.round.guess === null) v.round.guess = needle(Object.values(markers));
  return v;
}
const reveal = (n, markers, target, pts, extra = {}) => {
  const v = round(n, 'reveal', markers, { target, revealAt: 0, nextUp: 'p2', ...extra });
  const ids = Object.keys(markers); let closest = ids[0];
  for (const id of ids) if (Math.abs(markers[id] - target) < Math.abs(markers[closest] - target)) closest = id;
  v.round.result = { points: pts, betWon: !!(v.round.bet && ((v.round.bet.side === 'left') === (target < v.round.guess))), closest, final: !!extra.final };
  return v;
};
const hold = (kind, by) => { const t = Date.now(); return { kind, by, startAt: t - 800, endAt: t + 700 }; };
const FAR4 = { p3: 180, p5: 420, p7: 505, p9: 820 }, CLOSE4 = { p3: 600, p5: 612, p7: 588, p9: 630 };
const FAR6 = { p3: 60, p5: 240, p7: 430, p9: 560, p11: 760, p13: 950 }, CLOSE6 = { p3: 500, p5: 504, p7: 497, p9: 508, p11: 493, p13: 511 };
const six = () => { const v = base(12, 'guess', { players: people(12).concat([{ id: 'p13', name: 'Lakshminarayan', team: 'A', seat: 13, online: true, gone: false }]) }); return v; };
const withSix = (v, markers) => { const s = six(); v.players = s.players; v.round.markers = markers; return v; };

const F = {
  // joining and the lobby
  'join': () => ({ view: base(3, 'lobby') }),
  'join-error': () => ({ view: base(3, 'lobby'), after: (root) => { root.querySelector('[data-join-name]').value = 'Rohan'; root.querySelector('[data-join-error]').textContent = 'Someone here already has that name. Add a letter?'; } }),
  'join-midgame': () => ({ view: round(6, 'guess', FAR4) }),
  'lobby-alone': () => ({ view: me(base(1, 'lobby', { startBlock: 'need_players' }), 'p1') }),
  'lobby-three': () => ({ view: me(base(3, 'lobby', { can: { start: true } }), 'p1') }),
  'lobby-twelve': () => ({ view: me(base(12, 'lobby', { can: { start: true, shuffle: true, move_player: true } }), 'p3') }),
  'lobby-away': () => ({ view: me(base(7, 'lobby', { players: people(7, [4]), can: { start: true, shuffle: true, remove: true } }), 'p3') }),
  'lobby-blocked': () => { const v = me(base(4, 'lobby', { startBlock: 'team_small_B', can: { shuffle: true } }), 'p1'); v.players[1].team = 'A'; v.players[2].team = 'A'; return { view: v }; },
  'screen-lobby-empty': () => ({ role: 'screen', view: base(0, 'lobby') }),
  'screen-lobby-three': () => ({ role: 'screen', view: base(3, 'lobby') }),
  'screen-lobby-twelve': () => ({ role: 'screen', view: base(12, 'lobby') }),
  // the clue
  'clue-giver': () => { const v = me(round(8, 'clue', {}, { target: 640 }), 'p1', 'giver'); v.can = { clue_given: true, swap_card: true, skip_me: true, end_hold: true }; return { view: v }; },
  'clue-giver-long-card': () => { const v = me(round(8, 'clue', {}, { target: 120, card: LONG, swapped: true }), 'p1', 'giver'); v.can = { clue_given: true, skip_me: true, end_hold: true }; return { view: v }; },
  'clue-guesser': () => { const v = me(round(8, 'clue', {}), 'p3', 'guesser'); v.can = { end_hold: true }; return { view: v }; },
  'clue-pass': () => { const v = me(round(8, 'clue', {}), 'p3', 'guesser'); v.players[0].online = false; v.players[0].gone = true; v.can = { pass: true, end_hold: true }; return { view: v }; },
  'screen-clue': () => ({ role: 'screen', view: round(8, 'clue', {}) }),
  // the guess
  'guess-empty': () => { const v = me(round(8, 'guess', {}), 'p3', 'guesser'); v.can = { marker: true, end_hold: true }; return { view: v }; },
  'guess-1': () => { const v = me(round(8, 'guess', { p3: 610 }), 'p3', 'guesser'); v.can = { marker: true, hold: true, end_hold: true }; return { view: v }; },
  'guess-4-far': () => { const v = me(round(10, 'guess', FAR4), 'p5', 'guesser'); v.can = { marker: true, hold: true, end_hold: true }; return { view: v }; },
  'guess-4-close': () => { const v = me(round(10, 'guess', CLOSE4), 'p5', 'guesser'); v.can = { marker: true, hold: true, end_hold: true }; return { view: v }; },
  'guess-6-far': () => { const v = me(withSix(round(12, 'guess', {}), FAR6), 'p5', 'guesser'); v.can = { marker: true, hold: true, end_hold: true }; return { view: v }; },
  'guess-6-close': () => { const v = me(withSix(round(12, 'guess', {}), CLOSE6), 'p5', 'guesser'); v.can = { marker: true, hold: true, end_hold: true }; return { view: v }; },
  'guess-6-left-end': () => { const v = me(withSix(round(12, 'guess', {}), { p3: 40, p5: 15, p7: 0, p9: 60, p11: 10, p13: 25 }), 'p5', 'guesser'); v.can = { marker: true, hold: true, end_hold: true }; return { view: v }; },
  'guess-long-card': () => { const v = me(round(10, 'guess', FAR4, { card: LONG }), 'p5', 'guesser'); v.can = { marker: true, hold: true, end_hold: true }; return { view: v }; },
  'guess-giver': () => { const v = me(round(10, 'guess', FAR4, { target: 640 }), 'p1', 'giver'); v.can = { end_hold: true }; return { view: v }; },
  'guess-bettor': () => { const v = me(round(10, 'guess', FAR4), 'p2', 'bettor'); v.can = { end_hold: true }; return { view: v }; },
  'guess-together': () => { const v = me(round(3, 'guess', { p2: 300, p3: 520 }), 'p2', 'guesser'); v.can = { marker: true, hold: true, end_hold: true }; return { view: v }; },
  'locking': () => { const v = me(round(10, 'guess', CLOSE4), 'p5', 'guesser'); v.hold = hold('guess', ['p5']); v.can = { marker: true, hold: true, end_hold: true }; return { view: v, frozen: true }; },
  'locking-other': () => { const v = me(round(10, 'guess', FAR4), 'p5', 'guesser'); v.hold = hold('guess', ['p3']); v.can = { marker: true, hold: true, end_hold: true }; return { view: v, frozen: true }; },
  'screen-guess-4': () => ({ role: 'screen', view: round(10, 'guess', FAR4) }),
  'screen-guess-6-far': () => ({ role: 'screen', view: withSix(round(12, 'guess', {}), FAR6) }),
  'screen-guess-6-close': () => ({ role: 'screen', view: withSix(round(12, 'guess', {}), CLOSE6) }),
  'screen-locking': () => { const v = round(10, 'guess', CLOSE4); v.hold = hold('guess', ['p5']); return { role: 'screen', view: v, frozen: true }; },
  // the bet
  'bet-empty': () => { const v = me(round(10, 'bet', FAR4), 'p2', 'bettor'); v.can = { pick: true, end_hold: true }; return { view: v }; },
  'bet-picked': () => { const v = me(round(10, 'bet', FAR4, { bet: { side: 'right' } }), 'p2', 'bettor'); v.can = { pick: true, hold: true, end_hold: true }; return { view: v }; },
  'bet-locking': () => { const v = me(round(10, 'bet', FAR4, { bet: { side: 'right' } }), 'p2', 'bettor'); v.hold = hold('bet', ['p2']); v.can = { pick: true, hold: true, end_hold: true }; return { view: v, frozen: true }; },
  'bet-guesser': () => { const v = me(round(10, 'bet', FAR4), 'p5', 'guesser'); v.can = { end_hold: true }; return { view: v }; },
  'bet-reveal-now': () => { const v = me(round(10, 'bet', FAR4), 'p5', 'guesser'); v.can = { reveal_now: true, end_hold: true }; return { view: v }; },
  'screen-bet': () => ({ role: 'screen', view: round(10, 'bet', FAR4, { bet: { side: 'right' } }) }),
  // the reveal
  'reveal-3': () => { const v = me(reveal(10, { p3: 180, p5: 420, p7: 545, p9: 820 }, 560, 3, { bet: { side: 'right' } }), 'p5', 'guesser'); v.can = { end_hold: true }; v.teams.A.score = 7; v.teams.B.score = 7; return { view: v }; },
  'reveal-4-you': () => { const v = me(reveal(10, { p3: 380, p5: 422, p7: 445, p9: 520 }, 430, 4, { bet: { side: 'left' } }), 'p5', 'guesser'); v.can = { end_hold: true }; return { view: v }; },
  'reveal-miss': () => { const v = me(reveal(10, FAR4, 150, 0, { bet: { side: 'left' } }), 'p5', 'guesser'); v.can = { end_hold: true }; return { view: v }; },
  'reveal-next': () => { const v = me(reveal(10, { p3: 180, p5: 420, p7: 545, p9: 820 }, 560, 3, { bet: { side: 'left' } }), 'p2', 'bettor'); v.can = { next: true, end_hold: true }; return { view: v }; },
  'reveal-together': () => { const v = me(reveal(3, { p2: 300, p3: 520 }, 380, 2), 'p2', 'guesser'); v.can = { next: true, end_hold: true }; return { view: v }; },
  'reveal-final': () => { const v = me(reveal(10, { p3: 180, p5: 420, p7: 545, p9: 820 }, 520, 4, { bet: { side: 'left' }, final: true }), 'p2', 'bettor'); v.can = { next: true, end_hold: true }; return { view: v }; },
  'screen-reveal': () => { const v = reveal(10, { p3: 180, p5: 420, p7: 545, p9: 820 }, 560, 3, { bet: { side: 'right' } }); v.teams.A.score = 7; v.teams.B.score = 7; return { role: 'screen', view: v }; },
  'screen-reveal-miss': () => ({ role: 'screen', view: reveal(10, FAR4, 150, 0, { bet: { side: 'right' } }) }),
  'screen-reveal-six': () => { const v = reveal(12, CLOSE6, 520, 4, { bet: { side: 'left' } }); v.players = six().players; return { role: 'screen', view: v }; },
  // the end
  'over-teams': () => { const v = me(base(8, 'over', { can: { again: true, to_lobby: true } }), 'p1'); v.teams.A.score = 11; v.teams.B.score = 8; v.over = { winner: 'A', early: false, mindReader: 'p3' }; return { view: v }; },
  'over-together': () => { const v = me(base(3, 'over', { can: { again: true, to_lobby: true } }), 'p1'); v.total = 18; v.over = { total: 18, outOf: 28, cards: 7, early: false, mindReader: 'p2' }; return { view: v }; },
  'screen-over': () => { const v = base(8, 'over'); v.teams.A.score = 11; v.teams.B.score = 8; v.over = { winner: 'A', early: false, mindReader: 'p3' }; return { role: 'screen', view: v }; },
  // notices
  'ending-mine': () => { const v = me(round(10, 'guess', FAR4), 'p5', 'guesser'); const t = Date.now(); v.endHold = { by: 'p5', startAt: t - 1200, endAt: t + 1800 }; v.can = { end_hold: false }; return { view: v, frozen: true }; },
  'ending-other': () => { const v = me(round(10, 'guess', FAR4), 'p5', 'guesser'); const t = Date.now(); v.endHold = { by: 'p3', startAt: t - 1200, endAt: t + 1800 }; v.can = { end_cancel: true }; return { view: v, frozen: true }; },
  'lost': () => { const v = me(round(10, 'guess', FAR4), 'p5', 'guesser'); return { view: v, status: 'lost' }; },
};

export const NAMES_OF = Object.keys(F);
export function fixture(name) { const f = (F[name] || F['guess-4-far'])(); return { role: 'phone', status: 'open', ...f }; }

// Stands in for client/core/app.js: holds one view, lets you drag your own marker, sends nothing.
export function fakeApp(f) {
  const listeners = { view: [], markers: [], status: [], fx: [], refused: [] };
  const view = f.view, r = view.round;
  const app = {
    role: f.role, view, status: f.status, info: { name: document.title, url: 'http://192.168.1.19:3210' },
    markers: new Map(r ? Object.entries(r.markers) : []), geometry: null, marks: {},
    on(name, fn) { listeners[name].push(fn); },
    serverNow: () => Date.now(), needle: () => needle([...app.markers.values()]),
    me: () => (view.you ? view.you.id : null),
    do() {}, tap() { return true; }, join() {}, tapsOpenIn: () => 0,
    moveMarker(v) { app.markers.set(app.me(), v); for (const fn of listeners.markers) fn(); },
    net: { send() {}, kill() {} },
  };
  return app;
}
