// The one sentence every screen must always show: what to do now, or who everyone is waiting for.
// Every look uses this, so no screen can be left without an answer.
import { WIN_SCORE, TOGETHER_CARDS } from '/shared/config.js';

const nameOf = (view, id) => { const p = view.players.find((q) => q.id === id); return p ? p.name : 'someone'; };
const teamName = (view, t) => (view.teams[t] ? view.teams[t].name : '');
const otherTeam = (t) => (t === 'A' ? 'B' : 'A');

export const JOIN_ERRORS = {
  name_bad: 'Type a name first.',
  name_taken: 'Someone here already has that name. Add a letter?',
  full: 'This game is full (12 players). You can watch on the big screen.',
  full_back: 'This game is full (12 players). If you were playing, type your name to take your seat back.',
  bad_phone: 'This browser could not join. Try reloading the page.',
};
// Joining with the name of a seat whose phone is away: the join screen asks before taking it (client/core/claim.js).
export const SEAT_ASK = {
  question: (name) => `${name} is already in this game. Is that you?`,
  yes: 'Yes, take my seat back',
  no: 'No, I’m someone else',
  other: 'Then type a different name, so nobody gets mixed up.',
};

export function ratingFor(total, outOf) {
  const f = outOf ? total / outOf : 0;
  if (f >= 0.85) return 'Ek dimaag, alag alag shareer. Scary.';
  if (f >= 0.65) return 'Same frequency. You finish each other\'s sentences.';
  if (f >= 0.45) return 'Thoda match, thoda mismatch. Like most friendships.';
  if (f >= 0.25) return 'Same room, different planets.';
  return 'Have you all actually met before?';
}

// Returns { text, waiting } where waiting is true when this screen has nothing to do itself.
// A short notice goes in front when the room must hear it: the last turn of the game, or a
// clue giver who was passed over (and why).
export function describe(view, app) {
  const d = describeNow(view, app), r = view && view.round;
  if (!r || view.endHold || !(view.you || app.role === 'screen')) return d;
  const notes = [];
  // the last turn itself is said under the score, in place of "First to 10", so it never lengthens the sentence
  if (r.skipped && view.phase === 'clue') {
    const mine = view.you && view.you.id === r.skipped.id;
    if (r.skipped.why === 'chose') notes.push(mine ? 'You skipped your turn.' : `${nameOf(view, r.skipped.id)} skipped their turn.`);
    else notes.push(mine ? 'Your phone was away; you go first next turn.' : `${nameOf(view, r.skipped.id)}’s phone was away.`);
  }
  if (view.phase === 'reveal' && r.nextLast) notes.push(`${teamName(view, otherTeam(r.team))} gets one last turn.`);
  return notes.length ? { text: notes.join(' ') + ' ' + d.text, waiting: d.waiting } : d;
}
function describeNow(view, app) {
  if (!view) return { text: 'Finding the game…', waiting: true };
  const you = view.you, can = view.can, r = view.round;
  const screen = app.role === 'screen';
  const who = (id) => (you && id === you.id ? 'you' : nameOf(view, id));

  if (view.endHold) {
    return you && view.endHold.by === you.id
      ? { text: 'Keep holding to end the game.', waiting: false }
      : { text: `${nameOf(view, view.endHold.by)} is ending the game. ${screen || !you ? 'Tap any phone in the game to stop them.' : 'Tap anywhere to stop them.'}`, waiting: false };
  }
  if (!you && !screen) {
    if (view.seatMoved) return { text: `${view.seatMoved}’s seat is now on another phone. To play on this one, join with a different name.`, waiting: false };
    if (view.full) return { text: JOIN_ERRORS.full_back, waiting: false };
    return { text: view.phase === 'lobby' ? 'Type your name to join.' : 'A game is on. Type your name to jump in.', waiting: false };
  }

  if (view.phase === 'lobby') {
    const n = view.players.filter((p) => p.online).length;
    if (screen) return { text: n >= 2 ? 'Everyone in? Tap Start on any phone.' : 'Scan the code with your phone to join.', waiting: true };
    if (can.start) return { text: n >= 4 ? 'Everyone here? Tap Start. Tap a name to switch their team.' : 'Everyone here? Tap Start. Two or three play as one team.', waiting: false };
    if (view.startBlock === 'need_players') return { text: 'Waiting for one more person to join.', waiting: true };
    const t = view.startBlock === 'team_small_A' ? 'A' : 'B';
    return { text: `${teamName(view, t)} needs 2 people. Tap a name to move them over.`, waiting: false };
  }

  if (view.phase === 'over') {
    if (screen) return { text: 'Tap Play again on any phone.', waiting: true };
    return can.again ? { text: view.mode === 'teams' ? 'Play again keeps these teams. The other team goes first.' : `Play again for ${TOGETHER_CARDS} new cards.`, waiting: false }
      : { text: 'Waiting for one more person to come back.', waiting: true };
  }

  const giver = r.giver, giverGone = !giver || (view.players.find((p) => p.id === giver) || {}).gone;
  const late = you && you.role === 'watcher' ? 'You are in. You play from the next round. ' : '';

  if (view.phase === 'clue') {
    if (you && you.role === 'giver') {
      if (can.skip_turn) return { text: 'Nobody on your team is here to guess. Wait for them, or skip this turn.', waiting: false };
      if (!can.clue_given) return { text: 'Your teammates’ phones are away. Waiting for one of them to come back.', waiting: true };
      return { text: 'Only you see the flower. Say one clue out loud that points at the line in its middle.', waiting: false };
    }
    if (can.pass) return { text: `${giver ? nameOf(view, giver) + '’s phone is away' : 'Nobody on that team is here'}. Tap Pass to move the turn on.`, waiting: false };
    if (giverGone) return { text: `${late}${giver ? nameOf(view, giver) + '’s phone is away' : 'Nobody on that team is here'}. Their team can pass the turn on.`, waiting: true };
    // each viewer gets their own line: the giver's team guesses next, the other team bets after that
    if (view.mode === 'teams' && you && you.team !== r.team) return { text: `${late}${nameOf(view, giver)} is giving ${teamName(view, r.team)} a clue. Your team bets on their guess after.`, waiting: true };
    if (view.mode === 'teams' && you) return { text: `${late}Waiting for ${nameOf(view, giver)} to say a clue out loud. Your team guesses it.`, waiting: true };
    return { text: `${late}Waiting for ${nameOf(view, giver)} to say a clue out loud.`, waiting: true };
  }

  if (view.phase === 'guess') {
    if (can.skip_turn) return { text: 'Nobody is here to guess. Tap Skip this turn.', waiting: false };
    const holders = view.hold ? view.hold.by.map(who).join(' and ') : '';
    if (you && you.role === 'guesser') {
      if (view.hold) return { text: view.hold.by.includes(you.id) ? 'Keep holding. Anyone moving their marker stops it.' : `${holders} is locking the guess. Move your marker to stop it.`, waiting: false };
      if (!(you.id in r.markers)) return { text: `Drag on the dial: where does ${who(giver)}’s clue point?`, waiting: false };
      return { text: 'Drag your marker and argue. Any guesser can hold the button to lock it.', waiting: false };
    }
    const guessTeam = view.mode === 'teams' ? teamName(view, r.team) : 'the guessers';
    if (view.hold) return { text: `${holders} is locking the guess…`, waiting: true };
    if (you && you.role === 'giver') return { text: 'Poker face. Waiting for the guessers to lock their guess.', waiting: true };
    if (you && you.role === 'bettor') return { text: `${guessTeam} is guessing. You bet next: is the target left or right of their needle?`, waiting: true };
    return { text: `${late}Waiting for ${guessTeam} to lock their guess.`, waiting: true };
  }

  if (view.phase === 'bet') {
    const bets = teamName(view, otherTeam(r.team));
    if (you && you.role === 'bettor') {
      if (view.hold) return { text: view.hold.by.includes(you.id) ? 'Keep holding to lock the bet.' : `${view.hold.by.map(who).join(' and ')} is locking the bet. Tap the other side to stop it.`, waiting: false };
      if (!r.bet) return { text: 'Is the real target left or right of their needle? Pick a side for your team.', waiting: false };
      return { text: `Your team says ${r.bet.side}. Anyone can change it, or hold the button to lock it.`, waiting: false };
    }
    if (can.reveal_now) return { text: `${bets} is taking too long. Tap Reveal to go on without their bet.`, waiting: false };
    return { text: `${late}Guess locked. Waiting for ${bets} to bet left or right.`, waiting: true };
  }

  // reveal
  const last = r.result.final;
  if (can.next) return { text: last ? 'Tap to see how the night went.' : (r.nextUp === (you && you.id) ? 'You give the next clue. Tap Next when everyone has seen this.' : 'Tap Next to carry on.'), waiting: false };
  if (you && r.nextUp === you.id) return { text: last ? 'Take it in. You show the result in a moment.' : 'Take it in. You start the next round in a moment.', waiting: true };
  if (r.nextUp) return { text: `${late}Waiting for ${nameOf(view, r.nextUp)} to ${last ? 'show the result' : 'start the next round'}.`, waiting: true };
  return { text: `${late}Here it is…`, waiting: true };
}

