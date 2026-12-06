// The dial's arithmetic and its touch handling. Everything is in screen pixels, read fresh
// from the page, so the marker lands under the finger at any screen size.
import { DIAL_MAX } from '/shared/config.js';

// The dial is a half circle: 0 at the left end, DIAL_MAX at the right end, over the top.
export function valueAt(x, y, g) {
  let a = Math.atan2(g.cy - y, x - g.cx);        // 0 = right end, PI = left end, negative = below the base
  if (a < 0) a = x < g.cx ? Math.PI : 0;
  return Math.round((1 - a / Math.PI) * DIAL_MAX);
}
export function angleOf(value) { return Math.PI * (1 - value / DIAL_MAX); }
export function pointAt(value, g, radius = g.r) {
  const a = angleOf(value);
  return { x: g.cx + radius * Math.cos(a), y: g.cy - radius * Math.sin(a) };
}

// A touch can end without the page ever being told (iPhone: the phone locks, a call comes in, the
// system takes the gesture). So no control ever waits for an old finger: a fresh first touch always
// takes over (a second finger laid beside a working one does not), the end of a touch is heard on
// the whole window, and leaving the page ends it too.
function onLeave(stop) {
  addEventListener('blur', stop);
  addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') stop(); });
}
// On an iPhone only a refused touchstart stops the long-press text selection, its callout and the magnifier.
function ownTouch(el) {
  el.style.touchAction = 'none';                 // a finger on this control never scrolls or zooms the page
  el.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

// geometry() -> { cx, cy, r } in screen pixels. onValue runs inside the touch event itself,
// so the look can move the marker before the very next frame is drawn.
export function attachDrag(el, { geometry, enabled, onValue, onEnd }) {
  ownTouch(el);
  let finger = null;
  // The dial's place on the glass is read at every touch event, so even if the page shifts
  // mid-drag the marker stays under the finger.
  const at = (e) => onValue(valueAt(e.clientX, e.clientY, geometry()));
  const stop = () => { if (finger === null) return; finger = null; if (onEnd) onEnd(); };
  el.addEventListener('pointerdown', (e) => {
    if (!enabled() || (e.pointerType === 'mouse' && e.button !== 0) || (finger !== null && !e.isPrimary)) return;
    finger = e.pointerId;
    try { el.setPointerCapture(finger); } catch { /* pointer already gone */ }
    e.preventDefault();
    at(e);
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerId !== finger) return;
    if (enabled()) at(e); else stop();           // the guess was locked under the finger: the marker stays where it was
  });
  const end = (e) => { if (e.pointerId === finger) stop(); };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  onLeave(stop);
}

// Press-and-hold controls (lock, end game): down() on press; up() on release, cancel, the finger
// sliding off the button, or the page being left.
export function attachHold(el, { enabled, down, up }) {
  ownTouch(el);
  const SLACK = 24;                              // a thumb rolls a little while it holds
  let finger = null;
  const stop = () => { if (finger === null) return; finger = null; el.classList.remove('held'); up(); };
  el.addEventListener('pointerdown', (e) => {
    if (!enabled() || (e.pointerType === 'mouse' && e.button !== 0) || (finger !== null && !e.isPrimary)) return;
    finger = e.pointerId;
    try { el.setPointerCapture(finger); } catch { /* pointer already gone */ }
    e.preventDefault();
    el.classList.add('held');
    down();
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerId !== finger) return;
    const b = el.getBoundingClientRect();
    if (!b.width) return;                        // the button went away under the finger (the lock landed)
    if (e.clientX < b.left - SLACK || e.clientX > b.right + SLACK || e.clientY < b.top - SLACK || e.clientY > b.bottom + SLACK) stop();
  });
  const end = (e) => { if (e.pointerId === finger) stop(); };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  onLeave(stop);
  return { release() { if (finger !== null) { finger = null; el.classList.remove('held'); } } };
}
