// Reads the card files. One card per line: "left end | right end". Lines starting with # are notes.
import { readFileSync } from 'node:fs';

function readDeck(url) {
  const out = [], seen = new Set();
  for (const raw of readFileSync(url, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split('|').map((x) => x.trim());
    if (parts.length !== 2 || !parts[0] || !parts[1]) throw new Error(`Bad card line in ${url.pathname}: "${line}"`);
    const id = (parts[0] + '|' + parts[1]).toLowerCase();
    if (seen.has(id)) throw new Error(`Card appears twice in ${url.pathname}: "${line}"`);
    seen.add(id);
    out.push({ id, left: parts[0], right: parts[1] });
  }
  return out;
}

export function loadCards() {
  return {
    party: readDeck(new URL('../cards/party.txt', import.meta.url)),
    afterHours: readDeck(new URL('../cards/after-hours.txt', import.meta.url)),
  };
}