// A short line on what just happened, for the reveal.
export function resultLine(view) {
  const r = view.round, res = r.result;
  const parts = [];
  const guessers = view.mode === 'teams' ? teamName(view, r.team) : 'You all';
  parts.push(res.points ? `${guessers} ${view.mode === 'teams' ? 'scores' : 'score'} ${res.points}.` : `${guessers} missed. No points.`);
  if (r.bet) parts.push(`${teamName(view, otherTeam(r.team))} bet ${r.bet.side}: ${res.betWon ? '+1' : 'wrong'}.`);
  if (res.closest && Object.keys(r.markers).length > 1) parts.push(`${nameOf(view, res.closest)} was closest.`);
  return parts.join(' ');
}

export function goalLine(view) {
  if (view.mode === 'teams') return `First to ${WIN_SCORE}`;
  if (view.mode === 'together') return `Card ${Math.min(view.cardsPlayed + (view.phase === 'reveal' ? 0 : 1), TOGETHER_CARDS)} of ${TOGETHER_CARDS}`;
  return '';
}

export function overLines(view) {
  const o = view.over, out = [];
  if (view.mode === 'teams') {
    out.push(o.winner ? `${teamName(view, o.winner)} won, ${view.teams[o.winner].score} to ${view.teams[otherTeam(o.winner)].score}.`
      : `A draw at ${view.teams.A.score} each.`);
  } else {
    out.push(`${o.total} out of ${o.outOf}.`);
    if (o.cards) out.push(ratingFor(o.total, o.outOf));
  }
  if (o.early) out.push('The game was ended early.');
  if (o.mindReader) out.push(`Mind reader of the game: ${nameOf(view, o.mindReader)}, closest to the target most often.`);
  return out;
}
