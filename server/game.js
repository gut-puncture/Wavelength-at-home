// The game itself: one room, its states, and the table of moves between them.
// This file is the code form of the "States and moves" table in docs/PROJECT.md.
// It never touches the network or the clock: the caller passes ctx = { now, rand, cards }.
import {
  DIAL_MAX, TARGET_MIN, TARGET_MAX, WIN_SCORE, TOGETHER_CARDS, HOLD_MS, HOLD_CANCEL_MOVE,
  END_HOLD_MS, AWAY_GRACE_MS, BET_WAIT_MS, REVEAL_LEAD_MS, REVEAL_MIN_MS, MAX_PLAYERS,
  NAME_MAX, TEAM_NAME_MAX, BANDS,
} from '../shared/config.js';
import { needle, pointsFor, betWins, cleanName, validMarker } from '../shared/rules.js';

// Funny and neutral: food, habits, school. Never a city, region, language or community.
// Never anything that reads like a status line ("Typing…", "Five More Minutes"): the name starts sentences such as "<team> is guessing".
const TEAM_NAME_PAIRS = [
  ['Chai Gang', 'Coffee Gang'], ['Team Jugaad', 'Team Bindaas'], ['Samosa Squad', 'Jalebi Gang'],
  ['Aloo Parathas', 'Paneer Tikkas'], ['Overthinkers', 'Underthinkers'], ['Nimbu Paani', 'Masala Soda'],
  ['Backbenchers', 'Frontbenchers'], ['Night Owls', 'Early Birds'], ['Maggi Lovers', 'Momo Lovers'],
  ['Extra Cheese', 'No Onion'], ['Pani Puri Gang', 'Bhel Puri Gang'], ['Window Seat', 'Aisle Seat'],
];

const other = (t) => (t === 'A' ? 'B' : 'A');
const pick = (arr, rand) => arr[Math.floor(rand() * arr.length)];

export function createRoom(ctx) {
  const [a, b] = pick(TEAM_NAME_PAIRS, ctx.rand);
  return {
    v: 1, rev: 0, startedAt: ctx.now,
    phase: 'lobby', mode: null,
    players: [], nextSeat: 1,
    teams: { A: { name: a, score: 0 }, B: { name: b, score: 0 } },
    total: 0, cardsPlayed: 0, roundNo: 0,
    afterHours: false, usedCards: [],
    gameNo: 0, seq: 0, firstTeam: null,
    turns: { A: 0, B: 0 },   // clue turns each team has had this game, skipped ones included
    line: [],                // player ids in clue-giving order; a team's line is its members in this order
    moved: {},               // old phone secret -> name, for seats taken back on another phone
    tally: {},               // tonight's count of rounds by points scored, so the screens can vary what they say
    round: null, hold: null, endHold: null, over: null,
  };
}

// ---------- who is who ----------
export const byId = (s, id) => s.players.find((p) => p.id === id) || null;
export const bySecret = (s, secret) => s.players.find((p) => p.secret === secret) || null;
export function byName(s, raw) {
  const name = cleanName(raw, NAME_MAX);
  return name ? s.players.find((p) => p.name.toLowerCase() === name.toLowerCase()) || null : null;
}
export const gone = (p, now) => !p || (!p.online && now - p.awaySince >= AWAY_GRACE_MS);
const isActive = (s, p, seq = s.seq) => p.activeFrom <= seq;

export function roleOf(s, p) {
  const r = s.round;
  if (!r || !p) return null;
  if (p.id === r.giver) return 'giver';
  if (!isActive(s, p)) return 'watcher';
  if (s.mode === 'together') return 'guesser';
  return p.team === r.team ? 'guesser' : 'bettor';
}
const withRole = (s, role) => s.players.filter((p) => roleOf(s, p) === role);
const anyHere = (list) => list.some((p) => p.online);
const allGone = (list, now) => list.every((p) => gone(p, now));

// Markers that count towards the needle: guessers who have placed one and are not long away.
export function countedMarkers(s, now) {
  const r = s.round, out = {};
  if (!r) return out;
  if (r.guess !== null) return r.markers; // frozen at the lock
  for (const p of withRole(s, 'guesser')) if (p.id in r.markers && !gone(p, now)) out[p.id] = r.markers[p.id];
  return out;
}

