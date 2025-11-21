import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PlayerView } from './PlayerView';
import type { GameState, SpectrumCard } from '../types';

const card: SpectrumCard = { leftLabel: 'Cold', rightLabel: 'Hot', flipped: false };

const baseRound: GameState['round'] = {
  index: 1,
  activeTeam: 'A',
  psychicId: null,
  card: null,
  target: null,
  suggestions: {},
  finalGuess: null,
  state: 'ROUND_START',
  revealed: false,
  startedAt: Date.now(),
  revealedAt: null,
};

const baseState: GameState = {
  phase: 'ROUND',
  teams: {
    A: {
      id: 'A',
      name: 'Team A',
      score: 0,
      players: [
        { id: 'p1', name: 'Alice', team: 'A', isPsychic: false, lastSeen: 0 },
        { id: 'p3', name: 'Ada', team: 'A', isPsychic: false, lastSeen: 0 },
      ],
    },
    B: {
      id: 'B',
      name: 'Team B',
      score: 0,
      players: [{ id: 'p2', name: 'Bob', team: 'B', isPsychic: false, lastSeen: 0 }],
    },
  },
  winningScore: 10,
  round: baseRound,
  deckCursor: 0,
  deckOrder: [],
  lobbyId: 'HOUSE_PARTY',
};

const renderPlayerView = (state: GameState, playerId: string) =>
  render(
    <PlayerView
      gameState={state}
      playerId={playerId}
      onBecomePsychic={vi.fn()}
      onStartGuessPhase={vi.fn()}
      onSubmitSuggestion={vi.fn()}
      onLockGuess={vi.fn()}
      onNextRound={vi.fn()}
      onResetGame={vi.fn()}
    />,
  );

describe('PlayerView', () => {
  it('shows psychic call-to-action during round start for active team', () => {
    renderPlayerView(baseState, 'p1');
    expect(screen.getByText(/I'll be the Psychic/i)).toBeInTheDocument();
    expect(screen.getByText(/Active Team/i)).toBeInTheDocument();
  });

  it('shows waiting message during clue phase for non-psychic on active team', () => {
    const clueState: GameState = {
      ...baseState,
      round: {
        ...baseRound,
        state: 'CLUE',
        activeTeam: 'A',
        psychicId: 'p1',
        card,
        target: 77,
      },
    };
    renderPlayerView(clueState, 'p3');
    expect(screen.getByText(/Waiting for Clue/i)).toBeInTheDocument();
    expect(screen.getByText(/Start Guessing/i)).toBeInTheDocument();
  });

  it('shows suggestion controls for active non-psychic during guess', () => {
    const guessState: GameState = {
      ...baseState,
      round: {
        ...baseRound,
        state: 'GUESS',
        activeTeam: 'A',
        psychicId: 'p1',
        card,
        target: 40,
        suggestions: {},
      },
    };
    renderPlayerView(guessState, 'p3');
    expect(screen.getByText(/Submit Suggestion/i)).toBeInTheDocument();
    expect(screen.getByText(/Lock Final Guess/i)).toBeInTheDocument();
  });

  it('shows game over summary and reset button', () => {
    const gameOverState: GameState = {
      ...baseState,
      phase: 'GAME_OVER',
      teams: {
        ...baseState.teams,
        A: { ...baseState.teams.A, score: 12 },
        B: { ...baseState.teams.B, score: 8 },
      },
    };
    renderPlayerView(gameOverState, 'p2');
    expect(screen.getByText(/Game Over/i)).toBeInTheDocument();
    expect(screen.getByText(/Play Again/i)).toBeInTheDocument();
  });
});
