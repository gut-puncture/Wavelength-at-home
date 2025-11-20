import fs from 'fs';
import path from 'path';
import { SpectrumCard } from '../types';

const PROMPTS_FILE = path.resolve(__dirname, '..', '..', '..', 'gameplay-prompts-list.md');

const LINE_REGEX = /^\s*\d+\.\s*(.+?)\s*[–—-]\s*(.+)\s*$/;

export function loadDeck(): SpectrumCard[] {
  const raw = fs.readFileSync(PROMPTS_FILE, 'utf-8');
  const lines = raw.split(/\r?\n/);

  const cards: SpectrumCard[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const match = trimmed.match(LINE_REGEX);
    if (match && match[1] && match[2]) {
      cards.push({
        leftLabel: match[1].trim(),
        rightLabel: match[2].trim(),
        flipped: false,
      });
    }
  }

  if (cards.length === 0) {
    throw new Error('No prompts parsed from gameplay-prompts-list.md');
  }

  return cards;
}