// ---------- cards, target, clue-giver rotation ----------
function drawCard(s, ctx) {
  const pool = s.afterHours ? ctx.cards.party.concat(ctx.cards.afterHours) : ctx.cards.party;
  let fresh = pool.filter((c) => !s.usedCards.includes(c.id));
  if (!fresh.length) { // every card has been played tonight: start over, but never deal the card on the table again
    s.usedCards = [];
    const onTable = s.round && s.round.card ? s.round.card.id : null;
    fresh = pool.length > 1 ? pool.filter((c) => c.id !== onTable) : pool;
  }
  const card = pick(fresh, ctx.rand);
  s.usedCards.push(card.id);
  return { id: card.id, left: card.left, right: card.right };
}
const drawTarget = (ctx) => TARGET_MIN + Math.floor(ctx.rand() * (TARGET_MAX - TARGET_MIN + 1));

// Whose turn to give the clue: the first person in the team's line whose phone is here.
// Giving a clue, or choosing to skip, sends you to the back of the line. Someone passed
// over because their phone was away keeps their place, so they go first once they are back.
function lineOf(s, team, seq) {
  return s.line.map((id) => byId(s, id)).filter((p) => p && (s.mode === 'together' || p.team === team) && isActive(s, p, seq));
}
function pickGiver(s, team, seq, exclude = null) {
  return lineOf(s, team, seq).find((p) => p.online && p.id !== exclude) || null;
}
const toBack = (s, id) => { s.line = s.line.filter((x) => x !== id).concat(id); };
const nextTeam = (s) => (s.mode === 'together' ? null : s.round ? other(s.round.team) : s.firstTeam);
// The person who starts the next round (and will give its clue).
export function nextUp(s) {
  return pickGiver(s, nextTeam(s), s.seq + 1);
}

// Two teams: the game is decided once a team has the winning score, both teams have had
// the same number of turns, and the scores differ.
function decided(s) {
  const a = s.teams.A.score, b = s.teams.B.score;
  return Math.max(a, b) >= WIN_SCORE && a !== b && s.turns.A === s.turns.B;
}
// The turn that starts now evens the turns while a team has the winning score:
// unless it ends level, the game ends after it.
function isLastTurn(s, team) {
  return s.mode === 'teams' && Math.max(s.teams.A.score, s.teams.B.score) >= WIN_SCORE && s.turns[team] === s.turns[other(team)];
}

function startRound(s, ctx, team) {
  s.seq += 1;
  s.roundNo += 1;
  s.hold = null;
  if (s.mode === 'teams') s.turns[team] += 1;
  const line = lineOf(s, team, s.seq);
  const giver = line.find((p) => p.online) || null;
  s.round = {
    seq: s.seq, team, giver: giver ? giver.id : null,
    card: drawCard(s, ctx), target: drawTarget(ctx), swapped: false,
    markers: {}, guess: null, bet: null, betAt: 0, result: null, revealAt: 0,
    lastTurn: isLastTurn(s, team),
    // who was due and did not give this clue, and why: 'away' (phone away) or 'chose' (Skip my turn)
    skipped: giver && line[0] !== giver ? { id: line[0].id, why: 'away' } : null,
  };
  s.phase = 'clue';
}

function startGame(s, ctx) {
  s.gameNo += 1;
  s.teams.A.score = 0; s.teams.B.score = 0;
  s.total = 0; s.cardsPlayed = 0; s.roundNo = 0;
  s.over = null; s.endHold = null; s.round = null;
  s.turns = { A: 0, B: 0 };
  const online = s.players.filter((p) => p.online).length;
  s.mode = online >= 4 ? 'teams' : 'together';
  for (const p of s.players) p.activeFrom = 0;
  // The first team is random; on "play again" the other team goes first.
  s.firstTeam = s.firstTeam ? other(s.firstTeam) : pick(['A', 'B'], ctx.rand);
  startRound(s, ctx, nextTeam(s));
}

// The giver will not ('chose', Skip my turn) or cannot ('away') give this clue: the next
// teammate here gets a new card and target; if nobody else is here, the turn passes on.
// Choosing to skip sends you to the back of the line; being away keeps your place.
function passClue(s, ctx, why) {
  const r = s.round, from = r.giver;
  if (why === 'chose') toBack(s, from);
  const next = pickGiver(s, r.team, s.seq, from);
  if (!next) return skipTurn(s, ctx);
  r.giver = next.id;
  r.skipped = { id: from, why };
  r.card = drawCard(s, ctx);
  r.target = drawTarget(ctx);
  r.swapped = false;
}
function skipTurn(s, ctx) {
  s.roundNo -= 1; // a skipped turn is not a round anyone played
  if (s.mode === 'teams' && decided(s)) return endGame(s, false); // it was the trailing team's last turn
  startRound(s, ctx, nextTeam(s));
}

