import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MainBoardView } from './MainBoardView';
import type { GameState, SpectrumCard } from '../types';

const card: SpectrumCard = { leftLabel: 'Cheap', rightLabel: 'Expensive', flipped: false };

const baseRound: GameState['round'] = {
  index: 1,
  activeTeam: 'A',
  psychicId: 'p1',
  card,
  target: 42,
  suggestions: {},
  finalGuess: null,
  state: 'CLUE',
  revealed: false,
  startedAt: Date.now(),
  revealedAt: null,
};

const baseState: GameState = {
  phase: 'ROUND',
  teams: {
    A: { id: 'A', name: 'Team A', score: 4, players: [{ id: 'p1', name: 'Alice', team: 'A', isPsychic: true, lastSeen: 0 }] },
    B: { id: 'B', name: 'Team B', score: 2, players: [{ id: 'p2', name: 'Bob', team: 'B', isPsychic: false, lastSeen: 0 }] },
  },
  winningScore: 10,
  round: baseRound,
  deckCursor: 0,
  deckOrder: [],
  lobbyId: 'HOUSE_PARTY',
};

describe('MainBoardView', () => {
  it('hides target bands before reveal', () => {
    const { queryByTestId } = render(<MainBoardView gameState={baseState} />);
    expect(queryByTestId('target-bands')).toBeNull();
  });

  it('shows target bands and guess in reveal', () => {
    const revealState: GameState = {
      ...baseState,
      round: { ...baseRound, state: 'REVEAL', finalGuess: 60, revealed: true },
    };
    const { getByTestId } = render(<MainBoardView gameState={revealState} />);
    expect(getByTestId('target-bands')).toBeInTheDocument();
    expect(getByTestId('needle').getAttribute('style')).toContain('rotate(18');
  });

  it('displays team names and scores', () => {
    render(<MainBoardView gameState={baseState} />);
    expect(screen.getByText('Team A')).toBeInTheDocument();
    expect(screen.getByText('Team B')).toBeInTheDocument();
    expect(screen.getByText(String(baseState.teams.A.score))).toBeInTheDocument();
    expect(screen.getByText(String(baseState.teams.B.score))).toBeInTheDocument();
  });
});
