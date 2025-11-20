import { describe, it, expect } from 'vitest';
import { loadDeck } from './loader';

describe('loadDeck', () => {
  it('parses prompts file into spectrum cards', () => {
    const deck = loadDeck();
    expect(deck.length).toBeGreaterThan(0);
    for (const card of deck) {
      expect(card.leftLabel).toBeTruthy();
      expect(card.rightLabel).toBeTruthy();
      expect(card.flipped).toBe(false);
    }
  });
});
