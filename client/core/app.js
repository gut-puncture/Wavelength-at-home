// The phone's (or big screen's) copy of what the laptop says, and the only way to act on it.
// A look draws app.view and calls app.do(); it holds no game rules of its own.
import { MOVE_SEND_MS } from '/shared/config.js';
import { needle } from '/shared/rules.js';
import { connect } from './net.js';
import { askIfSeat } from './claim.js';

function phoneSecret() {
  const make = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  try {
    let s = localStorage.getItem('tz.phone');
    if (!s) { s = make(); localStorage.setItem('tz.phone', s); }
    return s;
  } catch { return make(); } // storage blocked: the seat can still be taken back by name
}

export function createApp() {
  const role = location.pathname === '/screen' ? 'screen' : 'phone';
  const secret = role === 'phone' ? phoneSecret() : null;
  const listeners = { view: [], markers: [], status: [], fx: [], refused: [] };
  const emit = (name, a, b) => { for (const fn of listeners[name]) fn(a, b); };
  const app = {
    role, view: null, status: 'connecting', info: { name: document.title, url: location.origin },
    markers: new Map(),          // player id -> marker value, live
    geometry: null,              // set by the look: () => ({ cx, cy, r }) of the dial in screen pixels
    marks: {},                   // moments, for the speed check
    on(name, fn) { listeners[name].push(fn); },
    serverNow: () => Date.now() - offset,
    needle: () => needle([...app.markers.values()]),
    me: () => (app.view && app.view.you ? app.view.you.id : null),
  };
  let offset = 0, haveOffset = false, doN = 0;
  let ownSeq = -1, ownValue = null, lastSent = 0, sendTimer = null;
  let held = null, heldTimer = null;
  const waiting = new Map();   // request number -> callback(why)

  function deliver(view) {
    const prev = app.view;
    app.view = view;
    const r = view.round;
    app.markers = new Map(r ? Object.entries(r.markers) : []);
    const me = app.me();
    // My own marker is mine: once I have moved it this round, my copy wins over the laptop's echo.
    if (!r) { ownSeq = -1; ownValue = null; }
    else if (ownSeq !== r.seq) { ownSeq = r.seq; ownValue = me && me in r.markers ? r.markers[me] : null; }
    else if (me && ownValue !== null && view.phase === 'guess') {
      app.markers.set(me, ownValue);
      // The laptop does not have it (it was sent as the Wi-Fi dropped): send it again.
      if (r.markers[me] !== ownValue && !sendTimer && view.you.role === 'guesser') sendTimer = setTimeout(sendMove, MOVE_SEND_MS);
    }
    if (view.phase === 'reveal' && !(prev && prev.phase === 'reveal' && prev.round.seq === r.seq)) {
      app.marks.reveal = Date.now();
      emit('fx', 'reveal', r.result);
    } else if (prev && prev.phase === 'guess' && view.phase === 'bet') emit('fx', 'lock');
    else if (view.phase === 'clue' && view.you && view.you.role === 'giver' && !(prev && prev.phase === 'clue' && prev.round.giver === me)) emit('fx', 'turn');
    emit('view', view);
  }

  function onView(view) {
    const lag = Date.now() - view.now;
    if (!haveOffset || lag < offset) { offset = lag; haveOffset = true; }
    // A reveal is held back until its scheduled instant so every screen in the room starts together.
    const early = view.phase === 'reveal' ? view.round.revealAt - app.serverNow() : 0;
    if (early > 0 || heldTimer) {
      held = view;
      if (!heldTimer) heldTimer = setTimeout(() => { heldTimer = null; const v = held; held = null; deliver(v); }, Math.max(0, early));
      return;
    }
    deliver(view);
  }

  const net = connect({
    hello: () => { haveOffset = false; return { t: 'hello', role, s: secret }; },
    onStatus(s) { app.status = s; emit('status', s); },
    onMessage(text) {
      if (text[0] === 'm') {          // "m3:512,5:120": seats 3 and 5 moved their markers
        const me = app.me();
        for (const part of text.slice(1).split(',')) {
          const i = part.indexOf(':'), id = 'p' + part.slice(0, i);
          if (id !== me) app.markers.set(id, +part.slice(i + 1));
        }
        emit('markers');
        return;
      }
      const msg = JSON.parse(text);
      if (msg.t === 'view') onView(msg);
      else if (msg.t === 'hi') { app.info = { name: msg.name, url: msg.url }; emit('status', app.status); }
      else if (msg.t === 'no') {
        const cb = waiting.get(msg.n);
        waiting.delete(msg.n);
        if (cb) cb(msg.why, msg);
        emit('refused', msg.why);
      }
    },
  });
  app.net = net;

  // Make a move. The laptop decides; the answer arrives as a new view (or a refusal).
  app.do = (move, args) => net.send(JSON.stringify({ t: 'do', m: move, a: args, n: ++doN }));
  // A tap on a button. Ignored for a third of a second after the screen changes or after the
  // last tap, so a double tap cannot press whatever appears under the finger next.
  const TAP_GAP = 350;
  let screenKey = '', quietFrom = 0;
  app.on('view', (v) => {
    const key = v.phase + '/' + (v.you ? v.you.role : '') + '/' + (v.round ? v.round.giver : '');
    if (key !== screenKey) { screenKey = key; quietFrom = performance.now(); }
  });
  app.tapsOpenIn = () => Math.max(0, TAP_GAP - (performance.now() - quietFrom)); // ms until taps count again
  app.tap = (move, args) => {
    if (app.tapsOpenIn() > 0) return false;
    quietFrom = performance.now();
    return app.do(move, args);
  };
  // Join with a name. A name whose seat's phone is away is never taken silently: the laptop
  // refuses with 'seat_away' and the join screen asks "Is that you?" (claim.js); yes joins with claim.
  app.join = (name, onRefused, claim = false) => {
    waiting.set(++doN, (why, msg) => (why === 'seat_away' ? askIfSeat(app, msg.name || name, onRefused) : onRefused && onRefused(why)));
    net.send(JSON.stringify({ t: 'join', name, n: doN, claim }));
  };
  app.hush = () => { quietFrom = performance.now(); }; // new buttons appeared: hold taps off for a moment

  // Move my marker: drawn here at once, sent to the laptop at most every MOVE_SEND_MS.
  app.moveMarker = (v) => {
    const r = app.view && app.view.round;
    if (!r) return;
    ownSeq = r.seq;
    if (v === ownValue) return;
    ownValue = v;
    app.markers.set(app.me(), v);
    emit('markers');
    const wait = MOVE_SEND_MS - (performance.now() - lastSent);
    if (wait <= 0) sendMove();
    else if (!sendTimer) sendTimer = setTimeout(sendMove, wait);
  };
  function sendMove() {
    clearTimeout(sendTimer); sendTimer = null;
    lastSent = performance.now();
    net.send('m' + ownValue);
  }
  return app;
}