function lockGuess(s, ctx) {
  const r = s.round;
  r.markers = countedMarkers(s, ctx.now);
  r.guess = needle(Object.values(r.markers));
  s.hold = null;
  if (s.mode === 'teams' && anyHere(withRole(s, 'bettor'))) {
    s.phase = 'bet';
    r.betAt = ctx.now;
  } else reveal(s, ctx);
}

function reveal(s, ctx) {
  const r = s.round;
  s.hold = null;
  const points = pointsFor(r.target, r.guess);
  const betWon = r.bet ? betWins(r.target, r.guess, r.bet.side) : null;
  let closest = null, best = Infinity;
  for (const [id, v] of Object.entries(r.markers)) {
    const d = Math.abs(v - r.target);
    if (d < best) { best = d; closest = id; }
  }
  if (closest) { const p = byId(s, closest); if (p) p.closest = (p.closest || 0) + 1; }
  s.cardsPlayed += 1;
  if (s.mode === 'teams') {
    s.teams[r.team].score += points;
    if (betWon) s.teams[other(r.team)].score += 1;
  } else s.total += points;
  const final = s.mode === 'teams' ? decided(s) : s.cardsPlayed >= TOGETHER_CARDS;
  // facts for the screens' one-line reaction: the nth round tonight with these points, and the giver's 4s tonight
  s.tally ||= {};
  const nth = s.tally[points] = (s.tally[points] || 0) + 1;
  const giver = byId(s, r.giver);
  if (giver && points === BANDS[0][1]) giver.fours = (giver.fours || 0) + 1;
  r.result = { points, betWon, closest, final, nth, giverFours: giver ? giver.fours || 0 : 0 };
  r.revealAt = ctx.now + REVEAL_LEAD_MS;
  s.phase = 'reveal';
}

function endGame(s, early) {
  const a = s.teams.A.score, b = s.teams.B.score;
  let mind = null;
  for (const p of s.players) if (p.closest && (!mind || p.closest > mind.closest)) mind = p;
  s.over = {
    early,
    winner: s.mode === 'teams' ? (a === b ? null : a > b ? 'A' : 'B') : null,
    total: s.total, outOf: s.cardsPlayed * BANDS[0][1], cards: s.cardsPlayed,
    mindReader: mind ? mind.id : null,
  };
  for (const p of s.players) p.closest = 0;
  s.phase = 'over';
  s.round = null; s.hold = null; s.endHold = null;
}

function startBlock(s) {
  const online = s.players.filter((p) => p.online);
  if (online.length < 2) return 'need_players';
  if (online.length >= 4) for (const t of ['A', 'B']) if (online.filter((p) => p.team === t).length < 2) return 'team_small_' + t;
  return null;
}

function beginHold(s, p, kind, ctx) {
  if (s.hold && s.hold.kind === kind) { if (!s.hold.by.includes(p.id)) s.hold.by.push(p.id); return; }
  s.hold = { kind, by: [p.id], startAt: ctx.now, endAt: ctx.now + HOLD_MS, snap: { ...s.round.markers } };
}
function endHoldBy(s, p) {
  if (!s.hold) return false;
  const i = s.hold.by.indexOf(p.id);
  if (i < 0) return false;
  s.hold.by.splice(i, 1);
  if (!s.hold.by.length) s.hold = null;
  return true;
}

