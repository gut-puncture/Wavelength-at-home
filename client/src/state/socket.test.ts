import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameState } from '../types';
import { socketStore } from './socket';

const mockHandlers: Record<string, ((payload?: any) => void)[]> = {};
const emitted: { event: string; payload: any }[] = [];
const mockSocket = {
  id: 'mock-socket-id',
  connected: false,
  on: (event: string, cb: (payload?: any) => void) => {
    mockHandlers[event] = mockHandlers[event] || [];
    mockHandlers[event].push(cb);
    return mockSocket;
  },
  emit: (event: string, payload: any) => {
    emitted.push({ event, payload });
  },
  disconnect: vi.fn(() => {
    mockSocket.connected = false;
  }),
};

vi.mock('socket.io-client', () => ({
  io: vi.fn(() => mockSocket),
}));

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

const trigger = (event: string, payload?: any) => {
  for (const cb of mockHandlers[event] || []) {
    cb(payload);
  }
};

describe('socketStore', () => {
  beforeEach(() => {
    emitted.length = 0;
    Object.keys(mockHandlers).forEach(k => delete mockHandlers[k]);
    socketStore.__resetForTests();
  });

  it('connects and receives state updates', () => {
    socketStore.connect('http://localhost:3000');
    trigger('connect');
    expect(socketStore.state.isConnected).toBe(true);
    trigger('state_update', minimalGameState);
    expect(socketStore.state.gameState?.phase).toBe('LOBBY');
  });

  it('emits join_game payload when joining', () => {
    socketStore.connect('http://localhost:3000');
    trigger('connect');
    socketStore.joinGame('Alice', 'A');
    const joinEvent = emitted.find(e => e.event === 'join_game');
    expect(joinEvent).toBeTruthy();
    expect(joinEvent?.payload).toEqual({ name: 'Alice', teamId: 'A' });
  });
});
