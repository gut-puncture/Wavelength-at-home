// Bloom: the bare tree in May. Nothing on the screen is red until the answer opens.
import { mountLook, arc, wedge, petals } from '/look/kit.js';
import { pointAt } from '/core/dial.js';

const f1 = (n) => n.toFixed(1);
const look = {
  name: 'bloom',
  lockAt: 1, // the lock thickens the branch itself
  sizes: (w, screen) => (screen
    ? { side: 150, top: 80, base: 34, dot: 17, clear: 30, gap: 8 }
    : { side: w < 330 ? 38 : 44, top: 40, base: 20, dot: 13, clear: 13, gap: 4 }),
  // the branch: one line, the weight of a twig
  track: (g) => `<path class="branch" d="${arc(g, 0, 1000)}"/>`,
  // the flower: five petals from the dial's centre, four red and the middle one pale and streaked
  target(g, target) {
    const r0 = g.r * 0.1, r1 = g.r * 1.06;
    let out = '';
    for (const p of petals(target)) {
      const t = pointAt(p.mid, g, g.r * 0.86);
      let inner = `<path d="${wedge(g, p.from, p.to, r0, r1)}"/>`;
      if (p.pts === 4) { // the streaks on the pale petal point at the exact target, as they point a sunbird at the nectar
        for (const [off, len] of [[0, 0.74], [-14, 0.6], [14, 0.6], [-27, 0.48], [27, 0.48]]) {
          const a = pointAt(target + off, g, g.r * 0.3), b = pointAt(target + off, g, g.r * len);
          inner += `<line x1="${f1(a.x)}" y1="${f1(a.y)}" x2="${f1(b.x)}" y2="${f1(b.y)}"/>`;
        }
      }
      out += `<g class="petal p${p.pts}" style="--o:${p.order}">${inner}<text x="${f1(t.x)}" y="${f1(t.y)}">${p.label}</text></g>`;
    }
    return out;
  },
};
export const mount = (root, app) => mountLook(root, app, look);