// ---------- THE TABLE: state -> move -> who may (allow) and what happens (run) ----------
// allow(s, p, now) answers "may this player make this move right now?"
// run(s, p, args, ctx) makes it, and may return a short reason string to refuse the arguments.
const role = (s, p, r) => roleOf(s, p) === r;
export const TABLE = {
  lobby: {
    move_player: {
      allow: () => true,
      run: (s, p, a) => { const q = byId(s, a.id); if (!q) return 'no_player'; q.team = other(q.team); },
    },
    shuffle: {
      allow: () => true,
      run: (s, p, a, ctx) => {
        const list = s.players.slice();
        for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(ctx.rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
        const first = pick(['A', 'B'], ctx.rand);
        list.forEach((q, i) => { q.team = i % 2 ? other(first) : first; });
      },
    },
    team_name: {
      allow: () => true,
      run: (s, p, a) => {
        const name = cleanName(a.name, TEAM_NAME_MAX);
        if (!name || !s.teams[a.team]) return 'name_bad';
        s.teams[a.team].name = name;
      },
    },
    after_hours: { allow: () => true, run: (s, p, a) => { s.afterHours = a.on === true; } },
    remove: {
      allow: () => true,
      run: (s, p, a) => {
        const q = byId(s, a.id);
        if (!q || q.online) return 'not_away';
        s.players = s.players.filter((x) => x !== q);
        s.line = s.line.filter((id) => id !== q.id);
      },
    },
    start: { allow: (s) => startBlock(s) === null, run: (s, p, a, ctx) => startGame(s, ctx) },
  },
  clue: {
    swap_card: {
      allow: (s, p) => role(s, p, 'giver') && !s.round.swapped,
      run: (s, p, a, ctx) => { s.round.card = drawCard(s, ctx); s.round.target = drawTarget(ctx); s.round.swapped = true; },
    },
    skip_me: {
      allow: (s, p) => role(s, p, 'giver') && !!pickGiver(s, s.round.team, s.seq, p.id),
      run: (s, p, a, ctx) => passClue(s, ctx, 'chose'),
    },
    // The giver's phone has been away a while: a teammate passes the turn on.
    // If no teammate is here, anyone may.
    pass: {
      allow: (s, p, now) => !role(s, p, 'giver') && gone(byId(s, s.round.giver), now)
        && (role(s, p, 'guesser') || !anyHere(withRole(s, 'guesser'))),
      run: (s, p, a, ctx) => passClue(s, ctx, 'away'),
    },
    // The giver is here but has nobody to guess for them.
    skip_turn: {
      allow: (s, p, now) => role(s, p, 'giver') && allGone(withRole(s, 'guesser'), now),
      run: (s, p, a, ctx) => skipTurn(s, ctx),
    },
    clue_given: {
      allow: (s, p) => role(s, p, 'giver') && anyHere(withRole(s, 'guesser')),
      run: (s, p) => { s.phase = 'guess'; toBack(s, p.id); },
    },
  },
  guess: {
    hold: {
      allow: (s, p, now) => role(s, p, 'guesser') && Object.keys(countedMarkers(s, now)).length > 0,
      run: (s, p, a, ctx) => beginHold(s, p, 'guess', ctx),
    },
    release: { allow: (s, p) => !!s.hold && s.hold.by.includes(p.id), run: (s, p) => { endHoldBy(s, p); } },
    skip_turn: {
      allow: (s, p, now) => allGone(withRole(s, 'guesser'), now),
      run: (s, p, a, ctx) => skipTurn(s, ctx),
    },
  },
  bet: {
    pick: {
      allow: (s, p) => role(s, p, 'bettor'),
      run: (s, p, a) => {
        if (a.side !== 'left' && a.side !== 'right') return 'bad_side';
        if (s.round.bet && s.round.bet.side !== a.side) s.hold = null; // a change of mind stops the lock
        s.round.bet = { side: a.side, by: p.id };
      },
    },
    hold: {
      allow: (s, p) => role(s, p, 'bettor') && !!s.round.bet,
      run: (s, p, a, ctx) => beginHold(s, p, 'bet', ctx),
    },
    release: { allow: (s, p) => !!s.hold && s.hold.by.includes(p.id), run: (s, p) => { endHoldBy(s, p); } },
    reveal_now: {
      allow: (s, p, now) => (role(s, p, 'guesser') || role(s, p, 'giver'))
        && (now >= s.round.betAt + BET_WAIT_MS || allGone(withRole(s, 'bettor'), now)),
      run: (s, p, a, ctx) => { s.round.bet = null; reveal(s, ctx); },
    },
  },
  reveal: {
    // The next clue giver moves the room on, so nobody else can cut a reveal short.
    next: {
      allow: (s, p, now) => {
        if (now < s.round.revealAt + REVEAL_MIN_MS) return false;
        const up = nextUp(s);
        return !up || up.id === p.id || gone(up, now);
      },
      run: (s, p, a, ctx) => {
        if (s.round.result.final) endGame(s, false);
        else startRound(s, ctx, nextTeam(s));
      },
    },
  },
  over: {
    again: { allow: (s) => s.players.filter((p) => p.online).length >= 2, run: (s, p, a, ctx) => startGame(s, ctx) },
    to_lobby: { allow: () => true, run: (s) => { s.phase = 'lobby'; s.over = null; s.mode = null; s.teams.A.score = 0; s.teams.B.score = 0; s.total = 0; } },
  },
};
// Ending the game early: allowed in any state of a running game, from any phone.
const playing = (s) => s.phase === 'clue' || s.phase === 'guess' || s.phase === 'bet' || s.phase === 'reveal';
const ANY_TIME = {
  end_hold: {
    allow: (s) => playing(s) && !s.endHold,
    run: (s, p, a, ctx) => { s.endHold = { by: p.id, startAt: ctx.now, endAt: ctx.now + END_HOLD_MS }; },
  },
  end_release: { allow: (s, p) => !!s.endHold && s.endHold.by === p.id, run: (s) => { s.endHold = null; } },
  end_cancel: { allow: (s) => !!s.endHold, run: (s) => { s.endHold = null; } },
};
export const MOVES = [...new Set(Object.values(TABLE).flatMap((t) => Object.keys(t)).concat(Object.keys(ANY_TIME)))];

const entry = (s, move) => (Object.hasOwn(TABLE[s.phase] || {}, move) ? TABLE[s.phase][move]
  : Object.hasOwn(ANY_TIME, move) ? ANY_TIME[move] : null);

export function can(s, p, move, now) {
  const e = entry(s, move);
  return !!(e && p && p.online && e.allow(s, p, now) === true);
}

// A player makes a move. Returns null when it happened, or a reason when refused.
export function act(s, p, move, args, ctx) {
  if (typeof move !== 'string' || !can(s, p, move, ctx.now)) return 'not_now';
  const why = entry(s, move).run(s, p, args && typeof args === 'object' ? args : {}, ctx);
  if (typeof why === 'string') return why;
  s.rev += 1;
  return null;
}

// A guesser moves their marker. Returns { view: true } when everyone needs a
// fresh view (first marker placed, or a hold cancelled), else { view: false }.
export function setMarker(s, p, v, now) {
  if (s.phase !== 'guess' || !p || !p.online || roleOf(s, p) !== 'guesser' || !validMarker(v)) return null;
  const r = s.round;
  const first = !(p.id in r.markers);
  r.markers[p.id] = v;
  let view = first;
  if (s.hold && s.hold.kind === 'guess') {
    const from = s.hold.snap[p.id];
    if (from === undefined || Math.abs(v - from) >= HOLD_CANCEL_MOVE) { s.hold = null; view = true; }
  }
  if (view) s.rev += 1;
  return { view };
}

// ---------- joining and presence ----------
// A name that belongs to a seat is never taken silently. Its phone is here: the name is taken.
// Its phone is away: the joining phone is refused with 'seat_away' and asks "Is that you?";
// only a join with claim = true takes the seat back (a phone that lost its storage).
export function join(s, secret, rawName, ctx, claim = false) {
  if (typeof secret !== 'string' || secret.length < 16 || secret.length > 64) return 'bad_phone';
  const name = cleanName(rawName, NAME_MAX);
  if (!name) return 'name_bad';
  if (bySecret(s, secret)) return 'already_in';
  const same = byName(s, name);
  if (same) {
    if (same.online) return 'name_taken';
    if (claim !== true) return 'seat_away';
    s.moved[same.secret] = same.name; // the old phone, if it comes back, is told where its seat went
    delete s.moved[secret];
    same.secret = secret;
    s.rev += 1;
    return null;
  }
  if (s.players.length >= MAX_PLAYERS) return 'full';
  const count = (t) => s.players.filter((p) => p.team === t).length;
  const team = count('A') === count('B') ? pick(['A', 'B'], ctx.rand) : count('A') < count('B') ? 'A' : 'B';
  const seat = s.nextSeat++;
  delete s.moved[secret];
  s.line.push('p' + seat); // a newcomer joins the back of the clue-giving line
  s.players.push({
    id: 'p' + seat, seat, secret, name, team, online: false, awaySince: ctx.now, closest: 0,
    activeFrom: playing(s) ? s.seq + 1 : 0, // joining mid-game: you play from the next round
  });
  s.rev += 1;
  return null;
}

export function setOnline(s, p, on, now) {
  if (p.online === on) return false;
  p.online = on;
  if (!on) {
    p.awaySince = now;
    endHoldBy(s, p);
    if (s.endHold && s.endHold.by === p.id) s.endHold = null;
  }
  s.rev += 1;
  return true;
}

// ---------- time ----------
// Things that happen because time passed. Returns true when something changed.
export function tick(s, ctx) {
  let changed = false;
  if (s.hold && ctx.now >= s.hold.endAt) {
    // the only marker's phone may have gone away during the hold: with nothing to lock, the hold just ends
    if (s.hold.kind === 'guess' && s.phase === 'guess') { if (Object.keys(countedMarkers(s, ctx.now)).length) lockGuess(s, ctx); else s.hold = null; }
    else if (s.hold.kind === 'bet' && s.phase === 'bet') reveal(s, ctx);
    else s.hold = null;
    changed = true;
  }
  if (s.endHold && ctx.now >= s.endHold.endAt) { endGame(s, true); changed = true; }
  if (changed) s.rev += 1;
  return changed;
}

// The next moments at which what a phone may do changes without anyone acting.
export function nextDeadline(s, now) {
  const t = [];
  if (s.hold) t.push(s.hold.endAt);
  if (s.endHold) t.push(s.endHold.endAt);
  for (const p of s.players) if (!p.online) t.push(p.awaySince + AWAY_GRACE_MS);
  if (s.phase === 'bet') t.push(s.round.betAt + BET_WAIT_MS);
  if (s.phase === 'reveal') t.push(s.round.revealAt + REVEAL_MIN_MS);
  const future = t.filter((x) => x > now);
  return future.length ? Math.min(...future) : null;
}

// After the laptop restarts: nobody is connected yet and no hold survives.
export function afterRestart(s, now) {
  // a game saved by an earlier version of this file
  s.turns ||= { A: 0, B: 0 };
  s.moved ||= {};
  s.line ||= s.players.slice().sort((a, b) => a.seat - b.seat).map((p) => p.id);
  for (const p of s.players) { p.online = false; p.awaySince = now; }
  s.hold = null; s.endHold = null;
  s.rev += 1;
}

// ---------- what each screen is told ----------
// The hidden target is included only for the clue giver, and for everyone once revealed.
// `now` is the moment the room was last looked at for everyone, so all screens are told the same thing.
// `secret` is the asking phone's; a phone whose seat was taken back elsewhere is told so.
export function viewFor(s, p, now, secret = null) {
  const r = s.round;
  const you = p ? { id: p.id, name: p.name, team: p.team, role: roleOf(s, p) } : null;
  const canDo = {};
  if (p) for (const m of MOVES) if (can(s, p, m, now)) canDo[m] = true;
  let round = null;
  if (r) {
    const up = s.phase === 'reveal' ? nextUp(s) : null;
    round = {
      seq: r.seq, n: s.roundNo, team: r.team, giver: r.giver,
      card: { left: r.card.left, right: r.card.right }, swapped: r.swapped,
      markers: countedMarkers(s, now), guess: r.guess, bet: r.bet, betAt: r.betAt,
      lastTurn: !!r.lastTurn, skipped: r.skipped || null,
    };
    if (s.phase === 'reveal') {
      round.target = r.target; round.result = r.result; round.revealAt = r.revealAt;
      round.nextUp = up ? up.id : null;
      // the turn after this one will be the last (it evens the turns while a team has the winning score)
      round.nextLast = !r.result.final && s.mode === 'teams' && Math.max(s.teams.A.score, s.teams.B.score) >= WIN_SCORE
        && s.turns[other(r.team)] + 1 === s.turns[r.team];
    } else if (p && p.id === r.giver) round.target = r.target;
  }
  return {
    t: 'view', rev: s.rev, now: Date.now(), you, phase: s.phase, mode: s.mode,
    players: s.players.map((q) => ({ id: q.id, name: q.name, team: q.team, seat: q.seat, online: q.online, gone: gone(q, now) })),
    teams: s.teams, total: s.total, cardsPlayed: s.cardsPlayed, afterHours: s.afterHours,
    full: s.players.length >= MAX_PLAYERS,
    round, hold: s.hold && { kind: s.hold.kind, by: s.hold.by, startAt: s.hold.startAt, endAt: s.hold.endAt },
    endHold: s.endHold, over: s.over, can: canDo,
    startBlock: s.phase === 'lobby' ? startBlock(s) : null,
    seatMoved: !p && typeof secret === 'string' && Object.hasOwn(s.moved, secret) ? s.moved[secret] : null,
  };
}
