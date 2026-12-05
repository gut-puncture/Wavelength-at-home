// What the designed looks share: the page's structure, the wiring to the core, and the dial's
// layout (where markers, name tags, the needle, the lock and the target sit). A look supplies
// only its drawing: the track, the five target petals, its sizes, and its stylesheet.
// The data-* hooks are the ones listed in docs/PROJECT.md ("What every look must provide").
import { attachDrag, attachHold, pointAt, angleOf } from '/core/dial.js';
import { describe, resultLine, goalLine, overLines, JOIN_ERRORS } from '/core/status.js';
import { BANDS, DIAL_MAX } from '/shared/config.js';

const TEMPLATE = `
<header class="top">
  <b class="brand" data-brand></b>
  <span class="me" data-me></span>
  <button class="end" data-end hidden>Hold to end game</button>
</header>
<div class="tally">
  <span class="scores" data-scores hidden><span class="tn" data-team-name="A"></span><b data-score="A">0</b><i>:</i><b data-score="B">0</b><span class="tn" data-team-name="B"></span></span>
  <span class="scores" data-total-wrap hidden><span class="tn">Score</span><b data-total>0</b></span>
  <span class="goal" data-goal></span>
</div>
<p class="now" data-now aria-live="polite"></p>

<section data-s="join" hidden>
  <form data-join-form>
    <input data-join-name maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="go" placeholder="Your name" aria-label="Your name">
    <button class="big" data-join-go>Join</button>
  </form>
  <p class="err" data-join-error></p>
</section>

<section data-s="lobby" hidden>
  <div class="roster" data-roster></div>
  <div class="row" data-lobby-tools>
    <button data-do="shuffle">Shuffle teams</button>
    <label class="check"><input type="checkbox" data-after> After hours cards (18+)</label>
  </div>
  <button class="big" data-do="start" data-keep>Start</button>
  <div class="invite"><img data-qr alt="QR code to join the game"><span>To join, scan this or open<br><b data-url></b></span></div>
</section>

<section data-s="play" hidden>
  <div class="dial" data-dial>
    <svg class="under" data-arc aria-hidden="true"></svg>
    <svg class="lock" data-lock aria-hidden="true"><path class="side" data-bet-arc="left"/><path class="side" data-bet-arc="right"/><path class="close" data-lock-arc="left" pathLength="1"/><path class="close" data-lock-arc="right" pathLength="1"/></svg>
    <div class="needle" data-needle hidden></div>
    <i class="hub"></i>
    <svg class="leaders" data-leaders aria-hidden="true"></svg>
    <div data-markers></div>
    <div data-tags></div>
  </div>
  <div class="ends"><span data-card-left></span><span data-card-right></span></div>
  <p class="result" data-result></p>
  <div class="actions">
    <button class="big" data-do="clue_given">I have said my clue</button>
    <div class="row2"><button data-do="swap_card">Swap card (once)</button><button data-do="skip_me">Skip me</button></div>
    <button data-do="skip_turn">Skip this turn</button>
    <button data-do="pass">Pass to the next person</button>
    <div class="bets" data-bets hidden>
      <button data-do="pick" data-side="left" data-keep>Left</button>
      <button data-do="pick" data-side="right" data-keep>Right</button>
    </div>
    <button class="big hold" data-hold hidden>Press and hold to lock</button>
    <button data-do="reveal_now">Reveal without their bet</button>
    <button class="big" data-do="next">Next</button>
  </div>
</section>

<section data-s="over" hidden>
  <div class="over" data-over></div>
  <button class="big" data-do="again">Play again</button>
  <button data-do="to_lobby">Change teams</button>
</section>

<button class="sound" data-sound hidden>Turn sound on</button>
<div class="overlay" data-endhold hidden></div>
<div class="overlay" data-conn hidden></div>
`;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f1 = (n) => n.toFixed(1);

