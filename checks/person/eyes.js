// Eyes: everything the run knows about a screen comes from a screenshot or from the words on it.
import { inflateSync } from 'node:zlib';

// A screenshot (PNG, 8 bits per channel) as { w, h, px } with px in RGBA.
export function decode(png) {
  let p = 8, w = 0, h = 0, type = 0;
  const parts = [];
  while (p < png.length) {
    const len = png.readUInt32BE(p), kind = png.toString('latin1', p + 4, p + 8);
    if (kind === 'IHDR') { w = png.readUInt32BE(p + 8); h = png.readUInt32BE(p + 12); type = png[p + 17]; }
    else if (kind === 'IDAT') parts.push(png.subarray(p + 8, p + 8 + len));
    p += len + 12;
  }
  const n = type === 6 ? 4 : 3, raw = inflateSync(Buffer.concat(parts)), row = w * n;
  const px = Buffer.alloc(w * h * 4, 255), cur = Buffer.alloc(row);
  let prev = Buffer.alloc(row);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], line = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1));
    for (let i = 0; i < row; i++) {
      const a = i >= n ? cur[i - n] : 0, b = prev[i], c = i >= n ? prev[i - n] : 0;
      let add = 0;
      if (f === 1) add = a; else if (f === 2) add = b; else if (f === 3) add = (a + b) >> 1;
      else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[i] = (line[i] + add) & 255;
    }
    for (let x = 0; x < w; x++) { px[(y * w + x) * 4] = cur[x * n]; px[(y * w + x) * 4 + 1] = cur[x * n + 1]; px[(y * w + x) * 4 + 2] = cur[x * n + 2]; }
    prev = Buffer.from(cur);
  }
  return { w, h, px };
}

// How many pixels differ visibly between two pictures of the same place.
export function changed(a, b) {
  if (a.w !== b.w || a.h !== b.h) return a.w * a.h;
  let n = 0;
  for (let i = 0; i < a.px.length; i += 4) if (Math.abs(a.px[i] - b.px[i]) + Math.abs(a.px[i + 1] - b.px[i + 1]) + Math.abs(a.px[i + 2] - b.px[i + 2]) > 60) n++;
  return n;
}

// The biggest coloured shape on the screen, as a box. Greys, creams and browns do not count as colour.
// On this game that shape is the dial; on another app it is whatever picture dominates the screen.
export function biggestColouredShape(img) {
  const rows = new Array(img.h).fill(0);
  const strong = (i) => Math.max(img.px[i], img.px[i + 1], img.px[i + 2]) - Math.min(img.px[i], img.px[i + 1], img.px[i + 2]) > 60;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (strong((y * img.w + x) * 4)) rows[y]++;
  let best = null, start = -1;
  for (let y = 0; y <= img.h; y++) {
    const on = y < img.h && rows[y] >= 3;
    if (on && start < 0) start = y;
    if (!on && start >= 0) { if (!best || y - start > best.y1 - best.y0) best = { y0: start, y1: y }; start = -1; }
  }
  if (!best || best.y1 - best.y0 < 40) return null;
  let x0 = img.w, x1 = 0;
  for (let y = best.y0; y < best.y1; y++) for (let x = 0; x < img.w; x++) if (strong((y * img.w + x) * 4)) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
  return { x: x0, y: best.y0, w: x1 - x0 + 1, h: best.y1 - best.y0 };
}

// The part of a picture inside a box.
export function crop(img, c) {
  const x0 = Math.max(0, Math.round(c.x)), y0 = Math.max(0, Math.round(c.y)), w = Math.min(img.w - x0, Math.round(c.width)), h = Math.min(img.h - y0, Math.round(c.height));
  const px = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) img.px.copy(px, y * w * 4, ((y0 + y) * img.w + x0) * 4, ((y0 + y) * img.w + x0 + w) * 4);
  return { w, h, px };
}
