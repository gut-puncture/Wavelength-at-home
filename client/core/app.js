// The phone's (or big screen's) copy of what the laptop says, and the only way to act on it.
// A look draws app.view and calls app.do(); it holds no game rules of its own.
import { MOVE_SEND_MS, MOVE_CLOCK_MOD, MOVE_DIGITS, MOVE_SPEED_UNIT } from '/shared/config.js';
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
  let ownSeq = -1, ownValue = null, nextSend = 0, sendTimer = null;
  let ownStamp = 0, ownSpeed = 0;
  const touches = [];
  let held = null, heldTimer = null;
  const waiting = new Map();   // request number -> callback(why)

  function deliver(view) {
    const prev = app.view;
    app.view = view;
    const r = view.round;
    app.markers = new Map(r ? Object.entries(r.markers) : []);
    const me = app.me();
    if (view.phase !== 'guess' || ownSeq !== r?.seq) {
      touches.length = 0;
      ownSpeed = 0;
      clearTimeout(sendTimer); sendTimer = null;
    }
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
      if (text[0] === 'm') {
        const me = app.me(), samples = [];
        // Each base-32 seat uses its high bit for continuation. The five
        // following digits are the sender's sample, unchanged by the relay.
        for (let i = 1; i < text.length;) {
          let seat = 0, digit;
          do {
            digit = MOVE_DIGITS.indexOf(text[i++]);
            if (digit < 0) return;
            seat = seat * 32 + (digit & 31);
          } while (digit >= 32);
          if (i + 5 > text.length) return;
          let sample = 0;
          for (let j = 0; j < 5; j++) sample = sample * 64 + MOVE_DIGITS.indexOf(text[i++]);
          const id = 'p' + seat;
          if (id === me) continue;
          const value = sample >>> 20, stamp = (sample >>> 10) & 1023;
          const speed = ((sample & 1023) - 512) * MOVE_SPEED_UNIT;
          app.markers.set(id, value);
          samples.push({ id, value, stamp, speed });
        }
        if (samples.length) emit('markers', samples);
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
  // `at` is the moment the finger was there (the touch event's own time), so speed and the stamp are true to the finger.
  app.moveMarker = (v, at) => {
    const r = app.view && app.view.round;
    if (!r) return;
    ownSeq = r.seq;
    const now = at > 0 ? at : performance.now();
    // Two adjacent secants measure speed at their midpoints. Use their
    // difference to advance the latest speed estimate to the current touch.
    while (touches.length && now - touches[0].time > 85) touches.shift();
    const latest = touches[touches.length - 1];
    if (!latest || now - latest.time >= 8) {
      if (touches.length === 4) touches.shift();
      touches.push({ value: v, time: now });
    }
    const first = touches[0], mid = touches[Math.floor((touches.length - 1) / 2)];
    const dt = now - mid.time;
    let speed = dt >= 8 ? (v - mid.value) / dt : 0;
    if (mid !== first && dt >= 8) {
      const before = (mid.value - first.value) / (mid.time - first.time);
      speed += (speed - before) * dt / (now - first.time);
    }
    const quantized = Math.max(-511, Math.min(511, Math.round(speed / MOVE_SPEED_UNIT)));
    const moved = v !== ownValue, stopped = ownSpeed !== 0 && quantized === 0;
    ownSpeed = quantized;
    ownStamp = Math.round(now) % MOVE_CLOCK_MOD;
    if (!moved && !stopped) return;
    if (moved) {
      ownValue = v;
      app.markers.set(app.me(), v);
      emit('markers');
    }
    queueMove();
  };
  app.endMarker = () => {
    touches.length = 0;
    if (!ownSpeed || app.view?.phase !== 'guess') return;
    ownSpeed = 0;
    ownStamp = Math.round(performance.now()) % MOVE_CLOCK_MOD;
    queueMove();
  };
  // At most 30 positions a second, each sent the moment its touch happens when its turn has come: a position
  // that waits for a timer is already old when it leaves. `nextSend` is when the next one may go.
  function queueMove() {
    const wait = nextSend - performance.now();
    if (wait <= 2) sendMove();
    else if (!sendTimer) sendTimer = setTimeout(sendMove, wait);
  }
  function sendMove() {
    clearTimeout(sendTimer); sendTimer = null;
    if (ownValue === null) return;
    const now = performance.now(), gap = Math.max(MOVE_SEND_MS, 1000 / 30);
    nextSend = Math.max(nextSend + gap, now + gap - 2);
    const sample = (ownValue << 20) + (ownStamp << 10) + ownSpeed + 512;
    let packet = 'm!';
    for (let shift = 24; shift >= 0; shift -= 6) packet += MOVE_DIGITS[(sample >>> shift) & 63];
    net.send(packet);
  }
  return app;
}