// ----- shapes a look draws with -----
export function arc(g, from, to, radius = g.r) {
  const a = pointAt(Math.max(0, from), g, radius), b = pointAt(Math.min(DIAL_MAX, to), g, radius);
  return `M${f1(a.x)} ${f1(a.y)}A${f1(radius)} ${f1(radius)} 0 0 1 ${f1(b.x)} ${f1(b.y)}`;
}
// A slice of the half circle between two dial values, from radius r0 out to r1.
export function wedge(g, from, to, r0, r1) {
  from = Math.max(0, from); to = Math.min(DIAL_MAX, to);
  const a = pointAt(from, g, r1), b = pointAt(to, g, r1), c = pointAt(to, g, r0), d = pointAt(from, g, r0);
  return `M${f1(d.x)} ${f1(d.y)}L${f1(a.x)} ${f1(a.y)}A${f1(r1)} ${f1(r1)} 0 0 1 ${f1(b.x)} ${f1(b.y)}L${f1(c.x)} ${f1(c.y)}A${f1(r0)} ${f1(r0)} 0 0 0 ${f1(d.x)} ${f1(d.y)}Z`;
}
// The target is five slices: 2, 3, 4, 3, 2 points. Returns them outermost first, the middle one last:
// [{ from, to, pts, mid, label, order }], order 0 for the two outer slices, 2 for the middle.
export function petals(target) {
  const [d4, d3, d2] = BANDS.map((b) => b[0]);
  return [
    { from: target - d2, to: target - d3, pts: 2, order: 0 }, { from: target + d3, to: target + d2, pts: 2, order: 0 },
    { from: target - d3, to: target - d4, pts: 3, order: 1 }, { from: target + d4, to: target + d3, pts: 3, order: 1 },
    { from: target - d4, to: target + d4, pts: 4, order: 2 },
  ].filter((p) => p.to > 0 && p.from < DIAL_MAX).map((p) => {
    const a = Math.max(0, p.from), b = Math.min(DIAL_MAX, p.to);
    return { ...p, mid: (a + b) / 2, label: b - a >= (p.to - p.from) * 0.7 ? String(p.pts) : '' }; // a petal cut short by the end of the dial carries no number
  });
}

