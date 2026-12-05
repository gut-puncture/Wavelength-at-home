// The gulmohar look. Draws app.view; holds no game rules. Hooks: docs/PROJECT.md.
import { attachDrag, attachHold, pointAt } from '/core/dial.js';
import { describe, goalLine, overLines, JOIN_ERRORS } from '/core/status.js';
import { BANDS, DIAL_MAX } from '/shared/config.js';

const ARROW_L = '<svg class="ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7M7 12h13"/></svg>';
const ARROW_R = '<svg class="ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5l7 7-7 7M17 12H4"/></svg>';

const TEMPLATE = `
<header class="bar" data-bar hidden>
  <div class="side" data-side-of="A"><span class="tn" data-team-name="A"></span><b class="num" data-score="A">0</b></div>
  <span class="goal" data-goal></span>
  <div class="side" data-side-of="B"><b class="num" data-score="B">0</b><span class="tn" data-team-name="B"></span></div>
  <div class="solo" data-total-wrap hidden><b class="num" data-total>0</b><span class="tn">points</span></div>
</header>
<h1 class="brand" data-brand></h1>
<p class="now" data-now aria-live="polite"></p>

<section data-s="join" hidden>
  <form class="join" data-join-form>
    <input data-join-name maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="go" placeholder="Your name" aria-label="Your name">
    <p class="err" data-join-error></p>
    <button class="btn primary" data-join-go>Join</button>
  </form>
</section>

<section data-s="lobby" hidden>
  <div class="lobby">
    <div class="roster" data-roster></div>
    <div class="tools" data-lobby-tools>
      <button class="btn ghost" data-do="shuffle">Shuffle teams</button>
      <label class="switch"><input type="checkbox" data-after><i></i><span>After-hours cards (18+)</span></label>
    </div>
    <div class="invite"><div class="qr"><img data-qr alt="QR code to join the game"></div><p><span data-invite-how></span><b data-url></b></p></div>
  </div>
  <button class="btn primary" data-do="start" data-keep>Start</button>
</section>

<section data-s="play" hidden>
  <div class="result top" data-result hidden></div>
  <div class="dial" data-dial>
    <svg class="under" data-under aria-hidden="true"></svg>
    <svg class="lock" data-lock aria-hidden="true"><path class="tint" data-bet-fill/><path class="side" data-bet-arc="left"/><path class="side" data-bet-arc="right"/><path class="close" data-lock-arc="left" pathLength="1"/><path class="close" data-lock-arc="right" pathLength="1"/></svg>
    <div class="needle" data-needle hidden></div>
    <i class="hub"></i>
    <svg class="stems" data-stems aria-hidden="true"></svg>
    <div data-markers></div>
    <div data-plates></div>
    <span class="plate probe" aria-hidden="true">Ag</span>
  </div>
  <div class="ends"><span class="end l" data-card-left></span><div class="result mid" data-result-mid hidden></div><span class="end r" data-card-right></span></div>
  <div class="actions" data-actions>
    <div class="row2"><button class="btn ghost" data-do="swap_card">Swap card</button><button class="btn ghost" data-do="skip_me">Skip me</button></div>
    <button class="btn primary" data-do="clue_given">I’ve said my clue</button>
    <button class="btn primary" data-do="skip_turn">Skip this turn</button>
    <button class="btn primary" data-do="pass">Pass to the next person</button>
    <div class="lockrow">
      <button class="btn ghost pick" data-do="pick" data-side="left" data-keep hidden>${ARROW_L}Left</button>
      <button class="btn primary hold" data-hold hidden><i class="fill"></i><span data-hold-text>Hold to lock</span></button>
      <button class="btn ghost pick" data-do="pick" data-side="right" data-keep hidden>Right${ARROW_R}</button>
    </div>
    <button class="btn primary" data-do="reveal_now">Reveal without their bet</button>
    <button class="btn primary" data-do="next">Next</button>
  </div>
</section>

<section data-s="over" hidden>
  <div class="over" data-over></div>
  <div class="actions">
    <button class="btn primary" data-do="again">Play again</button>
    <button class="btn ghost" data-do="to_lobby">Change teams</button>
  </div>
</section>

<button class="quiet" data-end hidden><i class="fill"></i><span>Hold to end game</span></button>
<button class="btn ghost sound" data-sound hidden>Turn sound on</button>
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
    markers: $('[data-markers]'), plates: $('[data-plates]'), stems: $('[data-stems]'), hold: $('[data-hold]'), end: $('[data-end]'),
    roster: $('[data-roster]'), conn: $('[data-conn]'), endhold: $('[data-endhold]'), joinErr: $('[data-join-error]'),
    joinName: $('[data-join-name]'), after: $('[data-after]'), probe: $('.probe'), betFill: $('[data-bet-fill]'),
    lockArcs: { left: $('[data-lock-arc="left"]'), right: $('[data-lock-arc="right"]') },
    betArcs: { left: $('[data-bet-arc="left"]'), right: $('[data-bet-arc="right"]') },
    result: $('[data-result]'), resultMid: $('[data-result-mid]'),
  };
  const sections = Object.fromEntries($$('[data-s]').map((s) => [s.dataset.s, s]));
  const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  let W = 0, H = 0, M = null, G = null, sizeKey = '', rosterKey = '', underKey = '', lockKey = '', holdKey = 0, bloom = false, targetShown = false, resultKey = '';
  const markerEls = new Map(); // player id -> { dot, plate, stem, w, seat }
  let more = null;             // the "+N" plate, made when first needed

  // ----- the dial's size on this screen -----
  function guessers() {
    const v = app.view, r = v && v.round;
    if (!r) return 1;
    return Math.max(1, v.players.filter((p) => p.id !== r.giver && (v.mode !== 'teams' || p.team === r.team)).length);
  }
  function measure(force) {
    const w = el.dial.clientWidth;
    if (!w) return;
    const n = guessers(), clue = !!app.view && app.view.phase === 'clue';
    const u = innerHeight / 100, plateH = el.probe.offsetHeight;
    if (!screen) { // as tall as the dome and its flags need; shorter only when the phone is
      const rows = Math.min(6, n), basis = f1(18 + 4 + rows * (plateH + 3) + (w - 2 * 26) / 2 + 16) + 'px';
      if (el.dial.style.flexBasis !== basis) el.dial.style.flexBasis = basis;
    }
    const h = el.dial.clientHeight;
    if (!h) return;
    const key = [w, h, n, clue, plateH].join('/');
    if (key === sizeKey && !force) return;
    sizeKey = key; underKey = ''; lockKey = '';
    M = screen
      ? { dot: 1.5 * u, mine: 1.5 * u, clear: 2.3 * u, inset: 10 * u, base: 2.2 * u, edge: 2 * u, rows: Math.min(4, Math.max(2, Math.ceil(n / 2) + 1)), plateH, rowH: plateH + 0.4 * u, tick: 1.6 * u }
      : { dot: 9, mine: 13, clear: 18, inset: 26, base: 16, edge: 8, rows: Math.min(6, n), plateH, rowH: plateH + 3, tick: 9 };
    M.sky = M.clear + 4 + M.rows * M.rowH;
    const hh = h;
    W = w; H = hh;
    const h2 = hh;
    const sky = clue ? M.clear + 4 : M.sky; // no flags fly before the clue: a short phone gives that room to the dome
    const r = Math.max(48, Math.min((w - 2 * M.inset) / 2, h2 - sky - M.base));
    G = { cx: w / 2, cy: hh - M.base, r };
    el.dial.style.setProperty('--cx', f1(G.cx) + 'px');
    el.dial.style.setProperty('--cy', f1(G.cy) + 'px');
    el.dial.style.setProperty('--r', f1(G.r) + 'px');
    for (const s of [el.under, el.lock, el.stems]) s.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    for (const m of markerEls.values()) m.w = m.plate.offsetWidth;
    drawUnder(); drawMarkers();
  }
  app.geometry = () => {
    const b = el.dial.getBoundingClientRect();
    return G ? { cx: b.left + G.cx, cy: b.top + G.cy, r: G.r } : { cx: b.left + b.width / 2, cy: b.bottom, r: b.width / 2 };
  };
  const canDrag = () => !!(app.view && app.view.phase === 'guess' && app.view.you && app.view.you.role === 'guesser');
  attachDrag(el.dial, { geometry: app.geometry, enabled: canDrag, onValue: (v) => app.moveMarker(v) });
  new ResizeObserver(() => measure()).observe(el.dial);
  if (document.fonts) document.fonts.ready.then(() => measure(true));

  // ----- track, ticks, and the target -----
  function drawUnder() {
    const view = app.view;
    if (!G || !view || !view.round) return;
    const target = view.round.target, key = sizeKey + '/' + target;
    if (key === underKey) return;
    underKey = key;
    const g = G;
    let s = '';
    if (target !== undefined) {
      const r0 = g.r * 0.1, r1 = g.r;
      s += `<g class="target${bloom ? ' open' : ''}" data-target>`;
      for (const b of bands(target)) s += `<path class="band p${b.pts}" d="${wedge(g, b.from, b.to, r0, r1)}"/>`;
      const a = pointAt(target, g, g.r * 0.3), b = pointAt(target, g, g.r * 0.94);
      s += `<line class="exact" x1="${f1(a.x)}" y1="${f1(a.y)}" x2="${f1(b.x)}" y2="${f1(b.y)}"/></g>`;
    }
    s += `<line class="baseline" x1="${f1(g.cx - g.r)}" y1="${f1(g.cy)}" x2="${f1(g.cx + g.r)}" y2="${f1(g.cy)}"/>`;
    for (let v = 50; v < DIAL_MAX; v += 50) {
      const major = v % 100 === 0, a = pointAt(v, g, g.r - M.tick * 0.5), b = pointAt(v, g, g.r - M.tick * (major ? 1.9 : 1.2));
      s += `<line class="tick${major ? ' major' : ''}" x1="${f1(a.x)}" y1="${f1(a.y)}" x2="${f1(b.x)}" y2="${f1(b.y)}"/>`;
    }
    s += `<path class="rim" d="${arc(g, 0, DIAL_MAX)}"/>`;
    bloom = false; targetShown = target !== undefined;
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
    function options(it, strict) {
      const out = [], w = it.w, left = it.x <= g.cx;
      // beside the marker, straight out from the centre
      const ux = (it.x - g.cx) / g.r, uy = (it.y - g.cy) / g.r, d = it.dot + 5 + (w / 2) * Math.abs(ux) + (PH / 2) * Math.abs(uy);
      const rl = it.x + ux * d - w / 2, rt = it.y + uy * d - PH / 2;
      if (rl >= m && rl + w <= W - m && rt >= 0 && rt + PH <= g.cy + M.base) out.push({ L: rl, T: rt, radial: true });
      for (const L0 of left ? [it.x - w, it.x, it.x - w / 2] : [it.x, it.x - w, it.x - w / 2]) {
        const L = clampL(L0, w), R = L + w;
        let b = dome(L, R) - gap;
        for (const p of placed) if (L < p.L + p.w + gap && p.L < R + gap) b = Math.min(b, p.T - gap);
        out.push({ L, T: b - PH, sx: Math.max(L, Math.min(R, it.x)) });
      }
      return out.filter((o) => {
        if (o.radial) { for (const p of placed) if (o.L < p.L + p.w + gap && p.L < o.L + w + gap && o.T < p.T + PH + gap && p.T < o.T + PH + gap) return false; }
        if (!strict) return !o.radial || true;
        if (covers(o.L, o.L + w, it)) return false;
        for (const p of placed) {
          // my plate across an earlier pole, or my pole through an earlier plate
          if (p.sx !== undefined && p.sx > o.L + 1 && p.sx < o.L + w - 1 && o.T < p.y && o.T + PH > p.T + PH) return false;
          if (o.sx !== undefined && o.sx > p.L + 1 && o.sx < p.L + p.w - 1 && p.T + PH > o.T + PH && p.T < it.y) return false;
        }
        return true;
      });
    }
    const best = (opts) => opts.reduce((a, o) => (!a || (o.radial && !a.radial) || (!a.radial && !o.radial && o.T > a.T + 0.5) ? o : a), null);
    while (rest.size) {
      let pick = null;
      for (const it of order) { if (!rest.has(it)) continue; const o = best(options(it, true)); if (o) { pick = { it, o }; break; } }
      if (!pick) { const it = order.find((x) => rest.has(x)); pick = { it, o: best(options(it, false).filter((o) => !o.radial)) || options(it, false)[0] }; }
      const { it, o } = pick;
      rest.delete(it);
      placed.push({ id: it.id, L: o.L, T: o.T, w: it.w, sx: o.sx, x: it.x, y: it.y, dot: it.dot, flag: o.radial ? (it.x <= g.cx ? 'r' : 'l') : o.sx <= o.L + 1 ? 'l' : o.sx >= o.L + it.w - 1 ? 'r' : 'c' });
    }
    return placed;
  }

  function drawMarkers() {
    const view = app.view;
    if (!G || !view || !view.round) return;
    const g = G, me = app.me();
    const closest = view.phase === 'reveal' ? view.round.result.closest : null;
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
      const pt = pointAt(v, g);
      m.dot.style.transform = `translate(${f1(pt.x)}px,${f1(pt.y)}px)`;
      m.dot.classList.toggle('closest', id === closest);
      m.plate.classList.toggle('closest', id === closest);
      const label = m.name + (id === closest && app.markers.size > 1 ? ' · closest' : '');
      if (m.plate.textContent !== label) { m.plate.textContent = label; m.w = m.plate.offsetWidth; }
      list.push({ id, x: pt.x, y: pt.y, w: m.w, seat: m.seat, dot: id === me ? M.mine : M.dot });
    }
    // markers standing on one spot share one pole
    list.sort((a, b) => a.x - b.x || a.seat - b.seat);
    for (let i = 0; i < list.length;) {
      let j = i; while (j + 1 < list.length && list[j + 1].x - list[j].x < M.dot * 0.7) j++;
      const x = list.slice(i, j + 1).reduce((t, s) => t + s.x, 0) / (j - i + 1);
      for (let k = i; k <= j; k++) list[k].x = x;
      i = j + 1;
    }
    const spots = pack(list);
    let hidden = 0, top = null;
    for (const s of spots) {
      const m = markerEls.get(s.id), off = s.T < 0;
      if (off) hidden += 1; else if (!top || s.T < top.T) top = s;
      m.plate.style.visibility = off ? 'hidden' : '';
      m.plate.dataset.flag = s.flag;
      m.plate.style.transform = `translate(${f1(s.L)}px,${f1(Math.max(0, s.T))}px)`;
      const y1 = s.y - s.dot - 2, y2 = s.T + M.plateH;
      const show = !off && s.sx !== undefined && y1 - y2 > 4;
      m.stem.style.display = show ? '' : 'none';
      if (show) { m.stem.setAttribute('x1', f1(s.x)); m.stem.setAttribute('y1', f1(y1)); m.stem.setAttribute('x2', f1(s.sx)); m.stem.setAttribute('y2', f1(y2 - 1)); }
    }
    if (hidden && top) { // more names than the room above the dial holds: the top plate becomes a count
      if (!more) { more = document.createElement('span'); more.className = 'plate more'; el.plates.append(more); }
      const m = markerEls.get(top.id);
      m.plate.style.visibility = 'hidden';
      setText(more, `+${hidden + 1} more`);
      more.hidden = false;
      more.style.transform = `translate(${f1(Math.max(M.edge, Math.min(W - M.edge - more.offsetWidth, top.L)))}px,${f1(top.T)}px)`;
    } else if (more) more.hidden = true;

    const n = view.round.guess !== null ? view.round.guess : app.needle();
    el.needle.hidden = n === null;
    if (n !== null) el.needle.style.transform = `translateX(-50%) rotate(${((n / DIAL_MAX - 0.5) * 180).toFixed(2)}deg)`;
    drawLock(n);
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
    el.betFill.setAttribute('d', bet && n !== null && view.phase === 'bet' ? wedge(g, bet === 'left' ? 0 : n, bet === 'left' ? n : DIAL_MAX, 0, g.r) : '');
    holdKey = hold ? hold.startAt : 0;
    el.dial.classList.toggle('locked', r.guess !== null);
  }

  // ----- buttons -----
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (!b || b.disabled) return;
    const args = b.dataset.id ? { id: b.dataset.id } : b.dataset.side ? { side: b.dataset.side } : undefined;
    app.tap(b.dataset.do, args);
  });
  attachHold(el.hold, { enabled: () => !!(app.view && app.view.can.hold), down: () => app.do('hold'), up: () => app.do('release') });
  attachHold(el.end, { enabled: () => !!(app.view && app.view.can.end_hold), down: () => app.do('end_hold'), up: () => app.do('end_release') });
  el.endhold.addEventListener('click', () => app.do('end_cancel'));
  el.after.addEventListener('change', () => app.do('after_hours', { on: el.after.checked }));
  root.addEventListener('change', (e) => {
    const t = e.target.closest('[data-team-input]');
    if (t) app.do('team_name', { team: t.dataset.teamInput, name: t.value });
  });
  $('[data-join-form]').addEventListener('submit', (e) => {
    e.preventDefault();
    setText(el.joinErr, '');
    app.join(el.joinName.value, (why) => setText(el.joinErr, JOIN_ERRORS[why] || 'That did not work. Try again.'));
  });

  // ----- sound (big screen, after one click) and vibration (phones) -----
  let sound = null, prev = null;
  const soundBtn = $('[data-sound]');
  soundBtn.addEventListener('click', async () => {
    const { createSound } = await import('./sound.js');
    sound = createSound(); soundBtn.hidden = true; sound.hello();
  });
  app.on('fx', (name, data) => {
    if (name === 'reveal' && !targetShown) { bloom = true; underKey = ''; }
    if (screen) {
      if (sound && name === 'reveal') sound.reveal(data.points, data.betWon);
    } else if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) {
      navigator.vibrate(name === 'reveal' ? [80, 60, 120] : name === 'turn' ? 200 : 60);
    }
  });
  function soundFor(view) {
    if (!sound) return;
    const was = prev || {};
    if (view.players.length > (was.players || 0) && was.players !== undefined) sound.join(view.players.length);
    const hk = view.hold ? view.hold.startAt : 0;
    if (hk && hk !== was.hold) sound.roll(view.hold.endAt - app.serverNow());
    else if (!hk && was.hold) {
      const locked = (was.phase === 'guess' && view.phase !== 'guess') || (was.phase === 'bet' && view.phase !== 'bet');
      if (locked && view.phase !== 'reveal') sound.lock(); else if (!locked) sound.rollStop();
    }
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
    const person = (p) => {
      const cls = (p.id === me ? ' me' : '') + (p.online ? '' : ' away');
      const label = `<span class="nm">${esc(p.name)}</span>${p.online ? '' : '<em>away</em>'}`;
      if (noSeat) return `<li class="who${cls}">${label}</li>`;
      const main = teams ? `<button class="who${cls}" data-do="move_player" data-id="${p.id}" data-keep>${label}</button>` : `<span class="who${cls}">${label}</span>`;
      const remove = p.online ? '' : `<button class="btn ghost small" data-do="remove" data-id="${p.id}" data-keep aria-label="Remove ${esc(p.name)}">Remove</button>`;
      return `<li>${main}${remove}</li>`;
    };
    if (!teams) {
      el.roster.className = 'roster one';
      el.roster.innerHTML = `<div class="team"><h3>${view.players.length ? 'Here so far' : 'Nobody yet'}</h3><ul>${view.players.map(person).join('')}</ul></div>`;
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
  }

  function renderResult(view) {
    const r = view.round, show = view.phase === 'reveal';
    el.result.hidden = !show || screen;
    el.resultMid.hidden = !show || !screen;
    if (!show) { resultKey = ''; return; }
    const key = r.seq + '/' + view.rev;
    const res = r.result, teams = view.mode === 'teams', other = r.team === 'A' ? 'B' : 'A';
    const d = (side, pts, note) => `<div class="d ${side}"><b class="num">${pts ? '+' + pts : '0'}</b><span>${note}</span></div>`;
    let h = d(teams ? r.team : 'B', res.points, res.points ? 'the guess' : 'missed');
    if (r.bet) h += d(other, res.betWon ? 1 : 0, `bet ${r.bet.side}${res.betWon ? '' : ': wrong'}`);
    if (key === resultKey) return;
    resultKey = key;
    el.result.innerHTML = h; el.resultMid.innerHTML = h;
  }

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

    const which = !you && !screen ? 'join' : view.phase === 'lobby' ? 'lobby' : view.phase === 'over' ? 'over' : 'play';
    for (const [name, s] of Object.entries(sections)) s.hidden = name !== which;
    root.dataset.show = which;

    const teams = view.mode === 'teams', playing = which === 'play' || which === 'over';
    $('[data-bar]').hidden = !playing;
    for (const s of $$('[data-side-of]')) {
      const t = s.dataset.sideOf;
      s.hidden = !teams;
      s.classList.toggle('mine', !!you && you.team === t);
      s.classList.toggle('turn', which === 'play' && !!r && r.team === t);
    }
    $('[data-total-wrap]').hidden = !(view.mode === 'together' && playing);
    for (const t of ['A', 'B']) { setText($(`[data-team-name="${t}"]`), view.teams[t].name); setText($(`[data-score="${t}"]`), String(view.teams[t].score)); }
    setText($('[data-total]'), String(view.total));
    setText($('[data-goal]'), which === 'play' ? goalLine(view) : which === 'over' ? 'Final score' : '');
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
      setText($('[data-card-left]'), L);
      setText($('[data-card-right]'), R);
      $('.ends').dataset.len = len <= 11 ? 's' : len <= 26 ? 'm' : 'l';
      renderResult(view);
      $('[data-do="next"]').textContent = view.phase === 'reveal' && r.result.final ? 'See the result' : 'Next';
      for (const b of $$('[data-side]')) { b.hidden = !can.pick; b.classList.toggle('on', !!r.bet && r.bet.side === b.dataset.side); }
      const holding = !!(view.hold && you && view.hold.by.includes(you.id));
      el.hold.hidden = !(can.hold || holding);
      setText($('[data-hold-text]'), view.hold ? 'Locking…' : can.pick ? 'Hold to lock' : view.phase === 'bet' ? 'Hold to lock the bet' : 'Hold to lock the guess');
      const fill = el.hold.querySelector('.fill');
      if (view.hold && !el.hold.hidden) {
        if (fill.dataset.k !== String(view.hold.startAt)) {
          fill.dataset.k = String(view.hold.startAt);
          fill.style.animation = 'none'; void fill.offsetWidth;
          fill.style.animation = `fillx ${view.hold.endAt - view.hold.startAt}ms linear ${Math.min(0, view.hold.startAt - app.serverNow())}ms both`;
        }
      } else { fill.style.animation = 'none'; fill.dataset.k = ''; }
      $('[data-actions]').classList.toggle('none', !$$('[data-actions] button').some((b) => !b.hidden));
      el.dial.classList.toggle('drag', canDrag());
      measure();
      drawUnder(); drawMarkers();
    }

    if (which === 'over') $('[data-over]').innerHTML = overLines(view).map((l, i) => (i ? `<p>${esc(l)}</p>` : `<h2>${esc(l)}</h2>`)).join('');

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
    soundBtn.hidden = !(screen && !sound);
    root.dataset.sound = sound ? 'on' : 'off';
    soundFor(view);
    prev = { players: view.players.length, hold: view.hold ? view.hold.startAt : 0, phase: view.phase };
  }

  function renderConn(status) {
    const lost = status === 'lost';
    el.conn.hidden = !lost;
    root.dataset.conn = status;
    if (lost) setText($('[data-conn-text]'), 'Cannot reach the laptop running the game. Check you are on the same Wi-Fi. Trying again…');
    if (!app.view) setText(el.now, lost ? 'Cannot reach the game.' : 'Finding the game…');
    setText($('[data-brand]'), app.info.name);
  }

  app.on('view', render);
  app.on('markers', drawMarkers);
  app.on('status', renderConn);
  renderConn(app.status);
  if (app.view) render();
}
