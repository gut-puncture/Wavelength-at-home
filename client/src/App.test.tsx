import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from './App';
import type { GameState } from './types';

// Mock socket.io so we can drive connection + state updates manually.
const handlers: Record<string, ((payload?: any) => void)[]> = {};
const mockSocket = {
  id: 'mock-socket-id',
  on: (event: string, cb: (payload?: any) => void) => {
    handlers[event] = handlers[event] || [];
    handlers[event].push(cb);
    return mockSocket;
  },
  emit: () => {},
  disconnect: () => {},
};

vi.mock('socket.io-client', () => ({
  io: vi.fn(() => mockSocket),
  __mockEmit(event: string, payload?: any) {
    for (const cb of handlers[event] || []) {
      cb(payload);
    }
  },
}));

describe('<App /> integration', () => {
  const minimalGameState: GameState = {
    phase: 'LOBBY',
    teams: {
      A: { id: 'A', name: 'Team A', score: 0, players: [] },
      B: { id: 'B', name: 'Team B', score: 0, players: [] },
    },
    winningScore: 10,
    round: {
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
    },
    deckCursor: 0,
    deckOrder: [],
    lobbyId: 'HOUSE_PARTY',
  };

  it('renders the lobby after a socket state update', async () => {
    const { __mockEmit } = (await import('socket.io-client')) as any;

    render(<App />);

    // Simulate socket connection and initial state broadcast.
    act(() => {
      __mockEmit('connect');
      __mockEmit('state_update', minimalGameState);
    });

    await waitFor(() => {
      expect(screen.getByText(/Share this link/i)).toBeInTheDocument();
    });
  });
});
