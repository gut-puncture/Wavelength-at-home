// The gulmohar look. Draws app.view; holds no game rules. Hooks: docs/PROJECT.md.
import { attachDrag, attachHold, pointAt } from '/core/dial.js';
import { describe, goalLine, ratingFor, reaction, JOIN_ERRORS } from '/core/status.js';
import { BANDS, DIAL_MAX, DEAD_CENTRE, MOVE_CLOCK_MOD } from '/shared/config.js';
import { needle } from '/shared/rules.js';

const ARROW_L = '<svg class="ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7M7 12h13"/></svg>';
const ARROW_R = '<svg class="ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5l7 7-7 7M17 12H4"/></svg>';

const TEMPLATE = `
<header class="bar" data-bar hidden>
  <div class="side" data-side-of="A"><span class="tn" data-team-name="A"></span><b class="num" data-score="A">0</b><span class="yours" hidden>your team</span></div>
  <i class="vs" data-vs>:</i>
  <div class="side" data-side-of="B"><b class="num" data-score="B">0</b><span class="tn" data-team-name="B"></span><span class="yours" hidden>your team</span></div>
  <span class="goal" data-goal-teams hidden></span>
  <div class="solo" data-total-wrap hidden><span class="tn" data-goal></span><span class="tot"><span class="tn" data-total-label>Score</span><b class="num" data-total>0</b></span></div>
</header>
<h1 class="brand" data-brand></h1>
<svg class="tree" data-tree aria-hidden="true"></svg>
<p class="now" data-now aria-live="polite"></p>

<section data-s="join" hidden>
  <form class="join" data-join-form>
    <input data-join-name maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="go" placeholder="Your name" aria-label="Your name">
    <p class="err" data-join-error aria-live="polite"></p>
    <button class="btn" data-join-go>Join</button>
  </form>
</section>

<section data-s="lobby" hidden>
  <div class="lobby">
    <div class="roster" data-roster></div>
    <p class="hint" data-team-hint hidden>Team names stop at 20 letters.</p>
    <div class="tools" data-lobby-tools>
      <button class="link" data-do="shuffle">Shuffle teams</button>
      <label class="switch"><input type="checkbox" data-after><span>After-hours cards for everyone (18+)</span></label>
    </div>
    <button class="btn" data-do="start" data-keep>Start</button>
    <div class="invite"><div class="qr"><img data-qr alt="QR code to join the game"></div><p><span data-invite-how></span><b data-url></b></p></div>
  </div>
</section>

<section data-s="play" hidden>
  <div class="late"><div class="qr"><img data-qr-late alt="QR code to join the game"></div><p>Join at<b data-url-late></b></p></div>
  <div class="dial" data-dial>
    <div class="fronds" data-fronds aria-hidden="true"></div>
    <svg class="under" data-under aria-hidden="true"></svg>
    <svg class="lock" data-lock aria-hidden="true"><path class="tint" data-bet-fill/><path class="side" data-bet-arc="left"/><path class="side" data-bet-arc="right"/><path class="close" data-lock-arc="left" pathLength="1"/><path class="close" data-lock-arc="right" pathLength="1"/></svg>
    <div class="needle" data-needle hidden></div>
    <i class="hub"></i>
    <svg class="stems" data-stems aria-hidden="true"></svg>
    <div data-markers></div>
    <div data-plates></div>
    <div class="fx" data-fx aria-hidden="true"></div>
    <span class="plate probe" aria-hidden="true">Ag</span>
  </div>
  <p class="cap" data-cap></p>
  <div class="ends"><span class="end l" data-card-left></span><span class="end r" data-card-right></span></div>
  <div class="actions" data-actions>
    <button class="btn" data-do="clue_given">I’ve said my clue</button>
    <button class="btn" data-do="skip_turn">Skip this turn</button>
    <button class="btn" data-do="pass">Pass to the next person</button>
    <div class="lockrow">
      <button class="btn pick" data-do="pick" data-side="left" data-keep hidden>${ARROW_L}Left</button>
      <button class="btn hold" data-hold hidden><span data-hold-text>Hold to lock</span><i class="sweep" data-sweep></i></button>
      <button class="btn pick" data-do="pick" data-side="right" data-keep hidden>Right${ARROW_R}</button>
    </div>
    <button class="btn" data-do="reveal_now">Reveal without their bet</button>
    <button class="btn" data-do="next">Next</button>
  </div>
</section>

<section data-s="over" hidden>
  <div class="over" data-over></div>
  <div class="actions">
    <button class="btn" data-do="again">Play again</button>
    <button class="link" data-do="to_lobby">Change teams</button>
  </div>
</section>

<div class="foot">
  <button class="link" data-do="swap_card">Swap card</button>
  <span class="once" data-swapped hidden>Swapped</span>
  <button class="link quiet" data-end hidden><span>Hold to end game</span><i class="fill"></i></button>
  <button class="link" data-do="skip_me">Skip my turn</button>
</div>
<button class="link sound" data-sound hidden>Turn sound on</button>
<div class="overlay" data-endhold hidden><p data-endhold-text></p><i class="fill"></i></div>
<div class="overlay" data-conn hidden><p data-conn-text></p></div>
`;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f1 = (n) => n.toFixed(1);
const NS = 'http://www.w3.org/2000/svg';

function arc(g, from, to, radius = g.r) {
  const a = pointAt(Math.max(0, from), g, radius), b = pointAt(Math.min(DIAL_MAX, to), g, radius);
  return `M${f1(a.x)} ${f1(a.y)}A${f1(radius)} ${f1(radius)} 0 0 1 ${f1(b.x)} ${f1(b.y)}`;
}
// One petal: a slice from the centre whose tip swells a little past the dial's edge.
function petal(g, from, to, r0, r1, swell) {
  from = Math.max(0, from); to = Math.min(DIAL_MAX, to);
  const a = pointAt(from, g, r1), b = pointAt(to, g, r1), c = pointAt(to, g, r0), d = pointAt(from, g, r0), m = pointAt((from + to) / 2, g, r1 + swell * 2);
  return `M${f1(d.x)} ${f1(d.y)}L${f1(a.x)} ${f1(a.y)}Q${f1(m.x)} ${f1(m.y)} ${f1(b.x)} ${f1(b.y)}L${f1(c.x)} ${f1(c.y)}Z`;
}
// The crown of the tree: 21 fronds from the centre, each a rib with paired leaflets. A frond every 5 on the dial.
function crown(g) {
  const N = 20;
  let ribs = '', leaves = '';
  for (let i = 0; i <= N; i++) {
    const v = (i * DIAL_MAX) / N, a = Math.PI * (1 - v / DIAL_MAX), ux = Math.cos(a), uy = -Math.sin(a), tx = -uy, ty = ux;
    const p0 = pointAt(v, g, g.r * 0.2), p1 = pointAt(v, g, g.r * 0.985);
    ribs += `M${f1(p0.x)} ${f1(p0.y)}L${f1(p1.x)} ${f1(p1.y)}`;
    for (let k = 0; k < 8; k++) {
      const rho = g.r * (0.27 + k * 0.095), len = rho * (Math.PI / N) * 0.5, wid = len * 0.36;
      for (const s of [-1, 1]) {
        let dx = ux * 0.5 + s * tx, dy = uy * 0.5 + s * ty; const n = Math.hypot(dx, dy); dx /= n; dy /= n;
        const bx = g.cx + ux * rho, by = g.cy + uy * rho, ex = bx + dx * len, ey = by + dy * len;
        if (ey > g.cy - 1 || by > g.cy - 1) continue; // nothing grows below the ground line
        const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
        leaves += `M${f1(bx)} ${f1(by)}A${f1(len / 2)} ${f1(wid)} ${f1(deg)} 1 1 ${f1(ex)} ${f1(ey)}A${f1(len / 2)} ${f1(wid)} ${f1(deg)} 1 1 ${f1(bx)} ${f1(by)}Z`;
      }
    }
  }
  return `<path class="leaves" d="${leaves}"/><path class="ribs" d="${ribs}"/>`;
}
// The answer: five petals from the centre, the pale one in the middle, a line through it at the exact spot.
function flower(g, target, swellMax, open) {
  let s = `<g class="target${open ? ' open' : ''}" data-target>`;
  for (const b of bands(target)) {
    const chord = ((Math.min(DIAL_MAX, b.to) - Math.max(0, b.from)) / DIAL_MAX) * Math.PI * g.r;
    s += `<path class="band p${b.pts}" d="${petal(g, b.from, b.to, g.r * 0.06, g.r, Math.min(chord * 0.3, swellMax))}"/>`;
  }
  const a = pointAt(target, g, g.r * 0.3), b = pointAt(target, g, g.r * 1.0);
  return s + `<line class="exact" x1="${f1(a.x)}" y1="${f1(a.y)}" x2="${f1(b.x)}" y2="${f1(b.y)}"/></g>`;
}
const ground = (g, pad = 0) => `<line class="baseline" x1="${f1(g.cx - g.r - pad)}" y1="${f1(g.cy)}" x2="${f1(g.cx + g.r + pad)}" y2="${f1(g.cy)}"/>`;
function wedge(g, from, to, r0, r1) {
  from = Math.max(0, from); to = Math.min(DIAL_MAX, to);
  const a = pointAt(from, g, r1), b = pointAt(to, g, r1), c = pointAt(to, g, r0), d = pointAt(from, g, r0);
  return `M${f1(d.x)} ${f1(d.y)}L${f1(a.x)} ${f1(a.y)}A${f1(r1)} ${f1(r1)} 0 0 1 ${f1(b.x)} ${f1(b.y)}L${f1(c.x)} ${f1(c.y)}A${f1(r0)} ${f1(r0)} 0 0 0 ${f1(d.x)} ${f1(d.y)}Z`;
}
// The target: five slices worth 2, 3, 4, 3, 2. Outer pair first, the middle one last.
function bands(target) {
  const [d4, d3, d2] = BANDS.map((b) => b[0]);
  return [
    { from: target - d2, to: target - d3, pts: 2 }, { from: target + d3, to: target + d2, pts: 2 },
    { from: target - d3, to: target - d4, pts: 3 }, { from: target + d4, to: target + d3, pts: 3 },
    { from: target - d4, to: target + d4, pts: 4 },
  ].filter((p) => p.to > 0 && p.from < DIAL_MAX);
}

