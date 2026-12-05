// Canopy: the tree at dusk, its whole crown red. The dial is the crown; the answer is light coming through it.
import { mountLook, wedge, petals } from '/look/kit.js';
import { pointAt } from '/core/dial.js';

const f1 = (n) => n.toFixed(1);
const look = {
  name: 'canopy',
  lockAt: 1, // the lock runs along the crown's edge
  sizes: (w, screen) => (screen
    ? { side: 150, top: 80, base: 34, dot: 17, clear: 26, gap: 8 }
    : { side: w < 330 ? 38 : 44, top: 40, base: 20, dot: 12, clear: 13, gap: 4 }),
  // the crown: a gulmohar is wider than it is tall, a flat umbrella; in flower it is one red mass
  track: (g) => `<path class="crown" d="M${f1(g.cx - g.r)} ${f1(g.cy)}A${f1(g.r)} ${f1(g.r)} 0 0 1 ${f1(g.cx + g.r)} ${f1(g.cy)}Z"/>`,
  // five shafts of light through the crown, the middle one the palest
  target(g, target) {
    let out = '';
    for (const p of petals(target)) {
      const t = pointAt(p.mid, g, g.r * 0.84);
      out += `<g class="petal p${p.pts}" style="--o:${p.order}"><path d="${wedge(g, p.from, p.to, 0, g.r)}"/><text x="${f1(t.x)}" y="${f1(t.y)}">${p.label}</text></g>`;
    }
    return out;
  },
};
export const mount = (root, app) => mountLook(root, app, look);
