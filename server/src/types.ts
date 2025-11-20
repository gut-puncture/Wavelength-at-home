export type TeamId = 'A' | 'B';

export interface Player {
  id: string;
  name: string;
  team: TeamId;
  isPsychic: boolean;
  lastSeen: number;
}

export interface Team {
  id: TeamId;
  name: string;
  score: number;
  players: Player[];
}

export interface SpectrumCard {
  leftLabel: string;
  rightLabel: string;
  flipped: boolean;
}

export type RoundState = 'ROUND_START' | 'CLUE' | 'GUESS' | 'REVEAL';

export interface Round {
  index: number;
  activeTeam: TeamId;
  psychicId: string | null;
  card: SpectrumCard | null;
  target: number | null; // 0-100
  suggestions: Record<string, number>; // playerId -> guess
  finalGuess: number | null;
  state: RoundState;
  revealed: boolean;
  startedAt: number;
  revealedAt: number | null;
}

export interface GameState {
  phase: 'LOBBY' | 'ROUND' | 'GAME_OVER';
  teams: {
    A: Team;
    B: Team;
  };
  winningScore: number;
  round: Round;
  deckCursor: number;
  deckOrder: number[];
  lobbyId: string;
}
