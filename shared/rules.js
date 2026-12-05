// The arithmetic of the game. Used by the laptop (to decide) and by phones (to draw the needle).
import { BANDS, BET_POINTS, DIAL_MAX } from './config.js';

// The team's needle rests at the middle marker (the median). With an even
// number of markers it rests halfway between the two middle ones.
export function needle(values) {
  const v = values.slice().sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = v.length >> 1;
  return v.length % 2 ? v[mid] : Math.round((v[mid - 1] + v[mid]) / 2);
}

export function pointsFor(target, guess) {
  const d = Math.abs(target - guess);
  for (const [dist, pts] of BANDS) if (d <= dist) return pts;
  return 0;
}

// The other team bets the target is left or right of the needle.
// Needle exactly on the target: nobody wins the bet.
export function betWins(target, guess, side) {
  if (side === 'left') return target < guess;
  if (side === 'right') return target > guess;
  return false;
}
export const betPoints = (target, guess, side) => (betWins(target, guess, side) ? BET_POINTS : 0);

// Names typed by people: trimmed, inner spaces collapsed, control characters
// dropped, cut to max characters. Returns null when nothing usable is left.
export function cleanName(raw, max) {
  if (typeof raw !== 'string') return null;
  const s = Array.from(raw.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff]/g, ' ')
    .replace(/\s+/g, ' ').trim()).slice(0, max).join('').trim();
  return s.length ? s : null;
}

export const validMarker = (v) => Number.isInteger(v) && v >= 0 && v <= DIAL_MAX;
