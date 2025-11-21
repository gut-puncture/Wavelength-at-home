import { useSyncExternalStore } from 'react';
import { io, Socket } from 'socket.io-client';
import type { GameState, TeamId } from '../types';

type SocketErrorPayload = { message?: string };

type State = {
  gameState: GameState | null;
  isConnected: boolean;
  playerId: string;
  lastError: string | null;
  toasts: Toast[];
};

type DerivedState = {
  phase: GameState['phase'];
  roundState: GameState['round']['state'];
  activeTeam: TeamId;
  myTeamId: TeamId | null;
  isInTeam: boolean;
  isPsychic: boolean;
};

type StoredProfile = { name: string; teamId: TeamId };
type Toast = { id: string; message: string; type?: 'error' | 'info' };

const PROFILE_KEY = 'wavelength_profile';
const DEFAULT_STATE: State = {
  gameState: null,
  isConnected: false,
  playerId: '',
  lastError: null,
  toasts: [],
};

let socket: Socket | null = null;
let state: State = { ...DEFAULT_STATE };
let derived: DerivedState = computeDerived(state);
let snapshot = { state, derived };
const listeners = new Set<() => void>();
let pendingProfile: StoredProfile | null = null;

function computeDerived(s: State): DerivedState {
  const phase = s.gameState?.phase ?? 'LOBBY';
  const roundState = s.gameState?.round.state ?? 'ROUND_START';
  const activeTeam = s.gameState?.round.activeTeam ?? 'A';
  const myTeam = findMyTeam(s);
  const isPsychic =
    !!s.gameState &&
    !!s.playerId &&
    Object.values(s.gameState.teams).some(team =>
      team.players.some(player => player.id === s.playerId && player.isPsychic),
    );
  return {
    phase,
    roundState,
    activeTeam,
    myTeamId: myTeam,
    isInTeam: myTeam !== null,
    isPsychic,
  };
}

function findMyTeam(s: State): TeamId | null {
  if (!s.gameState || !s.playerId) return null;
  if (s.gameState.teams.A.players.some(p => p.id === s.playerId)) return 'A';
  if (s.gameState.teams.B.players.some(p => p.id === s.playerId)) return 'B';
  return null;
}

function setState(partial: Partial<State> | ((prev: State) => Partial<State>)) {
  const nextPartial = typeof partial === 'function' ? partial(state) : partial;
  state = { ...state, ...nextPartial };
  derived = computeDerived(state);
  snapshot = { state, derived };
  listeners.forEach(listener => listener());
}

function safeLocalStorage(): Storage | null {
  return typeof window === 'undefined' ? null : window.localStorage;
}

function loadProfile(): StoredProfile | null {
  try {
    const store = safeLocalStorage();
    if (!store) return null;
    const raw = store.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.name && (parsed.teamId === 'A' || parsed.teamId === 'B')) {
      return { name: String(parsed.name), teamId: parsed.teamId };
    }
    return null;
  } catch {
    return null;
  }
}

function saveProfile(profile: StoredProfile) {
  const store = safeLocalStorage();
  if (!store) return;
  store.setItem(PROFILE_KEY, JSON.stringify(profile));
}

function pushToast(message: string, type: Toast['type'] = 'error') {
  const toast: Toast = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    message,
    type,
  };
  setState(prev => ({ toasts: [...prev.toasts, toast] }));
}

function resetState() {
  state = { ...DEFAULT_STATE };
  derived = computeDerived(state);
  pendingProfile = null;
  listeners.clear();
  if (socket) {
    socket.disconnect();
  }
  socket = null;
}

function bindSocketEvents(sock: Socket) {
  sock.on('connect', () => {
    setState({ isConnected: true, playerId: sock.id });
    if (pendingProfile) {
      // Autorejoin if we already know the user.
      sock.emit('join_game', pendingProfile);
    }
  });

  sock.on('disconnect', () => {
    setState({ isConnected: false });
  });

  sock.on('state_update', (gameState: GameState) => {
    setState({ gameState, playerId: sock.id, lastError: null });
  });

  sock.on('error', (payload: SocketErrorPayload | string) => {
    const message = typeof payload === 'string' ? payload : payload?.message;
    const msg = message ?? 'Unknown error';
    setState({ lastError: msg });
    pushToast(msg, 'error');
  });
}

function ensureSocket(url?: string) {
  if (socket) return socket;
  const fallback =
    typeof window !== 'undefined'
      ? `http://${window.location.hostname}:3000`
      : undefined;
  const baseUrl = url || import.meta.env.VITE_SOCKET_URL || fallback;
  if (!baseUrl) {
    throw new Error('No socket URL available');
  }
  // Allow polling fallback in case websockets are blocked on the network.
  socket = io(baseUrl, {
    autoConnect: true,
  });
  bindSocketEvents(socket);
  return socket;
}

function emitSafe(event: string, payload?: unknown) {
  const sock = ensureSocket();
  if (!sock) return;
  sock.emit(event, payload ?? {});
}

const actions = {
  connect: (url?: string) => {
    ensureSocket(url || undefined);
  },
  disconnect: () => {
    if (socket) {
      socket.disconnect();
      socket = null;
      setState({ isConnected: false });
    }
  },
  joinGame: (name: string, teamId: TeamId) => {
    const trimmed = name.trim();
    if (!trimmed) {
      setState({ lastError: 'Name is required' });
      return;
    }
    const profile: StoredProfile = { name: trimmed, teamId };
    pendingProfile = profile;
    saveProfile(profile);
    emitSafe('join_game', profile);
  },
  renameTeam: (teamId: TeamId, name: string) =>
    emitSafe('rename_team', { teamId, name: name.trim() || name }),
  startGame: () => emitSafe('start_game'),
  becomePsychic: () => emitSafe('become_psychic'),
  startGuessPhase: () => emitSafe('start_guess_phase'),
  submitSuggestion: (guess: number) => {
    const safeGuess = Number.isFinite(guess) ? Math.min(100, Math.max(0, guess)) : 0;
    emitSafe('submit_suggestion', { guess: safeGuess });
  },
  lockGuess: () => emitSafe('lock_guess'),
  nextRound: () => emitSafe('next_round'),
  resetGame: () => emitSafe('reset_game'),
  dismissToast: (id: string) => setState(prev => ({ toasts: prev.toasts.filter(t => t.id !== id) })),
  autoJoinFromStorage: () => {
    const profile = loadProfile();
    if (!profile) return;
    pendingProfile = profile;
    if (socket && socket.connected) {
      emitSafe('join_game', profile);
    }
  },
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getSnapshot = () => snapshot;

const useSocketStore = () =>
  useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot,
  );

const connect = actions.connect;
const autoJoinFromStorage = actions.autoJoinFromStorage;

const derivedStateAccessor = () => derived;

export const socketStore = {
  get state() {
    return state;
  },
  get derived() {
    return derived;
  },
  derivedStateAccessor,
  subscribe,
  connect,
  disconnect: actions.disconnect,
  joinGame: actions.joinGame,
  renameTeam: actions.renameTeam,
  startGame: actions.startGame,
  becomePsychic: actions.becomePsychic,
  startGuessPhase: actions.startGuessPhase,
  submitSuggestion: actions.submitSuggestion,
  lockGuess: actions.lockGuess,
  nextRound: actions.nextRound,
  resetGame: actions.resetGame,
  dismissToast: actions.dismissToast,
  autoJoinFromStorage,
  __resetForTests: resetState,
  useSocketStore,
};
