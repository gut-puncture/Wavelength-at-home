// The scoring check: three games played against the real server by protocol-level players
// who place markers at exact distances from the target. The expected scores below were
// worked out by hand from the rules in docs/PROJECT.md, not copied from the code.
import { until, sleep } from './lib.js';

// Two teams, first to 10. F = the team that goes first, S = the other.
// off: needle minus target. bet: 'toward' the target's real side, or 'away' from it.
// The game ends only once both teams have had the same number of turns. last: this turn is the
// last one (it evens the turns while a team has 10 or more), and every phone must be told so.
const TEAM_GAME_1 = [
  { off: 0, bet: 'toward', pts: 4, betPt: 0, F: 4, S: 0 },      // needle exactly on the target: nobody wins the bet
  { off: 41, bet: 'toward', pts: 3, betPt: 1, F: 5, S: 3 },     // 4.1 away is just outside the centre band
  { off: -40, bet: 'away', pts: 4, betPt: 0, F: 9, S: 3 },      // 4.0 away is still the centre band
  { off: 100, bet: 'away', pts: 3, betPt: 0, F: 9, S: 6 },
  { off: 161, bet: 'toward', pts: 0, betPt: 1, F: 9, S: 7 },    // 16.1 away scores nothing
  { off: -101, bet: 'away', pts: 2, betPt: 0, F: 9, S: 9 },
  { off: 160, bet: 'toward', pts: 2, betPt: 1, F: 11, S: 10 },   // F passes 10 on its 4th turn: S has had 3, so not over
  { off: 160, bet: 'toward', pts: 2, betPt: 1, F: 12, S: 12, last: true }, // S's last turn, the bet still counts: level, play on
  { off: 0, bet: 'away', pts: 4, betPt: 0, F: 16, S: 12 },              // level after even turns: turns go on in pairs
  { off: 161, bet: 'away', pts: 0, betPt: 0, F: 16, S: 12, last: true, final: true, winner: 'F' }, // F leads after the pair
];
const TEAM_GAME_2 = [
  { off: 0, bet: 'away', pts: 4, betPt: 0, F: 4, S: 0 },
  { off: 0, bet: 'toward', pts: 4, betPt: 0, F: 4, S: 4 },
  { off: 40, bet: 'away', pts: 4, betPt: 0, F: 8, S: 4 },
  { off: -40, bet: 'away', pts: 4, betPt: 0, F: 8, S: 8 },
  { off: 161, bet: 'toward', pts: 0, betPt: 1, F: 8, S: 9 },
  { off: 161, bet: 'away', pts: 0, betPt: 0, F: 8, S: 9 },
  { off: 160, bet: 'toward', pts: 2, betPt: 1, F: 10, S: 10 },  // level at 10: the game goes on
  { off: 200, bet: 'toward', pts: 0, betPt: 1, F: 11, S: 10, last: true, final: true, winner: 'F' }, // won by a bet on S's last turn
];
// The trailing team's last turn wins it.
const TEAM_GAME_3 = [
  { off: 0, bet: 'away', pts: 4, betPt: 0, F: 4, S: 0 },
  { off: 0, bet: 'away', pts: 4, betPt: 0, F: 4, S: 4 },
  { off: 0, bet: 'away', pts: 4, betPt: 0, F: 8, S: 4 },
  { off: 0, bet: 'away', pts: 4, betPt: 0, F: 8, S: 8 },
  { off: 41, bet: 'away', pts: 3, betPt: 0, F: 11, S: 8 },             // F reaches 11 on its 3rd turn; S has had 2
  { off: 0, bet: 'away', pts: 4, betPt: 0, F: 11, S: 12, last: true, final: true, winner: 'S' },
];
// Three players together, 7 cards. Two guessers: the needle rests halfway between them.
const TOGETHER_GAME = [
  { offs: [0, 0], pts: 4, total: 4 },
  { offs: [30, 50], pts: 4, total: 8 },        // needle at 40
  { offs: [30, 51], pts: 3, total: 11 },       // halfway is 40.5, the needle rests at 41
  { offs: [-100, -100], pts: 3, total: 14 },
  { offs: [-60, -142], pts: 2, total: 16 },    // needle at -101
  { offs: [160, 160], pts: 2, total: 18 },
  { offs: [161, 161], pts: 0, total: 18, final: true },
];

