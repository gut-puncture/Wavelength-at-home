// The plain look: deliberately undesigned. It draws app.view and passes touches to the core.
// A new look replaces this folder; it must keep the data-* hooks listed in docs/PROJECT.md
// ("What every look must provide"), because the robot run plays the game through them.
import { attachDrag, attachHold, pointAt } from '/core/dial.js';
import { describe, resultLine, goalLine, overLines, JOIN_ERRORS } from '/core/status.js';
import { BANDS, DIAL_MAX } from '/shared/config.js';

const TEMPLATE = `
<header class="top">
  <b data-brand></b>
  <span class="me" data-me></span>
  <button class="end" data-end hidden>Hold to end game</button>
</header>
<div class="tally">
  <span class="scores" data-scores hidden><span data-team-name="A"></span> <b data-score="A">0</b> : <b data-score="B">0</b> <span data-team-name="B"></span></span>
  <span class="scores" data-total-wrap hidden>Score <b data-total>0</b></span>
  <span class="goal" data-goal></span>
</div>
<p class="now" data-now aria-live="polite"></p>
<div class="bar off" data-holdbar><i></i></div>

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
  <div class="card"><span data-card-left></span><i>or</i><span data-card-right></span></div>
  <div class="dial" data-dial>
    <svg data-arc aria-hidden="true"></svg>
    <div class="needle" data-needle hidden></div>
    <div data-markers></div>
  </div>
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
const TRACK_INSET = 26; // the marker track sits this many pixels inside the dial's edge

export function mount(root, app) {
  if (!document.querySelector('link[href="/look/plain/look.css"]')) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/look/plain/look.css'; document.head.append(l);
  }
  root.innerHTML = TEMPLATE;
  root.classList.add(app.role);
  const $ = (sel) => root.querySelector(sel);
  const $$ = (sel) => [...root.querySelectorAll(sel)];
  const el = {
    now: $('[data-now]'), dial: $('[data-dial]'), arc: $('[data-arc]'), needle: $('[data-needle]'),
    markers: $('[data-markers]'), hold: $('[data-hold]'), bar: $('[data-holdbar]'), end: $('[data-end]'),
    roster: $('[data-roster]'), conn: $('[data-conn]'), endhold: $('[data-endhold]'), joinErr: $('[data-join-error]'),
    joinName: $('[data-join-name]'), after: $('[data-after]'),
  };
  const sections = Object.fromEntries($$('[data-s]').map((s) => [s.dataset.s, s]));
  const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  let width = 0, rosterKey = '', arcKey = '', holdKey = 0;
  const markerEls = new Map();

  // ----- the dial -----
  const local = () => ({ cx: width / 2, cy: width / 2, r: width / 2 - TRACK_INSET });
  app.geometry = () => {
    const b = el.dial.getBoundingClientRect();
    return { cx: b.left + b.width / 2, cy: b.top + b.width / 2, r: b.width / 2 - TRACK_INSET };
  };
  const canDrag = () => !!(app.view && app.view.phase === 'guess' && app.view.you && app.view.you.role === 'guesser');
  attachDrag(el.dial, { geometry: app.geometry, enabled: canDrag, onValue: (v, at) => app.moveMarker(v, at) });

  function drawMarkers() {
    if (!width || !app.view || !app.view.round) return;
    const g = local(), view = app.view, me = app.me();
    const closest = view.phase === 'reveal' ? view.round.result.closest : null;
    for (const [id, m] of markerEls) if (!app.markers.has(id)) { m.remove(); markerEls.delete(id); }
    for (const [id, v] of app.markers) {
      let m = markerEls.get(id);
      if (!m) {
        m = document.createElement('div');
        m.className = 'marker' + (id === me ? ' mine' : '');
        m.dataset.marker = id;
        const p = view.players.find((q) => q.id === id);
        m.innerHTML = `<span>${esc(id === me ? 'You' : p ? p.name : '?')}</span>`;
        el.markers.append(m);
        markerEls.set(id, m);
      }
      const pt = pointAt(v, g);
      m.style.transform = `translate(${pt.x.toFixed(1)}px,${pt.y.toFixed(1)}px)`;
      m.classList.toggle('closest', id === closest);
    }
    const n = view.round.guess !== null ? view.round.guess : app.needle();
    el.needle.hidden = n === null;
    if (n !== null) el.needle.style.transform = `translate(-50%,-100%) rotate(${((n / DIAL_MAX - 0.5) * 180).toFixed(2)}deg)`;
  }

  function arcPath(g, from, to) {
    const a = pointAt(Math.max(0, from), g), b = pointAt(Math.min(DIAL_MAX, to), g);
    return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}A${g.r} ${g.r} 0 0 1 ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  }
  function drawArc() {
    const view = app.view;
    if (!width || !view || !view.round) return;
    const target = view.round.target;
    const key = width + '/' + target;
    if (key === arcKey) return;
    arcKey = key;
    const g = local(), h = width / 2 + 34;
    let svg = `<path class="track" d="${arcPath(g, 0, DIAL_MAX)}"/>`;
    if (target !== undefined) {
      const shades = ['band2', 'band3', 'band4'];
      BANDS.slice().reverse().forEach(([dist, pts], i) => {
        svg += `<path class="${shades[i]}" d="${arcPath(g, target - dist, target + dist)}"/>`;
        if (i < 2) for (const side of [-1, 1]) {
          const mid = target + side * (dist + BANDS[BANDS.length - 2 - i][0]) / 2;
          if (mid > 0 && mid < DIAL_MAX) { const p = pointAt(mid, g); svg += `<text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}">${pts}</text>`; }
        }
      });
      const p = pointAt(target, g);
      svg += `<text class="bull" x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}">4</text>`;
    }
    el.arc.setAttribute('viewBox', `0 0 ${width} ${h}`);
    el.arc.innerHTML = svg;
  }
  function measure() { // the dial's size on this screen; everything on it is placed from this
    const w = el.dial.clientWidth;
    if (!w || w === width) return;
    width = w; arcKey = '';
    el.dial.style.height = (w / 2 + 34) + 'px';
    el.needle.style.top = (w / 2) + 'px';
    el.needle.style.height = (w / 2 - TRACK_INSET) + 'px';
    drawArc(); drawMarkers();
  }
  new ResizeObserver(measure).observe(el.dial);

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
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = freq; g.gain.value = 0.15;
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + secs);
  }
  app.on('fx', (name, data) => {
    if (app.role === 'screen') {
      if (name === 'lock') beep(440, 0.15);
      if (name === 'reveal') beep(data.points ? 880 : 220, 0.4);
    } else if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) { // browsers refuse to vibrate before the first tap
      navigator.vibrate(name === 'reveal' ? [80, 60, 120] : name === 'turn' ? 200 : 60);
    }
  });

  // ----- drawing a view -----
  function renderRoster(view) {
    const screen = app.role === 'screen' || !view.you;
    const online = view.players.filter((p) => p.online).length;
    const teams = online >= 4 || view.mode === 'teams';
    const key = JSON.stringify([view.players, view.teams, teams, screen]);
    if (key === rosterKey) return;
    rosterKey = key;
    const person = (p) => {
      const away = p.online ? '' : ' <em>(away)</em>';
      if (screen) return `<li>${esc(p.name)}${away}</li>`;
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
      const head = screen ? `<h3>${esc(view.teams[t].name)}</h3>`
        : `<input data-team-input="${t}" maxlength="20" value="${esc(view.teams[t].name)}" aria-label="Team name">`;
      return `<div>${head}<ul>${view.players.filter((p) => p.team === t).map(person).join('')}</ul></div>`;
    }).join('');
    if (focused) { const again = $(`[data-team-input="${focused}"]`); if (again) { again.value = typed; again.focus(); } }
  }

  function render() {
    const view = app.view;
    if (!view) return;
    const you = view.you, can = view.can, r = view.round, screen = app.role === 'screen';
    root.dataset.phase = view.phase;
    root.dataset.role = you ? (you.role || 'player') : screen ? 'screen' : 'new';
    root.dataset.rev = view.rev;
    setText($('[data-brand]'), app.info.name);
    setText(el.now, describe(view, app).text);
    el.now.classList.toggle('waiting', describe(view, app).waiting);

    const which = !you && !screen ? 'join' : view.phase === 'lobby' ? 'lobby' : view.phase === 'over' ? 'over' : 'play';
    for (const [name, s] of Object.entries(sections)) s.hidden = name !== which;

    // header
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
      if (!width) measure(); // first time the dial is on screen: do not wait a frame to draw it
      drawArc(); drawMarkers();
    }

    // the lock filling up, shown on every phone at once
    el.bar.classList.toggle('off', !view.hold); // kept in the layout so the dial never shifts under a finger
    if (view.hold && view.hold.startAt !== holdKey) {
      holdKey = view.hold.startAt;
      const i = el.bar.firstElementChild;
      i.style.animation = 'none'; void i.offsetWidth;
      i.style.animation = `fill ${view.hold.endAt - view.hold.startAt}ms linear ${Math.min(0, view.hold.startAt - app.serverNow())}ms both`;
    }
    if (!view.hold && holdKey) { holdKey = 0; el.bar.firstElementChild.style.animation = 'none'; }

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
