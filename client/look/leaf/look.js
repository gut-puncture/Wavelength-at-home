// Leaf: the tree after the first rain, in full leaf. The dial is one feathery leaf; the people are the flowers on it.
import { mountLook, arc, wedge, petals } from '/look/kit.js';
import { pointAt } from '/core/dial.js';
import { DIAL_MAX } from '/shared/config.js';

const f1 = (n) => n.toFixed(1);
const STEP = 20; // one pair of leaflets every 2.0 on the dial: 51 pairs, about what one gulmohar leaf carries
const leaflet = (g, v, len, cls = '') => {
  const a = pointAt(v, g, g.r - len), b = pointAt(v, g, g.r + len);
  return `<line class="${cls}" x1="${f1(a.x)}" y1="${f1(a.y)}" x2="${f1(b.x)}" y2="${f1(b.y)}"/>`;
};
const look = {
  name: 'leaf',
  lockAt: 1, // the lock runs along the midrib
  sizes: (w, screen) => (screen
    ? { side: 150, top: 80, base: 34, dot: 16, clear: 30, gap: 8, leaf: 20 }
    : { side: w < 330 ? 38 : 44, top: 40, base: 20, dot: 11, clear: 14, gap: 4, leaf: 8 }),
  // the leaf: a midrib with paired leaflets, which is also a scale fine enough to argue over
  track(g, M) {
    let out = `<path class="rib" d="${arc(g, 0, DIAL_MAX)}"/><g class="leaflets">`;
    for (let v = 0; v <= DIAL_MAX; v += STEP) out += leaflet(g, v, M.leaf);
    return out + '</g>';
  },
  // the answer: light falls on five stretches of the leaf, and the leaflets there open wide
  target(g, target, M) {
    let out = '';
    for (const p of petals(target)) {
      const t = pointAt(p.mid, g, g.r * 0.66);
      let inner = `<path d="${wedge(g, p.from, p.to, g.r * 0.12, g.r - M.leaf * 2.4)}"/>`;
      for (let v = Math.ceil(Math.max(0, p.from) / STEP) * STEP; v <= Math.min(DIAL_MAX, p.to); v += STEP) inner += leaflet(g, v, M.leaf * (1.2 + p.pts * 0.22), 'lit');
      out += `<g class="petal p${p.pts}" style="--o:${p.order}">${inner}<text x="${f1(t.x)}" y="${f1(t.y)}">${p.label}</text></g>`;
    }
    return out;
  },
};
export const mount = (root, app) => mountLook(root, app, look);