class Bot {
  constructor(url, name) { this.url = url.replace('http', 'ws') + '/ws'; this.name = name; this.view = null; this.refused = []; }
  async open() {
    this.ws = new WebSocket(this.url);
    await new Promise((ok, no) => { this.ws.onopen = ok; this.ws.onerror = () => no(new Error('bot could not connect')); });
    this.ws.onmessage = (e) => {
      if (e.data[0] === 'm') return;
      const m = JSON.parse(e.data);
      if (m.t === 'view') this.view = m; else if (m.t === 'no') this.refused.push(m.why);
    };
    this.ws.send(JSON.stringify({ t: 'hello', role: 'phone', s: 'bot-' + this.name + '-' + Math.random().toString(36).slice(2).padEnd(16, 'x') }));
    await until(() => this.view, { what: 'bot view' });
    this.ws.send(JSON.stringify({ t: 'join', name: this.name, n: 1 }));
    await until(() => this.view.you, { what: 'bot joined' });
  }
  do(m, a) { this.ws.send(JSON.stringify({ t: 'do', m, a })); }
  vis(on) { this.ws.send(JSON.stringify({ t: 'vis', on })); } // the phone's screen locks (false) or comes back (true)
  mark(v) { this.ws.send('m' + v); }
  close() { this.ws.close(); }
}

async function evenTeams(any) {
  await sleep(100);
  const count = (t) => any.view.players.filter((p) => p.team === t).length;
  while (count('A') !== count('B')) {
    const big = count('A') > count('B') ? 'A' : 'B';
    const before = any.view.rev;
    any.do('move_player', { id: any.view.players.find((p) => p.team === big).id });
    await until(() => any.view.rev > before, { what: 'team move' });
  }
}

