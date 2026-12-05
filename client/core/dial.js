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

// geometry() -> { cx, cy, r } in screen pixels. onValue runs inside the touch event itself,
// so the look can move the marker before the very next frame is drawn.
export function attachDrag(el, { geometry, enabled, onValue, onEnd }) {
  el.style.touchAction = 'none';                 // dragging the dial must never scroll the page
  let finger = null;
  // The dial's place on the glass is read at every touch event, so even if the page shifts
  // mid-drag the marker stays under the finger.
  const at = (e) => onValue(valueAt(e.clientX, e.clientY, geometry()));
  el.addEventListener('pointerdown', (e) => {
    if (finger !== null || !enabled() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    finger = e.pointerId;
    try { el.setPointerCapture(finger); } catch { /* pointer already gone */ }
    e.preventDefault();
    at(e);
  });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === finger) at(e); });
  const end = (e) => { if (e.pointerId === finger) { finger = null; if (onEnd) onEnd(); } };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Press-and-hold controls (lock, end game): down() on press, up() on release, cancel or the finger sliding off.
export function attachHold(el, { enabled, down, up }) {
  el.style.touchAction = 'none';
  let finger = null;
  el.addEventListener('pointerdown', (e) => {
    if (finger !== null || !enabled() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    finger = e.pointerId;
    try { el.setPointerCapture(finger); } catch { /* pointer already gone */ }
    e.preventDefault();
    el.classList.add('held');
    down();
  });
  const end = (e) => { if (e.pointerId !== finger) return; finger = null; el.classList.remove('held'); up(); };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  return { release() { if (finger !== null) { finger = null; el.classList.remove('held'); } } };
}