export function mountLook(root, app, look) {
  root.innerHTML = TEMPLATE;
  root.classList.add(app.role, 'look-' + look.name);
  const screen = app.role === 'screen';
  const $ = (sel) => root.querySelector(sel);
  const $$ = (sel) => [...root.querySelectorAll(sel)];
  const el = {
    now: $('[data-now]'), dial: $('[data-dial]'), arc: $('[data-arc]'), needle: $('[data-needle]'), lock: $('[data-lock]'),
    markers: $('[data-markers]'), tags: $('[data-tags]'), leaders: $('[data-leaders]'), hold: $('[data-hold]'), end: $('[data-end]'),
    roster: $('[data-roster]'), conn: $('[data-conn]'), endhold: $('[data-endhold]'), joinErr: $('[data-join-error]'),
    joinName: $('[data-join-name]'), after: $('[data-after]'),
    lockArcs: { left: $('[data-lock-arc="left"]'), right: $('[data-lock-arc="right"]') },
    betArcs: { left: $('[data-bet-arc="left"]'), right: $('[data-bet-arc="right"]') },
  };
  const sections = Object.fromEntries($$('[data-s]').map((s) => [s.dataset.s, s]));
  const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  let width = 0, M = null, rosterKey = '', arcKey = '', holdKey = 0, lockKey = '', bloom = false, targetShown = false;
  const markerEls = new Map(); // player id -> { dot, tag, line, w, h }

  // ----- the dial -----
  // M (the look's sizes for this width): side, top, base = room kept around the half circle for
  // name tags and marker dots; dot = a marker's radius; clear = how far past the track a tag must stay; gap = tag to track.
  const local = () => ({ cx: width / 2, cy: M.top + width / 2 - M.side, r: width / 2 - M.side });
  app.geometry = () => {
    const b = el.dial.getBoundingClientRect(), g = local();
    return { cx: b.left + g.cx, cy: b.top + g.cy, r: g.r };
  };
  const canDrag = () => !!(app.view && app.view.phase === 'guess' && app.view.you && app.view.you.role === 'guesser');
  attachDrag(el.dial, { geometry: app.geometry, enabled: canDrag, onValue: (v) => app.moveMarker(v) });

  const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  function drawMarkers() {
    if (!width || !app.view || !app.view.round) return;
    const g = local(), view = app.view, me = app.me();
    const closest = view.phase === 'reveal' ? view.round.result.closest : null;
    for (const [id, m] of markerEls) if (!app.markers.has(id)) { m.dot.remove(); m.tag.remove(); m.line.remove(); markerEls.delete(id); }
    const ids = [];
    for (const id of app.markers.keys()) {
      if (!markerEls.has(id)) {
        const dot = document.createElement('div');
        dot.className = 'marker' + (id === me ? ' mine' : '');
        dot.dataset.marker = id;
        const tag = document.createElement('span');
        tag.className = 'tag' + (id === me ? ' mine' : '');
        const p = view.players.find((q) => q.id === id);
        tag.textContent = id === me ? 'You' : p ? p.name : '?';
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        el.markers.append(dot); el.tags.append(tag); el.leaders.append(line);
        markerEls.set(id, { dot, tag, line, w: tag.offsetWidth, h: tag.offsetHeight, seat: p ? p.seat : 99 });
      }
      ids.push(id);
    }
    // Name tags sit outside the half circle, upright, each beside its own marker. Where two would
    // overlap they push each other apart along the arc, keeping their order, so a tag slides
    // rather than jumps as markers cross, and the hairline back to a marker never crosses another tag.
    ids.sort((x, y) => app.markers.get(x) - app.markers.get(y) || markerEls.get(x).seat - markerEls.get(y).seat);
    const keepOut = g.r + M.clear + M.gap;
    const boxAt = (m, at) => {
      const a = angleOf(at), ux = Math.cos(a), uy = -Math.sin(a), w = m.w, h = m.h;
      const d = keepOut + (w / 2) * Math.abs(ux) + (h / 2) * Math.abs(uy);
      const x = Math.min(width - w / 2 - 1, Math.max(w / 2 + 1, g.cx + ux * d));
      let y = g.cy + uy * d;
      // a tag pushed in from the screen edge rises until it clears the track
      const away = () => Math.hypot(Math.max(Math.abs(x - g.cx) - w / 2, 0), Math.max(Math.abs(y - g.cy) - h / 2, 0));
      for (let i = 0; i < 80 && away() < keepOut - 0.5 && y - h / 2 > 0; i++) y -= 2;
      y = Math.max(h / 2, y);
      return { x, y, x0: x - w / 2 - 3, x1: x + w / 2 + 3, y0: y - h / 2, y1: y + h / 2 };
    };
    const at = ids.map((id) => app.markers.get(id));
    let boxes = ids.map((id, i) => boxAt(markerEls.get(id), at[i]));
    for (let pass = 0, moved = true; moved && pass < 120; pass++) {
      moved = false;
      for (let i = 0; i + 1 < ids.length; i++) {
        if (!hit(boxes[i], boxes[i + 1])) continue;
        const lo = Math.max(i ? at[i - 1] : 0, at[i] - 4), hi = Math.min(i + 2 < ids.length ? at[i + 2] : DIAL_MAX, at[i + 1] + 4);
        if (lo === at[i] && hi === at[i + 1]) continue; // nowhere left to go
        at[i] = lo; at[i + 1] = hi; moved = true;
        boxes[i] = boxAt(markerEls.get(ids[i]), lo); boxes[i + 1] = boxAt(markerEls.get(ids[i + 1]), hi);
      }
    }
    ids.forEach((id, i) => {
      const m = markerEls.get(id), v = app.markers.get(id), pt = pointAt(v, g), spot = boxes[i], w = m.w, h = m.h;
      m.dot.style.transform = `translate(${f1(pt.x)}px,${f1(pt.y)}px)`;
      m.dot.classList.toggle('closest', id === closest);
      m.tag.classList.toggle('closest', id === closest);
      m.tag.style.transform = `translate(${f1(spot.x - w / 2)}px,${f1(spot.y - h / 2)}px)`;
      // a hairline back to the marker, only when the tag had to move away from it
      const edge = pointAt(v, g, g.r + M.dot + 3);
      const nx = Math.max(spot.x - w / 2, Math.min(spot.x + w / 2, edge.x)), ny = Math.max(spot.y - h / 2, Math.min(spot.y + h / 2, edge.y));
      const home = at[i] === v ? spot : boxAt(m, v);
      const far = Math.hypot(spot.x - home.x, spot.y - home.y) > h * 0.8 && Math.hypot(nx - edge.x, ny - edge.y) > (M.clear - M.dot) + M.gap + h * 1.6;
      m.line.style.display = far ? '' : 'none';
      if (far) { m.line.setAttribute('x1', f1(edge.x)); m.line.setAttribute('y1', f1(edge.y)); m.line.setAttribute('x2', f1(nx)); m.line.setAttribute('y2', f1(ny)); }
    });
    const n = view.round.guess !== null ? view.round.guess : app.needle();
    el.needle.hidden = n === null;
    if (n !== null) el.needle.style.transform = `translateX(-50%) rotate(${((n / DIAL_MAX - 0.5) * 180).toFixed(2)}deg)`;
    drawLock(n);
  }

  // The lock closes in on the needle from both ends of the dial, on every screen at once.
  // A bet is one side of the needle: that side is tinted when picked, and the lock fills it.
  function drawLock(n) {
    const view = app.view, g = local(), r = view.round;
    const hold = view.hold, bet = r.bet ? r.bet.side : null;
    const key = [width, n, hold ? hold.kind + hold.startAt : '', bet, view.phase].join('/');
    if (key === lockKey) return;
    lockKey = key;
    const R = g.r * look.lockAt;
    for (const side of ['left', 'right']) {
      const d = n === null ? '' : side === 'left' ? arc(g, 0, n, R) : arc({ ...g }, n, DIAL_MAX, R);
      el.betArcs[side].setAttribute('d', d);
      el.betArcs[side].classList.toggle('on', bet === side && view.phase === 'bet');
      const p = el.lockArcs[side];
      // each closing arc is drawn from its end of the dial towards the needle
      p.setAttribute('d', n === null ? '' : side === 'left' ? d : (() => { const a = pointAt(DIAL_MAX, g, R), b = pointAt(n, g, R); return `M${f1(a.x)} ${f1(a.y)}A${f1(R)} ${f1(R)} 0 0 0 ${f1(b.x)} ${f1(b.y)}`; })());
      const on = !!hold && n !== null && (hold.kind === 'guess' || bet === side);
      if (on && hold.startAt !== holdKey) {
        p.style.animation = 'none'; void p.getBoundingClientRect();
        p.style.animation = `closein ${hold.endAt - hold.startAt}ms linear ${Math.min(0, hold.startAt - app.serverNow())}ms both`;
      }
      if (!on) p.style.animation = 'none';
      p.classList.toggle('on', on);
    }
    holdKey = hold ? hold.startAt : 0;
    el.dial.classList.toggle('locked', r.guess !== null);
    el.dial.classList.toggle('locking', !!hold);
  }

  function drawArc() {
    const view = app.view;
    if (!width || !view || !view.round) return;
    const target = view.round.target;
    const key = width + '/' + target;
    if (key === arcKey) return;
    arcKey = key;
    const g = local(), h = M.top + g.r + M.base;
    let svg = look.track(g, M);
    if (target !== undefined) {
      // Each petal grows from the dial's centre. The reveal opens them outermost first, the middle one last.
      svg += `<g class="target${bloom ? ' open' : ''}" data-target style="--cx:${f1(g.cx)}px;--cy:${f1(g.cy)}px">${look.target(g, target, M)}</g>`;
    }
    bloom = false; targetShown = target !== undefined;
    for (const s of [el.arc, el.lock, el.leaders]) s.setAttribute('viewBox', `0 0 ${width} ${f1(h)}`);
    el.arc.innerHTML = svg;
  }
  function measure() { // the dial's size on this screen; everything on it is placed from this
    const w = el.dial.clientWidth;
    if (!w || w === width) return;
    width = w; arcKey = ''; lockKey = '';
    M = look.sizes(w, screen);
    const g = local();
    el.dial.style.height = f1(M.top + g.r + M.base) + 'px';
    el.dial.style.setProperty('--cx', f1(g.cx) + 'px');
    el.dial.style.setProperty('--cy', f1(g.cy) + 'px');
    el.dial.style.setProperty('--r', f1(g.r) + 'px');
    for (const m of markerEls.values()) { m.w = m.tag.offsetWidth; m.h = m.tag.offsetHeight; }
    drawArc(); drawMarkers();
  }
  new ResizeObserver(measure).observe(el.dial);
  if (document.fonts) document.fonts.ready.then(() => { // tags are measured again once the real font is in
    for (const m of markerEls.values()) { m.w = m.tag.offsetWidth; m.h = m.tag.offsetHeight; }
    lockKey = ''; drawMarkers();
  });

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

  // ----- sound (big screen only) and vibration (phones) -----
  let audio = null;
  const soundBtn = $('[data-sound]');
  soundBtn.addEventListener('click', () => { audio = new AudioContext(); soundBtn.hidden = true; beep(660, 0.12); });
  function beep(freq, secs) {
    if (!audio) return;
    const o = audio.createOscillator(), gn = audio.createGain();
    o.frequency.value = freq; gn.gain.value = 0.15;
    o.connect(gn).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + secs);
  }
  app.on('fx', (name, data) => {
    // This reveal is happening now: open the petals. Not for the clue giver, who has seen them all along, nor after a refresh mid-reveal.
    if (name === 'reveal' && !targetShown) { bloom = true; arcKey = ''; }
    if (screen) {
      if (name === 'lock') beep(440, 0.15);
      if (name === 'reveal') beep(data.points ? 880 : 220, 0.4);
    } else if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) { // browsers refuse to vibrate before the first tap
      navigator.vibrate(name === 'reveal' ? [80, 60, 120] : name === 'turn' ? 200 : 60);
    }
  });

  // ----- drawing a view -----
  function renderRoster(view) {
    const noSeat = screen || !view.you;
    const online = view.players.filter((p) => p.online).length;
    const teams = online >= 4 || view.mode === 'teams';
    const key = JSON.stringify([view.players, view.teams, teams, noSeat]);
    if (key === rosterKey) return;
    rosterKey = key;
    const person = (p) => {
      const away = p.online ? '' : ' <em>(away)</em>';
      if (noSeat) return `<li>${esc(p.name)}${away}</li>`;
      const move = teams ? `<button data-do="move_player" data-id="${p.id}" data-keep>${esc(p.name)}${away} <small>move</small></button>` : `<span>${esc(p.name)}${away}</span>`;
      const remove = p.online ? '' : `<button class="x" data-do="remove" data-id="${p.id}" data-keep aria-label="Remove ${esc(p.name)}">Remove</button>`;
      return `<li>${move}${remove}</li>`;
    };
    if (!teams) {
      el.roster.innerHTML = `<div><h3>Here so far (${view.players.length})</h3><ul>${view.players.map(person).join('') || '<li><em>Nobody yet</em></li>'}</ul></div>`;
      return;
    }
    const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.teamInput : null;
    const typed = focused ? document.activeElement.value : null;
    el.roster.innerHTML = ['A', 'B'].map((t) => {
      const head = noSeat ? `<h3>${esc(view.teams[t].name)}</h3>`
        : `<input data-team-input="${t}" maxlength="20" value="${esc(view.teams[t].name)}" aria-label="Team name">`;
      return `<div>${head}<ul>${view.players.filter((p) => p.team === t).map(person).join('')}</ul></div>`;
    }).join('');
    if (focused) { const again = $(`[data-team-input="${focused}"]`); if (again) { again.value = typed; again.focus(); } }
  }

  function render() {
    const view = app.view;
    if (!view) return;
    const you = view.you, can = view.can, r = view.round;
    root.dataset.phase = view.phase;
    root.dataset.role = you ? (you.role || 'player') : screen ? 'screen' : 'new';
    root.dataset.rev = view.rev;
    setText($('[data-brand]'), app.info.name);
    const now = describe(view, app);
    setText(el.now, now.text);
    el.now.classList.toggle('waiting', now.waiting);

    const which = !you && !screen ? 'join' : view.phase === 'lobby' ? 'lobby' : view.phase === 'over' ? 'over' : 'play';
    for (const [name, s] of Object.entries(sections)) s.hidden = name !== which;
    root.dataset.show = which;

    const teams = view.mode === 'teams', playing = which === 'play' || which === 'over';
    $('[data-scores]').hidden = !(teams && playing);
    $('[data-total-wrap]').hidden = !(view.mode === 'together' && playing);
    for (const t of ['A', 'B']) { setText($(`[data-team-name="${t}"]`), view.teams[t].name); setText($(`[data-score="${t}"]`), String(view.teams[t].score)); }
    setText($('[data-total]'), String(view.total));
    setText($('[data-goal]'), which === 'play' ? goalLine(view) : '');
    setText($('[data-me]'), you ? `${you.name}${teams || (view.phase === 'lobby' && view.players.filter((p) => p.online).length >= 4) ? ' · ' + view.teams[you.team].name : ''}` : '');
    el.end.hidden = !(can.end_hold || (view.endHold && you && view.endHold.by === you.id));

    // buttons: shown only when the laptop says this phone may make that move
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
    }

    if (which === 'play') {
      setText($('[data-card-left]'), r.card.left);
      setText($('[data-card-right]'), r.card.right);
      setText($('[data-result]'), view.phase === 'reveal' ? resultLine(view) : '');
      $('[data-do="next"]').textContent = view.phase === 'reveal' && r.result.final ? 'See the result' : 'Next';
      $('[data-bets]').hidden = !can.pick;
      for (const b of $$('[data-side]')) b.classList.toggle('on', !!r.bet && r.bet.side === b.dataset.side);
      const holding = !!(view.hold && you && view.hold.by.includes(you.id));
      el.hold.hidden = !(can.hold || holding);
      setText(el.hold, view.phase === 'bet' ? 'Press and hold to lock the bet' : 'Press and hold to lock the guess');
      el.dial.classList.toggle('drag', canDrag());
      el.dial.classList.toggle('empty', app.markers.size === 0);
      if (!width) measure(); // first time the dial is on screen: do not wait a frame to draw it
      drawArc(); drawMarkers();
    }

    if (which === 'over') $('[data-over]').innerHTML = overLines(view).map((l, i) => (i ? `<p>${esc(l)}</p>` : `<h2>${esc(l)}</h2>`)).join('');

    el.endhold.hidden = !view.endHold;
    if (view.endHold) {
      setText(el.endhold, describe(view, app).text);
      el.endhold.classList.toggle('mine', !!(you && view.endHold.by === you.id));
    }
    soundBtn.hidden = !(screen && !audio);
  }

  function renderConn(status) {
    const lost = status === 'lost';
    el.conn.hidden = !lost;
    root.dataset.conn = status;
    if (lost) setText(el.conn, 'Cannot reach the laptop running the game. Check you are on the same Wi-Fi. Trying again…');
    if (!app.view) setText(el.now, lost ? 'Cannot reach the game.' : 'Finding the game…');
    setText($('[data-brand]'), app.info.name);
  }

  app.on('view', render);
  app.on('markers', drawMarkers);
  app.on('status', renderConn);
  renderConn(app.status);
}