async function playGolden(server, label, rows, nBots) {
  const bots = Array.from({ length: nBots }, (_, i) => new Bot(server.url, 'Bot' + (i + 1)));
  const fail = (msg) => { throw new Error(`GOLDEN ${label}: ${msg}`); };
  try {
    for (const b of bots) await b.open();
    const any = bots[0];
    const ph = (phase) => until(() => any.view.phase === phase, { ms: 8000, what: `${label}: phase ${phase} (now ${any.view.phase})` });
    const teamsMode = nBots >= 4;
    if (teamsMode) await evenTeams(any); // two and two
    any.do('start');
    await ph('clue');
    if (any.view.mode !== (teamsMode ? 'teams' : 'together')) fail(`mode is ${any.view.mode}`);
    const F = any.view.round.team, S = F === 'A' ? 'B' : 'A';
    let n = 0;
    for (const row of rows) {
      n += 1;
      await ph('clue');
      await until(() => bots.every((b) => b.view.round && b.view.round.n === n && b.view.phase === 'clue'), { what: `${label}: round ${n}` });
      const giver = bots.find((b) => b.view.you.role === 'giver');
      const guessers = bots.filter((b) => b.view.you.role === 'guesser');
      const bettors = bots.filter((b) => b.view.you.role === 'bettor');
      const target = giver.view.round.target;
      for (const b of bots) if (b !== giver && 'target' in b.view.round) fail(`round ${n}: the target was sent to ${b.name}, who is not the clue giver`);
      if (teamsMode && any.view.round.lastTurn !== !!row.last) fail(`round ${n} at ${any.view.teams[F].score}:${any.view.teams[S].score}: the phones are told lastTurn ${any.view.round.lastTurn}, it should be ${!!row.last}`);
      const offs = row.offs || [row.off];
      if (guessers.length !== offs.length) fail(`round ${n}: expected ${offs.length} guessers, found ${guessers.length}`);
      // near an end of the dial, mirror the row so the marker stays on the dial (the rules are symmetric)
      const flip = offs.some((o) => target + o < 0 || target + o > 1000) ? -1 : 1;
      giver.do('clue_given');
      await ph('guess');
      guessers.forEach((g, i) => g.mark(target + flip * offs[i]));
      await until(() => Object.keys(any.view.round.markers).length === offs.length, { what: 'markers placed' });
      guessers[0].do('hold');
      await until(() => any.view.phase !== 'guess', { ms: 4000, what: 'guess locked' });
      if (teamsMode) {
        if (any.view.phase !== 'bet') fail(`round ${n}: expected the bet, got ${any.view.phase}`);
        const guess = any.view.round.guess;
        // target is left of the needle when the needle is above the target
        const targetSide = target < guess ? 'left' : target > guess ? 'right' : 'left';
        const side = row.bet === 'toward' ? targetSide : (targetSide === 'left' ? 'right' : 'left');
        bettors[0].do('pick', { side });
        await until(() => any.view.round.bet, { what: 'bet picked' });
        bettors[0].do('hold');
      }
      await until(() => bots.every((b) => b.view.phase === 'reveal' && b.view.round.n === n), { ms: 4000, what: 'reveal' });
      const res = any.view.round.result;
      const got = teamsMode
        ? { pts: res.points, betPt: res.betWon ? 1 : 0, F: any.view.teams[F].score, S: any.view.teams[S].score, final: res.final }
        : { pts: res.points, total: any.view.total, final: res.final };
      // in a two-team game the turn alternates: odd rounds are F's, even rounds are S's
      const want = teamsMode ? { pts: row.pts, betPt: row.betPt, F: row.F, S: row.S, final: !!row.final } : { pts: row.pts, total: row.total, final: !!row.final };
      if (JSON.stringify(got) !== JSON.stringify(want)) fail(`round ${n} (off ${offs.join(',')}${row.bet ? ', bet ' + row.bet : ''}, target ${target}): expected ${JSON.stringify(want)}, the game says ${JSON.stringify(got)}`);
      const mover = await until(() => bots.find((b) => b.view.can.next), { ms: 6000, what: 'someone able to move on' });
      mover.do('next');
    }
    await ph('over');
    const o = any.view.over;
    const W = rows.at(-1).winner === 'S' ? S : F;
    if (teamsMode) { if (o.winner !== W) fail(`winner should be ${W}, the game says ${o.winner}`); }
    else if (o.total !== rows.at(-1).total || o.outOf !== 28) fail(`final rating should be ${rows.at(-1).total} of 28, the game says ${o.total} of ${o.outOf}`);
    if (server.errors.length) fail('the server reported errors: ' + server.errors.join(' | '));
    return rows.length;
  } finally { for (const b of bots) b.close(); }
}