export function mount(root, app) {
  root.innerHTML = TEMPLATE;
  const screen = app.role === 'screen';
  root.classList.add(screen ? 'screen' : 'phone');
  const $ = (sel) => root.querySelector(sel);
  const $$ = (sel) => [...root.querySelectorAll(sel)];
  const el = {
    now: $('[data-now]'), dial: $('[data-dial]'), under: $('[data-under]'), needle: $('[data-needle]'), lock: $('[data-lock]'),
    cap: $('[data-cap]'), sweep: $('[data-sweep]'), markers: $('[data-markers]'), plates: $('[data-plates]'), stems: $('[data-stems]'), hold: $('[data-hold]'), end: $('[data-end]'),
    roster: $('[data-roster]'), conn: $('[data-conn]'), endhold: $('[data-endhold]'), joinErr: $('[data-join-error]'),
    fronds: $('[data-fronds]'), fx: $('[data-fx]'), joinName: $('[data-join-name]'), after: $('[data-after]'), probe: $('.probe'), betFill: $('[data-bet-fill]'),
    lockArcs: { left: $('[data-lock-arc="left"]'), right: $('[data-lock-arc="right"]') },
    betArcs: { left: $('[data-bet-arc="left"]'), right: $('[data-bet-arc="right"]') },
  };
  const sections = Object.fromEntries($$('[data-s]').map((s) => [s.dataset.s, s]));
  const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  let W = 0, H = 0, M = null, G = null, sizeKey = '', rosterKey = '', underKey = '', lockKey = '', holdKey = 0, bloom = false, targetShown = false, capKey = '', overKey = '', endsKey = '', barKey = '', capN = -1;
  let opening = null, openTimer = 0, last = null; // while the flower opens, the score from before the round stays on show
  const markerEls = new Map(); // player id -> { dot, plate, stem, w, seat }
  const motion = new Map();    // player id -> where a friend's marker is drawn while it glides (app.markers stays the truth)
  let glideFrame = 0;
  const drawnValue = (id, value) => motion.get(id)?.drawn ?? value;
  let more = null;             // the "+N" plate, made when first needed

  // ----- the dial's size on this screen -----
  const sidePad = () => parseFloat(getComputedStyle(root).paddingLeft) || 0;
  function guessers() {
    const v = app.view, r = v && v.round;
    if (!r) return 1;
    return Math.max(1, v.players.filter((p) => p.id !== r.giver && (v.mode !== 'teams' || p.team === r.team)).length);
  }
  function measure(force) {
    const w = el.dial.clientWidth, h = el.dial.clientHeight;
    if (!w || !h) return;
    const n = guessers(), u = innerHeight / 100, plateH = el.probe.offsetHeight;
    const pad = sidePad(); // the crown stands in the same column as the words
    const key = [w, h, n, plateH, pad].join('/');
    if (key === sizeKey && !force) return;
    sizeKey = key; underKey = ''; lockKey = '';
    // rows: how many flags must be able to fly one above another; the dome takes all the room that leaves
    M = screen
      ? { dot: 1.5 * u, mine: 1.5 * u, clear: 3.2 * u, inset: 3 * u, base: 2.2 * u, edge: 1 * u, rows: Math.min(4, Math.max(2, Math.ceil(n / 2) + 1)), plateH, rowH: plateH + 0.4 * u }
      : { dot: 9, mine: 12, clear: 22, inset: pad, base: 15, edge: 8, rows: Math.min(n, h < 300 ? 2 : 3), plateH, rowH: plateH + 3 };
    const hh = h;
    W = w; H = hh;
    const tall = hh - (M.clear + 4 + M.rows * M.rowH) - M.base; // the radius the height allows
    const r = Math.max(48, Math.min((w - 2 * M.inset) / 2, tall));
    G = { cx: w / 2, cy: hh - M.base, r };
    if (screen) root.style.setProperty('--dialw', f1(2 * (Math.max(48, tall) + M.inset) + 1) + 'px'); // the column hugs the dome, so the card ends stand at its feet
    el.dial.style.setProperty('--cx', f1(G.cx) + 'px');
    el.dial.style.setProperty('--cy', f1(G.cy) + 'px');
    el.dial.style.setProperty('--r', f1(G.r) + 'px');
    for (const s of [el.under, el.lock, el.stems]) s.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    for (const m of markerEls.values()) m.w = m.plate.offsetWidth;
    drawFronds(); drawUnder(); drawBlossoms(); drawMarkers();
  }
  app.geometry = () => {
    const b = el.dial.getBoundingClientRect();
    return G ? { cx: b.left + G.cx, cy: b.top + G.cy, r: G.r } : { cx: b.left + b.width / 2, cy: b.bottom, r: b.width / 2 };
  };
  const canDrag = () => !!(app.view && app.view.phase === 'guess' && app.view.you && app.view.you.role === 'guesser');
  let dragging = false, tickIdx = -1, tickAt = 0;
  const mine = () => { const m = markerEls.get(app.me()); return m ? m.dot : null; };
  attachDrag(el.dial, {
    geometry: app.geometry, enabled: canDrag,
    onValue: (v, at) => {
      app.moveMarker(v, at);
      if (!dragging) { dragging = true; const d = mine(); if (d) d.classList.add('held'); lean(); }
      // one tick for each frond the finger crosses
      const idx = Math.round(v / FROND_STEP), t = performance.now();
      if (idx !== tickIdx) { tickIdx = idx; if (t - tickAt > 28) { tickAt = t; buzz(8); } }
    },
    onEnd: () => { app.endMarker(); dragging = false; tickIdx = -1; const d = mine(); if (d) d.classList.remove('held'); lean(); },
  });

  // ----- the crown: 21 fronds, each its own small picture, so one can lean without the rest being drawn again -----
  const FROND_STEP = DIAL_MAX / 20, RINGS = [6, 4, 5, 3], rhoOf = (k) => 0.27 + k * 0.095;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const fronds = []; // { el, bls, a: its angle in degrees, off: how far it leans now, b: its blossoms as drawn }
  function drawFronds() {
    const r = G.r, w = Math.ceil(r * 0.2), mid = w / 2;
    el.dial.style.setProperty('--fw', w + 'px');
    let leaves = '';
    for (let k = 0; k < 8; k++) {
      const rho = r * rhoOf(k), len = rho * (Math.PI / 20) * 0.5, wid = len * 0.36, n = Math.hypot(1, 0.5);
      for (const s of [-1, 1]) {
        const bx = mid, by = r - rho, ex = bx + (s / n) * len, ey = by - (0.5 / n) * len, deg = (Math.atan2(-0.5, s) * 180) / Math.PI;
        leaves += `M${f1(bx)} ${f1(by)}A${f1(len / 2)} ${f1(wid)} ${f1(deg)} 1 1 ${f1(ex)} ${f1(ey)}A${f1(len / 2)} ${f1(wid)} ${f1(deg)} 1 1 ${f1(bx)} ${f1(by)}Z`;
      }
    }
    const rib = `<path class="ribs" d="M${f1(mid)} ${f1(r * 0.8)}L${f1(mid)} ${f1(r * 0.015)}"/>`;
    for (let i = 0; i <= 20; i++) {
      let f = fronds[i];
      if (!f) { f = fronds[i] = { el: document.createElementNS(NS, 'svg'), a: (i / 20 - 0.5) * 180, off: 0, b: '' }; f.el.setAttribute('class', 'frond'); el.fronds.append(f.el); }
      f.el.setAttribute('viewBox', `0 0 ${w} ${f1(r)}`);
      // the two fronds lying on the ground carry no leaflets: nothing grows below the ground line
      f.el.innerHTML = (i % 20 ? `<path class="leaves" d="${leaves}"/>` : '') + rib + '<g></g>';
      f.bls = f.el.lastChild; f.b = '';
      f.el.style.transform = `rotate(${f1(f.a + f.off)}deg)`;
    }
    bloomKey = '';
  }
  // Leaves answer the finger: the fronds beside a marker that is moving lean away from it, and stand back when it rests.
  const LEAN = 4.2, REACH = 2.2 * FROND_STEP; // degrees at most; how far along the dial a marker is felt
  const seen = new Map();
  let leanTimer = 0;
  function lean() {
    if (!fronds.length || calm.matches) return;
    const live = [];
    if (app.view && app.view.phase === 'guess') {
      const me = app.me();
      for (const [id, value] of app.markers) {
        const v = drawnValue(id, value);
        if ((id === me && dragging) || (seen.has(id) && seen.get(id) !== v)) live.push(v);
        seen.set(id, v);
      }
    } else seen.clear();
    for (let i = 1; i < 20; i++) {
      const f = fronds[i], fv = i * FROND_STEP;
      let off = 0;
      for (const v of live) { const d = fv - v, far = Math.abs(d); if (far && far < REACH) off += Math.sign(d) * LEAN * (1 - far / REACH); }
      off = Math.round(Math.max(-LEAN, Math.min(LEAN, off)) * 10) / 10;
      if (off !== f.off) { f.off = off; f.el.style.transform = `rotate(${f1(f.a + off)}deg)`; }
    }
    clearTimeout(leanTimer);
    if (live.length && !glideFrame) leanTimer = setTimeout(lean, 240); // nothing moved for a moment: they stand back (a held finger keeps its own parted)
  }
  // The tree keeps the score: every point is a blossom. Two teams: the left half is the left team's, the right half
  // the right team's, two blossoms a point. One team: the whole crown, one a point.
  let bloomKey = '', bloomWas = null;
  function blossom(x, y, R, cls, delay) {
    let d = '';
    for (let j = 0; j < 5; j++) { const a = (j * 72 - 90) * Math.PI / 180, px = x + Math.cos(a) * R * 0.55, py = y + Math.sin(a) * R * 0.55, q = R * 0.46; d += `M${f1(px - q)} ${f1(py)}a${f1(q)} ${f1(q)} 0 1 0 ${f1(2 * q)} 0a${f1(q)} ${f1(q)} 0 1 0 ${f1(-2 * q)} 0Z`; }
    return `<g class="bl ${cls}"${delay ? ` style="animation-delay:${delay}ms"` : ''}><path class="bp" d="${d}"/><circle class="bc" cx="${f1(x)}" cy="${f1(y)}" r="${f1(R * 0.34)}"/></g>`;
  }
  const spot = (k) => ({ x: Math.ceil(G.r * 0.2) / 2, y: G.r * (1 - rhoOf(k)), R: Math.max(3.4, G.r * 0.027) });
  function drawBlossoms() {
    const view = app.view;
    if (!G || !fronds.length || !view || !view.round) return;
    const teams = view.mode === 'teams', score = (t) => (opening ? opening[t] : t === 'total' ? view.total : view.teams[t].score);
    const sides = teams ? [{ from: 1, n: 9, step: 4, count: 2 * score('A') }, { from: 11, n: 9, step: 4, count: 2 * score('B') }] : [{ from: 1, n: 19, step: 7, count: score('total') }];
    const key = [sizeKey, view.mode, sides.map((s) => s.count)].join('|');
    if (key === bloomKey) return;
    bloomKey = key;
    const before = bloomWas && bloomWas.size === sizeKey && bloomWas.mode === view.mode ? bloomWas.counts : null; // only blossoms just earned open; the rest are simply there
    bloomWas = { size: sizeKey, mode: view.mode, counts: sides.map((s) => s.count) };
    const per = fronds.map(() => '');
    sides.forEach((s, si) => {
      for (let n = 0, fresh = 0; n < Math.min(s.count, s.n * RINGS.length); n++) {
        const at = (n * s.step) % s.n, p = spot(RINGS[(Math.floor(n / s.n) + at) % RINGS.length]);
        const isNew = before && n >= before[si];
        per[s.from + at] += blossom(p.x, p.y, p.R, isNew ? 'new' : '', isNew ? 60 + 70 * fresh++ : 0);
      }
    });
    fronds.forEach((f, i) => { if (f.b !== per[i]) { f.b = per[i]; f.bls.innerHTML = per[i]; } });
  }
  // What falls and what bursts at a reveal. Each piece moves once and is swept away.
  let fxTimer = 0;
  function shed(kind, n, from) {
    el.fx.style.setProperty('--s', f1(Math.max(9, G.r * 0.06)) + 'px');
    for (let j = 0; j < n; j++) {
      const p = from(j), i = document.createElement('i'), side = Math.random() < 0.5 ? -1 : 1;
      i.className = 'fall ' + kind;
      i.style.cssText = `left:${f1(p.x)}px;top:${f1(p.y)}px;--dx:${f1(side * G.r * (0.05 + Math.random() * 0.16))}px;--dy:${f1(G.r * (0.3 + Math.random() * 0.3))}px;--rot:${Math.round(side * (120 + Math.random() * 240))}deg;animation-delay:${j * 45}ms`;
      el.fx.append(i);
    }
  }
  function celebrate(r) {
    if (!G || calm.matches || r.guess === null) return;
    const pts = r.result.points, any = (a, b) => a + Math.random() * (b - a);
    clearTimeout(fxTimer); el.fx.textContent = '';
    if (Math.abs(r.target - r.guess) <= DEAD_CENTRE) { // dead centre: for one second the whole tree is in flower
      for (let i = 1; i < 20; i++) fronds[i].el.insertAdjacentHTML('beforeend', '<g class="burst">' + RINGS.map((k, j) => { const p = spot(k); return blossom(p.x, p.y, p.R * 1.25, 'gold', Math.abs(i - 10) * 22 + j * 40); }).join('') + '</g>');
    }
    if (pts === 4) shed('petal', 6, () => pointAt(r.target + any(-30, 30), G, G.r * any(0.7, 1.02)));
    else if (!pts) shed('leaf', 4, () => pointAt(Math.max(40, Math.min(DIAL_MAX - 40, r.guess + any(-90, 90))), G, G.r * any(0.5, 0.92)));
    fxTimer = setTimeout(() => { el.fx.textContent = ''; for (const f of fronds) for (const b of f.el.querySelectorAll('.burst')) b.remove(); }, 2000);
  }
  // A tick in the hand. Android vibrates. An iPhone has no vibrate, but since iOS 18 it ticks when a switch is flipped.
  let ticker = null;
  function buzz(pattern, times = 1) {
    if (screen) return;
    if (navigator.vibrate) { if (!navigator.userActivation || navigator.userActivation.hasBeenActive) navigator.vibrate(pattern); return; }
    if (!matchMedia('(pointer: coarse)').matches) return;
    if (!ticker) { ticker = document.createElement('label'); ticker.style.display = 'none'; ticker.setAttribute('aria-hidden', 'true'); ticker.innerHTML = '<input type="checkbox" switch tabindex="-1">'; document.body.append(ticker); }
    ticker.click();
    for (let i = 1; i < times; i++) setTimeout(() => ticker.click(), i * 70);
  }
  // The card's two ends: a word is never broken and the lines stay few; the type steps down until both ends fit.
  const lineCount = (e) => { const q = document.createRange(); q.selectNodeContents(e); return new Set([...q.getClientRects()].map((b) => Math.round(b.top))).size; };
  function fitEnds(force) {
    const box = $('.ends'), ends = $$('.end');
    const key = [ends[0].textContent, ends[1].textContent, innerWidth, innerHeight].join('|');
    if (!ends[0].getClientRects().length || (key === endsKey && !force)) return;
    endsKey = key;
    box.classList.remove('brk');
    for (const e of ends) e.style.fontSize = '';
    let size = parseFloat(getComputedStyle(ends[0]).fontSize);
    const min = screen ? Math.ceil(innerHeight * 0.034) : 18;
    const wide = () => ends.some((e) => e.scrollWidth > e.clientWidth + 1) || (!screen && ends[0].offsetWidth + ends[1].offsetWidth + 12 > box.clientWidth);
    const bad = () => wide() || ends.some((e) => lineCount(e) > (e.textContent.length <= 26 ? 2 : 3));
    while (size > min && bad()) { size = Math.max(min, size * 0.94); for (const e of ends) e.style.fontSize = f1(size) + 'px'; }
    if (wide()) box.classList.add('brk'); // one word wider than the phone at the smallest size: only then may it break
  }
  // Team names beside the score. A name with a word too long for its side moves above the numbers.
  function fitBar(force) {
    const view = app.view, bar = $('[data-bar]');
    if (!view || bar.hidden || view.mode !== 'teams') return;
    const key = [view.teams.A.name, view.teams.B.name, String(view.teams.A.score).length + String(view.teams.B.score).length, innerWidth, root.dataset.show].join('|');
    if (key === barKey && !force) return;
    barKey = key;
    const names = $$('[data-team-name]'), wide = () => names.some((n) => n.scrollWidth > n.clientWidth + 1);
    bar.classList.remove('stack', 'brk');
    if (wide()) { bar.classList.add('stack'); if (wide()) bar.classList.add('brk'); }
  }
  // A phone taller than the dial needs: the spare height goes first into larger words, then into even gaps
  // between the groups, so no empty band is left above the dial.
  let spreadKey = '', shownTarget;
  function spread(force) {
    if (screen || !el.dial.clientHeight) return;
    const n = guessers(), w = el.dial.clientWidth, plateH = el.probe.offsetHeight;
    const key = [$('.end.l').textContent, $('.end.r').textContent, innerWidth, innerHeight, n, plateH].join('|');
    if (key === spreadKey && !force) return;
    spreadKey = key;
    const need = (w - 2 * sidePad()) / 2 + 15 + 26 + Math.min(n, 3) * (plateH + 3);
    const set = (grow, air) => { root.style.setProperty('--grow', grow.toFixed(2)); root.style.setProperty('--air', f1(air) + 'px'); fitEnds(true); };
    set(0, 0);
    const grow = Math.max(0, Math.min(1, (el.dial.clientHeight - need) / 120));
    if (!grow) return;
    set(grow, 0);
    set(grow, Math.max(0, (el.dial.clientHeight - need) / 3));
  }
  // The sentence's room is fixed, so the dial never moves when the words change: a long sentence steps its type down instead.
  let nowKey = '';
  function fitNow() {
    if (screen || root.dataset.show !== 'play') { el.now.style.removeProperty('--nowfit'); return; }
    const key = el.now.textContent + '|' + innerWidth + '|' + innerHeight + '|' + root.style.getPropertyValue('--grow');
    if (key === nowKey) return;
    nowKey = key;
    el.now.style.removeProperty('--nowfit');
    const q = document.createRange(); q.selectNodeContents(el.now);
    const cs = getComputedStyle(el.now), room = el.now.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) + 2;
    for (let size = parseFloat(cs.fontSize); size > 16 && q.getBoundingClientRect().height > room;) { size = Math.max(16, size - 1); el.now.style.setProperty('--nowfit', size + 'px'); }
  }
  const refit = (force) => { fitBar(force); fitEnds(force); spread(force); fitNow(); fitRoster(); measure(force); };
  new ResizeObserver(() => refit()).observe(el.dial);
  addEventListener('resize', () => refit());
  if (document.fonts) { document.fonts.ready.then(() => refit(true)); document.fonts.addEventListener('loadingdone', () => refit(true)); }

  // ----- track, ticks, and the target -----
  function drawUnder() {
    const view = app.view;
    if (!G || !view || !view.round) return;
    const target = view.round.target, key = sizeKey + '/' + target;
    if (key === underKey) return;
    underKey = key;
    const g = G;
    let s = ground(g, screen ? M.inset : 0);
    // the clue giver's own flower opens as the turn, or a swapped card, arrives; a resize just redraws it
    const arrives = target !== undefined && target !== shownTarget && !!prev && view.phase === 'clue' && !calm.matches;
    if (target !== undefined) s += flower(g, target, M.clear - M.dot - 3, bloom || arrives);
    bloom = false; targetShown = target !== undefined; shownTarget = target;
    el.under.innerHTML = s;
  }

  // ----- name plates: each rests on the dome beside its marker, or on the plates already there -----
  function pack(list) {
    const g = G, m = M.edge, Rc = g.r + M.clear, PH = M.plateH, gap = M.rowH - PH;
    const dome = (L, R) => { const d = L > g.cx ? L - g.cx : R < g.cx ? g.cx - R : 0; return d >= Rc ? g.cy : g.cy - Math.sqrt(Rc * Rc - d * d); };
    const order = list.slice().sort((a, b) => Math.abs(b.x - g.cx) - Math.abs(a.x - g.cx) || a.x - b.x || a.seat - b.seat);
    const rest = new Set(order), placed = [];
    const covers = (L, R, it) => { for (const o of rest) if (o !== it && o.x > L + 1 && o.x < R - 1) return true; return false; };
    const clampL = (L, w) => Math.max(m, Math.min(W - m - w, L));
    // A pole runs from its marker to its plate. It never crosses another pole, another plate or another marker.
    const side = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const cross = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
    const near = (q, a, b) => { const vx = b.x - a.x, vy = b.y - a.y, t = Math.max(0, Math.min(1, ((q.x - a.x) * vx + (q.y - a.y) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(q.x - a.x - vx * t, q.y - a.y - vy * t); };
    const through = (a, b, L, T, R, B) => { // does the line a-b pass inside this box
      for (let k = 0; k <= 16; k++) { const x = a.x + (b.x - a.x) * k / 16, y = a.y + (b.y - a.y) * k / 16; if (x > L && x < R && y > T && y < B) return true; }
      return false;
    };
    const lean = 2.4 * M.dot;
    function options(it, level) {
      const out = [], w = it.w, left = it.x <= g.cx;
      // a pole stands straight; it leans away only when no straight one is clean
      const tries = level < 2 ? (left ? [it.x - w, it.x, it.x - w / 2] : [it.x, it.x - w, it.x - w / 2]) : (left ? [it.x - w - lean, it.x + lean] : [it.x + lean, it.x - w - lean]);
      for (const L0 of tries) {
        const L = clampL(L0, w), R = L + w;
        let b = dome(L, R) - gap;
        for (const p of placed) if (L < p.L + p.w + gap && p.L < R + gap) b = Math.min(b, p.T - gap);
        out.push({ L, T: b - PH, sx: Math.max(L, Math.min(R, it.x)) });
      }
      return out.filter((o) => {
        if (level === 0 && covers(o.L, o.L + w, it)) return false;
        const a = { x: it.x, y: it.y - it.dot }, b = { x: o.sx, y: o.T + PH };
        for (const q of list) if ((q.x !== it.x || q.y !== it.y) && near({ x: q.px, y: q.py }, a, b) < q.dot + 0.45 * M.dot) return false;
        for (const p of placed) {
          const mine = p.x === it.x && p.y === it.y ? -1 : 3;
          if (through(p.a, p.b, o.L - mine, o.T - mine, o.L + w + mine, o.T + PH + mine)) return false; // my plate across an earlier pole
          const own = p.x === it.x && p.y === it.y, pad = own ? -1 : 3;                        // flags on one shared pole touch it; any other plate keeps clear
          if (through(a, b, p.L - pad, p.T - pad, p.L + p.w + pad, p.T + PH + pad)) return false; // my pole through an earlier plate
          if (!own && cross(a, b, p.a, p.b)) return false;
        }
        return true;
      });
    }
    const best = (opts) => opts.reduce((a, o) => (!a || o.T > a.T + 0.5 ? o : a), null);
    while (rest.size) {
      let pick = null;
      for (let level = 0; level < 3 && !pick; level++) for (const it of order) { if (!rest.has(it)) continue; const o = best(options(it, level)); if (o) { pick = { it, o }; break; } }
      if (!pick) { const it = order.find((x) => rest.has(x)); rest.delete(it); placed.push({ id: it.id, L: 0, T: -1e4, w: 0, sx: it.x, x: it.x, y: it.y, dot: it.dot, a: { x: it.x, y: it.y }, b: { x: it.x, y: it.y } }); continue; } // no clean place: this name joins the count
      const { it, o } = pick;
      rest.delete(it);
      placed.push({ id: it.id, L: o.L, T: o.T, w: it.w, sx: o.sx, x: it.x, y: it.y, dot: it.dot, a: { x: it.x, y: it.y - it.dot }, b: { x: o.sx, y: o.T + PH } });
    }
    return placed;
  }

  function drawMarkers() {
    const view = app.view;
    if (!G || !view || !view.round) return;
    const g = G, me = app.me();
    const closest = view.phase === 'reveal' && !opening ? view.round.result.closest : null;
    if (app.markers.size !== capN) { capN = app.markers.size; setCap(); }
    for (const [id, m] of markerEls) if (!app.markers.has(id)) { m.dot.remove(); m.plate.remove(); m.stem.remove(); markerEls.delete(id); }
    const list = [];
    for (const [id, v] of app.markers) {
      let m = markerEls.get(id);
      if (!m) {
        const dot = document.createElement('div');
        dot.className = 'marker' + (id === me ? ' mine' : '');
        dot.dataset.marker = id;
        const plate = document.createElement('span');
        plate.className = 'plate' + (id === me ? ' mine' : '');
        const p = view.players.find((q) => q.id === id);
        const name = id === me ? 'You' : p ? p.name : '?';
        plate.textContent = name;
        const stem = document.createElementNS(NS, 'line');
        el.markers.append(dot); el.plates.append(plate); el.stems.append(stem);
        m = { dot, plate, stem, name, w: plate.offsetWidth, seat: p ? p.seat : 99 };
        markerEls.set(id, m);
      }
      m.dot.classList.toggle('closest', id === closest);
      m.plate.classList.toggle('closest', id === closest);
      const label = m.name + (id === closest && app.markers.size > 1 ? ' · closest' : '');
      if (m.plate.textContent !== label) { m.plate.textContent = label; m.w = m.plate.offsetWidth; }
      list.push({ id, v: drawnValue(id, v), w: m.w, seat: m.seat, dot: id === me ? M.mine : M.dot, el: m.dot });
    }
    // markers on one spot stand in a row towards the centre, so each one stays countable; mine keeps the edge
    const stood = [], maxK = Math.min(4, Math.floor((g.r * 0.55) / (2.3 * M.dot)));
    for (const it of list.slice().sort((a, b) => (b.id === me) - (a.id === me) || a.v - b.v || a.seat - b.seat)) {
      for (let k = 0; ; k++) {
        const p = pointAt(it.v, g, g.r - k * 2.3 * M.dot);
        if (k < maxK && stood.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 2.2 * M.dot)) continue;
        markerEls.get(it.id).value = it.v;
        stood.push(p); it.x = it.px = p.x; it.y = it.py = p.y;
        it.el.style.transform = `translate(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px)`;
        break;
      }
    }
    // markers standing on one spot share one pole, from the highest of them
    list.sort((a, b) => a.x - b.x || a.seat - b.seat);
    for (let i = 0; i < list.length;) {
      let j = i; while (j + 1 < list.length && list[j + 1].x - list[j].x < M.dot * 1.4) j++;
      const group = list.slice(i, j + 1), x = group.reduce((t, s) => t + s.x, 0) / group.length, y = Math.min(...group.map((s) => s.y));
      for (const s of group) { s.x = x; s.y = y; }
      i = j + 1;
    }
    const spots = pack(list);
    let hidden = 0, top = null;
    for (const s of spots) {
      const m = markerEls.get(s.id), off = s.T < 0;
      if (off) hidden += 1; else if (!top || s.T < top.T) top = s;
      m.plate.style.visibility = off ? 'hidden' : '';
      m.plate.style.transform = `translate(${f1(s.L)}px,${f1(Math.max(0, s.T))}px)`;
      const y1 = s.y - s.dot, y2 = s.T + M.plateH;
      const show = !off && y1 - y2 > 2;
      m.stem.style.display = show ? '' : 'none';
      if (show) { m.stem.setAttribute('x1', f1(s.x)); m.stem.setAttribute('y1', f1(y1)); m.stem.setAttribute('x2', f1(s.sx)); m.stem.setAttribute('y2', f1(y2 - 1)); }
    }
    if (hidden && top) { // more names than the room above the dial holds: the top plate becomes a count
      if (!more) { more = document.createElement('span'); more.className = 'plate more'; el.plates.append(more); }
      markerEls.get(top.id).plate.style.visibility = 'hidden';
      setText(more, `+${hidden + 1} more`);
      more.hidden = false;
      const mw = more.offsetWidth, L = Math.max(M.edge, Math.min(W - M.edge - mw, top.L));
      let count = hidden + 1;
      for (const s of spots) { // a wider count takes in any name it would cover
        if (s === top || s.T < 0 || s.L >= L + mw + 2 || s.L + s.w <= L - 2 || s.T >= top.T + M.plateH + 2 || s.T + M.plateH <= top.T - 2) continue;
        markerEls.get(s.id).plate.style.visibility = 'hidden'; markerEls.get(s.id).stem.style.display = 'none'; count += 1;
      }
      setText(more, `+${count} more`);
      more.style.transform = `translate(${f1(L)}px,${f1(top.T)}px)`;
    } else if (more) more.hidden = true;

    // the needle rests among the markers as they are drawn
    const n = view.round.guess ?? needle(Array.from(app.markers, ([id, v]) => drawnValue(id, v)));
    el.needle.hidden = n === null;
    if (n !== null) el.needle.style.transform = `translateX(-50%) rotate(${((n / DIAL_MAX - 0.5) * 180).toFixed(2)}deg)`;
    drawLock(n);
  }

  // ----- a friend's marker between messages -----
  // Each message says where a finger was, when (by that phone's clock) and how fast it was going. The marker
  // is drawn where the finger was a fixed moment ago: the shortest trip any message has made lately, plus half
  // of how much longer trips usually take (25 ms at most), so almost no delay is added. A message that took
  // longer leaves a gap, and the marker carries on through it at the finger's own speed. Whatever it got wrong
  // is eased out when the next message lands, never jumped. The numbers were set with checks/perf-net.js.
  const CARRY = 30, CARRY_MAX = 80, EASE = 30; // ms carried at full speed; the most ever carried; how fast a miss is eased out
  const shownAge = (m, now) => now - m.low - m.wait - m.sent; // how far past this message the shown moment is
  function placeAt(m, now) {
    const dt = Math.max(-60, shownAge(m, now));
    const t = dt <= CARRY ? dt : CARRY + (CARRY_MAX - CARRY) * (1 - Math.exp(-(dt - CARRY) / (CARRY_MAX - CARRY)));
    const quiet = Math.max(0, Math.min(1, (dt - 250) / 250)); // no word for a quarter second: drift back to the last real place
    const travel = (m.speed + 0.5 * m.accel * t) * t * (1 - quiet * quiet * (3 - 2 * quiet));
    return Math.max(0, Math.min(DIAL_MAX, m.value + travel));
  }
  function receiveMarkers(samples) {
    if (!samples) { drawMarkers(); lean(); return; } // my own marker: drawn inside the touch itself
    if (calm.matches || document.hidden || app.view?.phase !== 'guess' || root.dataset.show !== 'play') { stopGlide(); drawMarkers(); lean(); return; }
    const now = performance.now();
    for (const { id, value, stamp, speed } of samples) {
      const prev = motion.get(id), fresh = !prev || now - prev.arrival > 600;
      const sent = fresh ? now : prev.sent + (stamp - prev.stamp + MOVE_CLOCK_MOD) % MOVE_CLOCK_MOD;
      const gap = fresh ? 0 : sent - prev.sent, n = fresh ? 0 : prev.n + 1;
      const low = fresh ? 0 : Math.min(now - sent, prev.low + (now - prev.arrival) * 0.002); // the shortest trip, forgotten slowly
      const late = fresh ? 0 : prev.late + (now - sent - low - prev.late) * Math.max(0.01, 1 / n); // how much longer a trip usually takes
      const m = {
        value, stamp, speed, sent, arrival: now, low, late, n, wait: Math.min(25, late / 2),
        accel: gap >= 10 && gap <= 120 ? Math.max(-0.04, Math.min(0.04, (speed - prev.speed) / gap)) : 0,
        drawn: prev ? prev.drawn : markerEls.get(id)?.value ?? value, frameAt: prev && glideFrame ? prev.frameAt : now, miss: 0,
      };
      if (speed === 0 && Math.abs(value - m.drawn) > 30) m.drawn = value; // a tap somewhere else: the finger jumped, so the marker does
      m.miss = m.drawn - placeAt(m, now);
      motion.set(id, m);
    }
    if (markerEls.size !== app.markers.size) drawMarkers();
    if (!glideFrame) glideFrame = requestAnimationFrame(glide);
  }

  function glide() {
    const now = performance.now();
    let active = false;
    for (const [id, m] of motion) {
      const dt = Math.max(1, Math.min(34, now - m.frameAt)), since = now - m.arrival;
      m.frameAt = now;
      const place = placeAt(m, now), age = shownAge(m, now), settled = m.speed === 0 || age > 500;
      let target = place + m.miss * Math.exp(-since / EASE);
      if (settled && Math.abs(target - m.value) < 0.3) target = m.value; // at rest it stands exactly on its true place
      // no leaps: one frame moves at most one and a half times what the finger does, and a little
      const step = target - m.drawn;
      const most = 1.5 * Math.abs(m.speed + m.accel * Math.min(CARRY, Math.max(0, age))) * dt + 5 + Math.abs(step) / 5; // a wide gap still closes in a few frames
      m.drawn = Math.abs(step) <= most ? target : m.drawn + Math.sign(step) * most;
      active ||= m.drawn !== m.value || !settled;
    }
    glideFrame = active ? requestAnimationFrame(glide) : 0;
    drawMarkers(); // dots, names and their lines together, so the picture is whole in every frame
    lean();
  }

  function stopGlide() {
    cancelAnimationFrame(glideFrame);
    glideFrame = 0;
    motion.clear();
  }

  // The lock closes in on the needle from both ends of the dial, on every screen at once.
  function drawLock(n) {
    const view = app.view, g = G, r = view.round;
    const hold = view.hold, bet = r.bet ? r.bet.side : null;
    const key = [sizeKey, n, hold ? hold.kind + hold.startAt : '', bet, view.phase].join('/');
    if (key === lockKey) return;
    lockKey = key;
    for (const side of ['left', 'right']) {
      const d = n === null ? '' : side === 'left' ? arc(g, 0, n) : arc(g, n, DIAL_MAX);
      el.betArcs[side].setAttribute('d', d);
      el.betArcs[side].classList.toggle('on', bet === side && view.phase !== 'guess' && view.phase !== 'clue');
      const p = el.lockArcs[side];
      p.setAttribute('d', n === null ? '' : side === 'left' ? d : (() => { const a = pointAt(DIAL_MAX, g), b = pointAt(n, g); return `M${f1(a.x)} ${f1(a.y)}A${f1(g.r)} ${f1(g.r)} 0 0 0 ${f1(b.x)} ${f1(b.y)}`; })());
      const on = !!hold && n !== null && (hold.kind === 'guess' || bet === side);
      if (on && hold.startAt !== holdKey) {
        p.style.animation = 'none'; void p.getBoundingClientRect();
        p.style.animation = `closein ${hold.endAt - hold.startAt}ms linear ${Math.min(0, hold.startAt - app.serverNow())}ms both`;
      }
      if (!on) p.style.animation = 'none';
      p.classList.toggle('on', on);
    }
    // the bet: the side they did not pick goes dark
    const dark = bet && n !== null && view.phase === 'bet' ? wedge(g, bet === 'left' ? n : 0, bet === 'left' ? DIAL_MAX : n, 0, g.r + 2) : '';
    if (el.betFill.getAttribute('d') !== dark) { // the side not picked goes dark, quickly but not at a cut
      el.betFill.setAttribute('d', dark);
      if (dark) { el.betFill.classList.remove('in'); void el.betFill.getBoundingClientRect(); el.betFill.classList.add('in'); }
    }
    holdKey = hold ? hold.startAt : 0;
    el.dial.classList.toggle('locked', r.guess !== null);
  }

  // ----- buttons -----
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (!b || b.disabled) return;
    const args = b.dataset.id ? { id: b.dataset.id } : b.dataset.side ? { side: b.dataset.side } : undefined;
    if (app.tap(b.dataset.do, args) !== false) buzz(10); // every button answers in the hand
  });
  // A hold let go within half a second was a tap: the button says so at once, and shakes its head.
  let downAt = 0;
  function tapped(btn) {
    if (performance.now() - downAt > 500) return;
    btn.classList.remove('nudge'); void btn.offsetWidth; btn.classList.add('nudge');
    clearTimeout(btn.hintTimer);
    btn.hintTimer = setTimeout(() => { btn.classList.remove('nudge'); render(); }, 1800);
    render();
  }
  attachHold(el.hold, { enabled: () => !!(app.view && app.view.can.hold), down: () => { downAt = performance.now(); app.do('hold'); }, up: () => { app.do('release'); tapped(el.hold); } });
  attachHold(el.end, { enabled: () => !!(app.view && app.view.can.end_hold), down: () => { downAt = performance.now(); app.do('end_hold'); }, up: () => { app.do('end_release'); tapped(el.end); } });
  el.endhold.addEventListener('click', () => app.do('end_cancel'));
  el.after.addEventListener('change', () => app.do('after_hours', { on: el.after.checked }));
  root.addEventListener('change', (e) => {
    const t = e.target.closest('[data-team-input]');
    if (t) app.do('team_name', { team: t.dataset.teamInput, name: t.value });
  });
  // A name box stops at its limit as you type, and says so, so nothing is cut later without a word.
  const teamHint = $('[data-team-hint]');
  root.addEventListener('input', (e) => {
    if (e.target === el.joinName) setText(el.joinErr, el.joinName.value.length >= el.joinName.maxLength ? `Names stop at ${el.joinName.maxLength} letters.` : '');
    else if (e.target.matches('[data-team-input]')) teamHint.hidden = e.target.value.length < e.target.maxLength;
  });
  root.addEventListener('focusout', (e) => { if (e.target.matches && e.target.matches('[data-team-input]')) teamHint.hidden = true; });
  $('[data-join-form]').addEventListener('submit', (e) => {
    e.preventDefault();
    setText(el.joinErr, '');
    app.join(el.joinName.value, (why) => setText(el.joinErr, JOIN_ERRORS[why] || 'That did not work. Try again.'));
  });

  // ----- sound (big screen, after one click) and vibration (phones) -----
  let sound = null, prev = null, ring = null, party = false, rosterIds = null;
  const soundBtn = $('[data-sound]');
  soundBtn.addEventListener('click', async () => {
    const { createSound } = await import('./sound.js');
    sound = createSound(); soundBtn.hidden = true; sound.hello();
  });
  app.on('fx', (name, data) => {
    if (name === 'reveal' && !targetShown) {
      bloom = true; underKey = '';
      // nothing about the result shows until the flower has opened: not the score, not the points, not the bet
      if (last && !matchMedia('(prefers-reduced-motion: reduce)').matches && document.visibilityState === 'visible') {
        opening = last;
        clearTimeout(openTimer); openTimer = setTimeout(opened, 700);
      }
    }
    if (screen) {
      const r = app.view.round, play = () => sound.reveal(data.points, data.betWon, r.guess !== null && Math.abs(r.target - r.guess) <= DEAD_CENTRE);
      if (sound && name === 'reveal') { if (opening) ring = play; else play(); }
    } else if (name === 'reveal') buzz([50, 40, 90], 2);
    else if (name === 'turn') buzz(200, 2);
    else buzz(40);
    if (name === 'reveal' && !opening) party = true; // this screen already showed the flower (the clue giver): no wait
    if (name === 'lock' && !calm.matches) { el.dial.classList.remove('thunk'); void el.dial.offsetWidth; el.dial.classList.add('thunk'); } // the needle lands
  });
  function opened() {
    if (!opening) return;
    opening = null; clearTimeout(openTimer);
    if (ring) { ring(); ring = null; }
    const rose = $$('.num[data-was]');
    render();
    for (const n of rose) { n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); } // the new score lands
    if (app.view && app.view.phase === 'reveal') celebrate(app.view.round);
  }
  el.under.addEventListener('animationend', (e) => { if (e.animationName === 'show') opened(); });
  function soundFor(view) {
    if (!sound) return;
    const was = prev || {};
    if (view.players.length > (was.players || 0) && was.players !== undefined) sound.join(view.players.length);
    if ((was.phase === 'guess' && (view.phase === 'bet' || view.phase === 'reveal')) || (was.phase === 'bet' && view.phase === 'reveal')) sound.lock();
    if (view.phase === 'over' && was.phase !== 'over' && was.phase) sound.over();
  }

  // ----- drawing a view -----
  function renderRoster(view) {
    const noSeat = screen || !view.you, me = app.me();
    const online = view.players.filter((p) => p.online).length;
    const teams = online >= 4 || view.mode === 'teams';
    const key = JSON.stringify([view.players, view.teams, teams, noSeat, me]);
    if (key === rosterKey) return;
    rosterKey = key;
    const here = new Set(view.players.map((p) => p.id));
    queueMicrotask(() => { rosterIds = here; }); // whoever is not in this set next time has just arrived
    const person = (p) => {
      const cls = (p.id === me ? ' me' : '') + (p.online ? '' : ' away') + (rosterIds && !rosterIds.has(p.id) ? ' new' : '');
      const label = `<i class="pd"></i><span class="nm">${esc(p.name)}</span>${p.online ? '' : '<em>away</em>'}`;
      if (noSeat) return `<li class="who${cls}">${label}</li>`;
      const main = teams ? `<button class="who${cls}" data-do="move_player" data-id="${p.id}" data-keep>${label}</button>` : `<span class="who${cls}">${label}</span>`;
      const remove = p.online ? '' : `<button class="link" data-do="remove" data-id="${p.id}" data-keep aria-label="Remove ${esc(p.name)}">Remove</button>`;
      return `<li${p.online ? '' : ' class="wide"'}>${main}${remove}</li>`;
    };
    if (!teams) {
      el.roster.className = 'roster one';
      el.roster.innerHTML = `<div class="team"><h3>${view.players.length ? 'Here so far' : 'Nobody yet'}</h3><ul>${view.players.map(person).join('')}</ul></div>`;
      fitRoster();
      return;
    }
    const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.teamInput : null;
    const typed = focused ? document.activeElement.value : null;
    el.roster.className = 'roster two';
    el.roster.innerHTML = ['A', 'B'].map((t) => {
      const head = noSeat ? `<h3>${esc(view.teams[t].name)}</h3>`
        : `<input data-team-input="${t}" maxlength="20" value="${esc(view.teams[t].name)}" aria-label="Team name" autocomplete="off" enterkeyhint="done">`;
      return `<div class="team">${head}<ul>${view.players.filter((p) => p.team === t).map(person).join('')}</ul></div>`;
    }).join('');
    if (focused) { const again = $(`[data-team-input="${focused}"]`); if (again) { again.value = typed; again.focus(); } }
    fitRoster();
  }
  // Two names to a row, unless one of them would not fit whole: then that team lists one name to a row.
  function fitRoster() {
    for (const ul of $$('.roster ul')) { ul.classList.remove('one'); if ([...ul.querySelectorAll('.nm')].some((n) => n.scrollWidth > n.clientWidth + 1)) ul.classList.add('one'); }
  }

  // The small line under the dial: what the picture means now, or what the round paid.
  function capHTML(view) {
    const r = view.round, teams = view.mode === 'teams';
    if (view.phase === 'reveal') {
      if (opening) return '';
      // the needle is what scores: the points are named after the petal it landed on
      const res = r.result, other = r.team === 'A' ? 'B' : 'A', pts = res.points || 0;
      const say = reaction(view);
      let h = `<span class="won${r.bet ? ' two' : ''}"><b class="num">${pts ? '+' + pts : '0'}</b><span class="what"><span>${pts ? (teams ? 'for ' + esc(view.teams[r.team].name) : 'for everyone') : 'The needle missed'}</span>${say ? `<em class="say">${esc(say)}</em>` : ''}</span></span>`;
      if (r.bet) h += `<span class="bet">${esc(view.teams[other].name)} bet ${r.bet.side} and ${res.betWon ? 'scored 1' : 'missed'}.</span>`;
      return h;
    }
    if (r.target !== undefined) return '<span class="key"><i class="sw p4"></i>4<i class="sw p3"></i>3<i class="sw p2"></i>2 points. Aim at the line.</span>';
    if (view.phase === 'guess') {
      const n = app.markers.size;
      return !n ? '' : n === 1 ? 'One marker so far: the needle sits on it'
        : n === 2 ? 'The needle sits halfway between the two markers'
          : n % 2 ? 'The needle sits on the middle marker' : 'The needle sits halfway between the two middle markers';
    }
    if (view.phase === 'bet') return 'Guess locked';
    return '';
  }
  function setCap() {
    const view = app.view;
    if (!view || !view.round) return;
    const cap = capHTML(view);
    if (cap !== capKey) { capKey = cap; el.cap.innerHTML = cap; }
  }
  function overHTML(view) {
    const o = view.over, name = (id) => { const p = view.players.find((q) => q.id === id); return p ? p.name : 'someone'; };
    let h = view.mode === 'teams' ? `<h2>${o.winner ? esc(view.teams[o.winner].name) + ' won' : 'A draw'}</h2>`
      : `<h2>${esc(o.cards ? ratingFor(o.total, o.outOf) : 'No cards played.')}</h2>`;
    if (o.mindReader) h += `<p>Mind reader: <b>${esc(name(o.mindReader))}</b>, closest most often.</p>`;
    if (o.early) h += '<p class="minor">Ended early.</p>';
    return h;
  }
  // The tree away from the dial. Joining: one small blossom for everyone already in, so you see the room fill.
  // The end: the whole tree in flower, opening one flower after another when the game has just ended.
  let treeKey = '', treeN = -1, treeFull = null;
  function drawTree() {
    const t = $('[data-tree]'), w = t.clientWidth, h = t.clientHeight, view = app.view;
    const full = root.dataset.show === 'over', n = full || !view ? 0 : view.players.length;
    if (!w || !h || treeKey === [w, h, full, n].join('/')) return;
    const sameSize = treeKey.startsWith(w + '/' + h + '/');
    treeKey = [w, h, full, n].join('/');
    const r = Math.max(40, Math.min(w / 2 - 14, h - 16)), g = { cx: w / 2, cy: h - 2, r };
    t.setAttribute('viewBox', `0 0 ${w} ${h}`);
    t.style.setProperty('--cx', f1(g.cx) + 'px'); t.style.setProperty('--cy', f1(g.cy) + 'px');
    const opens = full && treeFull === false && !calm.matches;
    let s = ground(g) + crown(g) + (full ? [500, 295, 705, 90, 910] : [655]).map((v, i) => `<g style="--d:${i * 70}ms">${flower(g, v, 8, opens)}</g>`).join('');
    for (let k = 0; k < Math.min(n, 12); k++) { // who is here: around the crown, away from the one flower
      const p = pointAt([150, 450, 300, 50, 500, 250, 400, 100, 350, 200, 850, 950][k], g, g.r * rhoOf(RINGS[k % 4]));
      s += blossom(p.x, p.y, Math.max(4.5, g.r * 0.04), sameSize && treeN >= 0 && k >= treeN ? 'new' : '', 0);
    }
    t.innerHTML = s;
    treeN = n; treeFull = full;
  }
  new ResizeObserver(drawTree).observe($('[data-tree]'));

  function render() {
    const view = app.view;
    if (!view) return;
    const you = view.you, can = view.can, r = view.round;
    root.dataset.phase = view.phase;
    root.dataset.role = you ? (you.role || 'player') : screen ? 'screen' : 'new';
    root.dataset.rev = view.rev;
    root.dataset.mode = view.mode || '';
    setText($('[data-brand]'), app.info.name);
    const now = describe(view, app);
    setText(el.now, now.text);
    el.now.classList.toggle('waiting', now.waiting);
    nowKey = '';

    const which = !you && !screen ? 'join' : view.phase === 'lobby' ? 'lobby' : view.phase === 'over' ? 'over' : 'play';
    for (const [name, s] of Object.entries(sections)) s.hidden = name !== which;
    root.dataset.show = which;

    const teams = view.mode === 'teams', playing = which === 'play' || which === 'over';
    $('[data-bar]').hidden = !playing;
    const acting = r && which === 'play' ? (view.phase === 'reveal' ? null : view.phase === 'bet' ? (r.team === 'A' ? 'B' : 'A') : r.team) : null;
    for (const s of $$('[data-side-of]')) {
      const t = s.dataset.sideOf;
      s.hidden = !teams;
      s.classList.toggle('mine', !!you && you.team === t);
      s.querySelector('.yours').hidden = !(you && you.team === t);
      s.classList.toggle('rest', acting ? acting !== t : !!(view.over && view.over.winner && view.over.winner !== t));
    }
    $('[data-total-wrap]').hidden = !(view.mode === 'together' && playing);
    if (opening && !(which === 'play' && view.phase === 'reveal')) { opening = null; ring = null; clearTimeout(openTimer); }
    root.toggleAttribute('data-opening', !!opening);
    const was = (node, v) => { if (opening && String(opening[v]) !== node.textContent) node.dataset.was = opening[v]; else delete node.dataset.was; };
    for (const t of ['A', 'B']) { setText($(`[data-team-name="${t}"]`), view.teams[t].name); setText($(`[data-score="${t}"]`), String(view.teams[t].score)); was($(`[data-score="${t}"]`), t); }
    setText($('[data-total]'), String(view.total)); was($('[data-total]'), 'total');
    if (!opening) last = { A: view.teams.A.score, B: view.teams.B.score, total: view.total };
    setText($('[data-goal]'), which === 'play' ? goalLine(view) : which === 'over' && view.over ? 'out of ' + view.over.outOf : '');
    const goal = $('[data-goal-teams]'), goalText = teams && which === 'play' ? (r.lastTurn && view.phase !== 'reveal' ? 'Last turn' : goalLine(view)) : '';
    setText(goal, goalText); goal.hidden = !goalText;
    fitBar();
    el.end.hidden = !(can.end_hold || (view.endHold && you && view.endHold.by === you.id));

    for (const b of $$('[data-do]')) if (!('keep' in b.dataset)) b.hidden = !can[b.dataset.do];

    if (which === 'lobby') {
      renderRoster(view);
      const start = $('[data-do="start"]');
      start.hidden = screen; start.disabled = !can.start;
      $('[data-lobby-tools]').hidden = screen;
      $('[data-do="shuffle"]').hidden = screen || view.players.filter((p) => p.online).length < 4;
      el.after.checked = view.afterHours;
      const qr = $('[data-qr]');
      if (!qr.getAttribute('src')) qr.src = '/qr.svg';
      setText($('[data-url]'), app.info.url.replace(/^https?:\/\//, ''));
      setText($('[data-invite-how]'), screen ? 'or open' : 'Scan to join, or open');
    }

    if (which === 'play') {
      const L = r.card.left, R = r.card.right, len = Math.max(L.length, R.length);
      const ends = $('.ends'), dealt = !!prev && ($('[data-card-left]').textContent !== L || $('[data-card-right]').textContent !== R);
      setText($('[data-card-left]'), L);
      setText($('[data-card-right]'), R);
      if (dealt && !calm.matches) { ends.classList.remove('deal'); void ends.offsetWidth; ends.classList.add('deal'); } // a new card arrives; it does not just change
      $('.ends').dataset.len = len <= 11 ? 's' : len <= 26 ? 'm' : 'l';
      setCap();
      fitEnds(); spread(); fitNow();
      el.dial.dataset.hit = view.phase === 'reveal' && !opening ? String(r.result.points || 0) : '';
      $('[data-swapped]').hidden = !(you && you.role === 'giver' && view.phase === 'clue' && r.swapped);
      if (screen) {
        const qr = $('[data-qr-late]');
        if (!qr.getAttribute('src')) qr.src = '/qr.svg';
        const url = esc(app.info.url.replace(/^https?:\/\//, '')).replace(/([.:])/g, '$1<wbr>'), at = $('[data-url-late]');
        if (at.innerHTML !== url) at.innerHTML = url;
      }
      $('[data-do="next"]').textContent = view.phase === 'reveal' && r.result.final ? 'See the result' : 'Next';
      for (const b of $$('[data-side]')) { b.hidden = !can.pick; b.classList.toggle('on', !!r.bet && r.bet.side === b.dataset.side); }
      const holding = !!(view.hold && you && view.hold.by.includes(you.id));
      el.hold.hidden = !(can.hold || holding);
      const label = view.hold ? 'Locking…' : el.hold.classList.contains('nudge') ? 'Hold, don’t tap' : can.pick ? 'Hold to lock' : view.phase === 'bet' ? 'Hold to lock the bet' : 'Hold to lock the guess';
      setText($('[data-hold-text]'), label);
      el.sweep.dataset.label = label;
      const hk = view.hold && !el.hold.hidden ? String(view.hold.startAt) : '';
      if (hk !== el.sweep.dataset.k) {
        el.sweep.dataset.k = hk;
        el.sweep.style.animation = 'none';
        if (hk) { void el.sweep.offsetWidth; el.sweep.style.animation = `sweep ${view.hold.endAt - view.hold.startAt}ms linear ${Math.min(0, view.hold.startAt - app.serverNow())}ms both`; }
      }
      $('[data-actions]').classList.toggle('none', !$$('[data-actions] button').some((b) => !b.hidden));
      el.dial.classList.toggle('drag', canDrag());
      measure();
      drawUnder(); drawBlossoms(); drawMarkers(); lean();
    }

    setText(el.end.querySelector('span'), el.end.classList.contains('nudge') ? 'Hold, don’t tap' : 'Hold to end game');
    setText($('[data-do="to_lobby"]'), teams ? 'Change teams' : 'Back to the lobby');
    if (which === 'over') { const h = overHTML(view); if (h !== overKey) { overKey = h; $('[data-over]').innerHTML = h; } if (prev && prev.phase !== 'over') buzz([40, 50, 40, 50, 120], 3); }
    if (which === 'join' || which === 'over') drawTree();

    el.endhold.hidden = !view.endHold;
    const endFill = el.end.querySelector('.fill'), ohFill = el.endhold.querySelector('.fill');
    if (view.endHold) {
      setText($('[data-endhold-text]'), now.text);
      el.endhold.classList.toggle('mine', !!(you && view.endHold.by === you.id));
      const eh = view.endHold, k = String(eh.startAt || eh.at || 1);
      if (endFill.dataset.k !== k) {
        const dur = eh.endAt && eh.startAt ? eh.endAt - eh.startAt : 3000, delay = eh.startAt ? Math.min(0, eh.startAt - app.serverNow()) : 0;
        for (const f of [endFill, ohFill]) { f.dataset.k = k; f.style.animation = 'none'; void f.offsetWidth; f.style.animation = `fillx ${dur}ms linear ${delay}ms both`; }
      }
    } else for (const f of [endFill, ohFill]) { f.style.animation = 'none'; f.dataset.k = ''; }
    if (party) { party = false; if (view.phase === 'reveal' && which === 'play') celebrate(view.round); }
    soundBtn.hidden = !(screen && !sound);
    root.dataset.sound = sound ? 'on' : 'off';
    soundFor(view);
    prev = { players: view.players.length, phase: view.phase };
  }

  function renderConn(status) {
    const lost = status === 'lost';
    el.conn.hidden = !lost;
    root.dataset.conn = status;
    if (lost) setText($('[data-conn-text]'), 'Cannot reach the laptop running the game. Check you are on the same Wi-Fi. Trying again…');
    if (!app.view) setText(el.now, lost ? 'Cannot reach the game.' : 'Finding the game…');
    setText($('[data-brand]'), app.info.name);
  }

  app.on('view', () => {
    if (app.view.phase !== 'guess' || app.view.round?.seq !== glideRound) stopGlide();
    else for (const [id, m] of motion) if (m.value !== app.markers.get(id)) motion.delete(id);
    glideRound = app.view.round?.seq;
    render();
  });
  let glideRound = app.view?.round?.seq;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopGlide();
    else if (app.view?.phase === 'guess') { drawMarkers(); lean(); }
  });
  calm.addEventListener('change', () => { stopGlide(); drawMarkers(); lean(); });
  app.on('markers', receiveMarkers);
  app.on('status', renderConn);
  renderConn(app.status);
  if (app.view) render();
}
