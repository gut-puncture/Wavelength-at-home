import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LobbyView } from './LobbyView';
import type { GameState } from '../types';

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

const lobbyState: GameState = {
  phase: 'LOBBY',
  teams: {
    A: { id: 'A', name: 'Team A', score: 0, players: [{ id: 'p1', name: 'Alice', team: 'A', isPsychic: false, lastSeen: 0 }] },
    B: { id: 'B', name: 'Team B', score: 0, players: [] },
  },
  winningScore: 10,
  round: baseRound,
  deckCursor: 0,
  deckOrder: [],
  lobbyId: 'HOUSE_PARTY',
};

describe('LobbyView', () => {
  it('disables start when a team is empty', () => {
    render(
      <LobbyView
        gameState={lobbyState}
        onJoin={vi.fn()}
        onStartGame={vi.fn()}
        onUpdateTeamName={vi.fn()}
        currentPlayerId="p1"
      />,
    );

    const startButton = screen.getByTestId('start-button');
    expect(startButton).toBeDisabled();
    expect(screen.getByText(/Need at least one player/)).toBeInTheDocument();
  });

  it('enables start when both teams have players', () => {
    const readyState: GameState = {
      ...lobbyState,
      teams: {
        ...lobbyState.teams,
        B: { ...lobbyState.teams.B, players: [{ id: 'p2', name: 'Bob', team: 'B', isPsychic: false, lastSeen: 0 }] },
      },
    };
    render(
      <LobbyView
        gameState={readyState}
        onJoin={vi.fn()}
        onStartGame={vi.fn()}
        onUpdateTeamName={vi.fn()}
        currentPlayerId="p1"
      />,
    );

    const startButton = screen.getByTestId('start-button');
    expect(startButton).toBeEnabled();
  });
});