// Who gives the clue, three a side, worked out by hand from the rule: the first in the team's line
// whose phone is here gives it and goes to the back; someone passed over because their phone was
// away keeps their place; choosing "Skip my turn" sends you to the back.
// Team F's line starts g1, g2, g3. Every guess misses and every bet is wrong, so nobody scores.
async function playTurnOrder(server) {
  const label = 'turn order, three a side';
  const bots = Array.from({ length: 6 }, (_, i) => new Bot(server.url, 'Bot' + (i + 1)));
  const fail = (msg) => { throw new Error(`GOLDEN ${label}: ${msg}`); };
  try {
    for (const b of bots) await b.open();
    const any = bots[0];
    await evenTeams(any);
    any.do('start');
    const bot = (id) => bots.find((b) => b.view.you.id === id);
    const nameOf = (id) => (id ? bot(id).name : 'nobody');
    let n = 1;
    const atClue = () => until(() => bots.every((b) => b.view.phase === 'clue' && b.view.round.n === n), { ms: 8000, what: `${label}: round ${n}` });
    const toNext = async () => { // play the round out to the reveal, then move on
      const giver = bots.find((b) => b.view.you.role === 'giver'), target = giver.view.round.target;
      giver.do('clue_given');
      await until(() => any.view.phase === 'guess', { what: `${label}: guess` });
      const guessers = bots.filter((b) => b.view.you.role === 'guesser'), bettors = bots.filter((b) => b.view.you.role === 'bettor');
      for (const g of guessers) g.mark(target > 500 ? target - 300 : target + 300);
      await until(() => Object.keys(any.view.round.markers).length === guessers.length, { what: 'markers placed' });
      guessers[0].do('hold');
      await until(() => any.view.phase === 'bet', { ms: 4000, what: `${label}: bet` });
      bettors[0].do('pick', { side: target > any.view.round.guess ? 'left' : 'right' });
      await until(() => any.view.round.bet, { what: 'bet picked' });
      bettors[0].do('hold');
      await until(() => any.view.phase === 'reveal' && any.view.round.n === n, { ms: 4000, what: `${label}: reveal` });
    };
    const next = async () => {
      const mover = await until(() => bots.find((b) => b.view.can.next), { ms: 6000, what: 'someone able to move on' });
      mover.do('next');
      n += 1;
      await atClue();
    };
    const expectRound = (giver, skipped, why) => {
      const r = any.view.round;
      if (r.giver !== giver) fail(`round ${n}: ${nameOf(giver)} should give the clue, the game picked ${nameOf(r.giver)}`);
      const want = skipped ? { id: skipped, why } : null;
      if (JSON.stringify(r.skipped) !== JSON.stringify(want)) fail(`round ${n}: the phones should be told skipped ${JSON.stringify(want)}, they are told ${JSON.stringify(r.skipped)}`);
    };
    await atClue();
    const F = any.view.round.team, g1 = any.view.round.giver;
    await toNext(); await next();                       // round 2, the other team
    await toNext();
    const g2 = any.view.round.nextUp;
    if (!g2 || g2 === g1 || bot(g2).view.you.team !== F) fail(`after round 2 the next clue giver should be g1's teammate, the game says ${nameOf(g2)}`);
    const g3 = bots.find((b) => b.view.you.team === F && b.view.you.id !== g1 && b.view.you.id !== g2).view.you.id;
    bot(g2).vis(false);                                 // g2 is due, and their phone sleeps through the reveal
    await until(() => any.view.round.nextUp === g3, { what: `${label}: the next teammate to be up while ${nameOf(g2)} is away` });
    await next();
    expectRound(g3, g2, 'away');                        // round 3: g3 goes, the room is told g2 was away
    bot(g2).vis(true);
    await toNext(); await next();                       // round 4, the other team
    await toNext(); await next();
    expectRound(g2, null);                              // round 5: g2 kept their place and goes first
    bot(g2).do('skip_me');
    await until(() => any.view.round.giver !== g2, { what: `${label}: skip my turn` });
    expectRound(g1, g2, 'chose');                       // g2 chose to skip: g1 goes, g2 to the back
    await toNext(); await next();                       // round 6, the other team
    await toNext(); await next();
    expectRound(g3, null);                              // round 7: g3 is ahead of g2, who skipped
    if (server.errors.length) fail('the server reported errors: ' + server.errors.join(' | '));
    return n;
  } finally { for (const b of bots) b.close(); }
}

export async function golden(makeServer) {
  const games = [['two teams, game 1', TEAM_GAME_1, 4], ['two teams, game 2', TEAM_GAME_2, 4], ['two teams, game 3', TEAM_GAME_3, 4], ['three together', TOGETHER_GAME, 3]];
  const servers = await Promise.all(games.concat([null]).map(() => makeServer()));
  try {
    const rounds = await Promise.all(games.map(([label, rows, n], i) => playGolden(servers[i], label, rows, n)).concat(playTurnOrder(servers.at(-1))));
    return rounds.reduce((a, b) => a + b, 0);
  } finally { for (const s of servers) { await s.stop(); s.cleanup(); } }
}
