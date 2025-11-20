import { GameState, Player, SpectrumCard, TeamId } from '../types';
import { ERRORS } from './errors';
import { loadDeck } from '../deck/loader';
import { shuffle } from '../deck/shuffle';

const WINNING_SCORE_DEFAULT = 10;

export class Game {
  state: GameState;
  private baseDeck: SpectrumCard[];
  private deckOrder: number[];

  constructor() {
    this.baseDeck = loadDeck();
    this.deckOrder = shuffle([...Array(this.baseDeck.length).keys()]);
    this.state = this.initialState();
  }

  private initialState(): GameState {
    return {
      phase: 'LOBBY',
      teams: {
        A: { id: 'A', name: 'Team A', score: 0, players: [] },
        B: { id: 'B', name: 'Team B', score: 0, players: [] },
      },
      winningScore: WINNING_SCORE_DEFAULT,
      round: this.initialRound('A', 1),
      deckCursor: 0,
      deckOrder: this.deckOrder,
      lobbyId: 'HOUSE_PARTY',
    };
  }

  private initialRound(activeTeam: TeamId, index: number) {
    return {
      index,
      activeTeam,
      psychicId: null,
      card: null,
      target: null,
      suggestions: {},
      finalGuess: null,
      state: 'ROUND_START' as const,
      revealed: false,
      startedAt: Date.now(),
      revealedAt: null,
    };
  }

  private resetDeck() {
    this.deckOrder = shuffle([...Array(this.baseDeck.length).keys()]);
    this.state.deckOrder = this.deckOrder;
    this.state.deckCursor = 0;
  }

  private drawCard(): SpectrumCard {
    if (this.baseDeck.length === 0) {
      throw new Error(ERRORS.noCard);
    }
    if (this.state.deckCursor >= this.deckOrder.length) {
      this.resetDeck();
    }
    const idx = this.deckOrder[this.state.deckCursor];
    this.state.deckCursor += 1;
    const base = this.baseDeck[idx];
    const flipped = Math.random() < 0.5;
    return flipped
      ? { leftLabel: base.rightLabel, rightLabel: base.leftLabel, flipped: true }
      : { ...base, flipped: false };
  }

  private randomTarget(): number {
    return Math.floor(Math.random() * 101);
  }

  private computeMedian(values: number[]): number {
    if (values.length === 0) return 50;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 0) {
      return (sorted[mid - 1] + sorted[mid]) / 2;
    }
    return sorted[mid];
  }

  private computePoints(target: number, guess: number): number {
    const diff = Math.abs(target - guess);
    if (diff <= 5) return 4;
    if (diff <= 10) return 3;
    if (diff <= 15) return 2;
    return 0;
  }

  private getPlayer(id: string): Player | undefined {
    return this.state.teams.A.players.find(p => p.id === id)
      || this.state.teams.B.players.find(p => p.id === id);
  }

  private isActiveTeam(playerId: string): boolean {
    const teamId = this.state.round.activeTeam;
    return this.state.teams[teamId].players.some(p => p.id === playerId);
  }

  private guardPhase(expected: GameState['phase'] | 'ROUND_START' | 'CLUE' | 'GUESS' | 'REVEAL') {
    if (expected === 'ROUND_START' || expected === 'CLUE' || expected === 'GUESS' || expected === 'REVEAL') {
      if (this.state.phase !== 'ROUND') throw new Error(ERRORS.invalidPhase);
      if (this.state.round.state !== expected) throw new Error(ERRORS.invalidPhase);
    } else {
      if (this.state.phase !== expected) throw new Error(ERRORS.invalidPhase);
    }
  }

  joinGame(id: string, name: string, teamId: TeamId) {
    if (teamId !== 'A' && teamId !== 'B') return;
    // Rebind if same name+team (case-insensitive)
    const normalized = name.trim().toLowerCase();
    const replace = (players: Player[]) => {
      const existing = players.find(p => p.name.trim().toLowerCase() === normalized);
      if (existing) {
        existing.id = id;
        existing.lastSeen = Date.now();
        existing.isPsychic = false;
        return true;
      }
      return false;
    };
    if (!replace(this.state.teams.A.players) && !replace(this.state.teams.B.players)) {
      // Remove from both teams if old id existed
      this.state.teams.A.players = this.state.teams.A.players.filter(p => p.id !== id);
      this.state.teams.B.players = this.state.teams.B.players.filter(p => p.id !== id);
      const player: Player = { id, name, team: teamId, isPsychic: false, lastSeen: Date.now() };
      this.state.teams[teamId].players.push(player);
    }
  }

  renameTeam(teamId: TeamId, name: string) {
    this.state.teams[teamId].name = name;
  }

  startGame() {
    this.guardPhase('LOBBY');
    if (this.state.teams.A.players.length === 0 || this.state.teams.B.players.length === 0) {
      throw new Error(ERRORS.missingTeams);
    }
    this.resetDeck();
    this.state.teams.A.score = 0;
    this.state.teams.B.score = 0;
    this.state.round = this.initialRound('A', 1);
    this.state.phase = 'ROUND';
  }

  becomePsychic(playerId: string) {
    this.guardPhase('ROUND_START');
    if (!this.isActiveTeam(playerId)) throw new Error(ERRORS.invalidTeam);
    const card = this.drawCard();
    const target = this.randomTarget();
    this.state.round.psychicId = playerId;
    this.state.round.card = card;
    this.state.round.target = target;
    this.state.round.suggestions = {};
    this.state.round.finalGuess = null;
    this.state.round.state = 'CLUE';
    // mark psychic flag
    this.state.teams.A.players.forEach(p => p.isPsychic = (p.id === playerId));
    this.state.teams.B.players.forEach(p => p.isPsychic = (p.id === playerId));
  }

  startGuessPhase(playerId: string) {
    this.guardPhase('CLUE');
    if (this.state.round.psychicId !== playerId) throw new Error(ERRORS.notPsychic);
    this.state.round.state = 'GUESS';
    this.state.round.suggestions = {};
    this.state.round.finalGuess = null;
  }

  submitSuggestion(playerId: string, guess: number) {
    this.guardPhase('GUESS');
    if (!this.isActiveTeam(playerId)) throw new Error(ERRORS.invalidTeam);
    const clamped = Math.min(100, Math.max(0, guess));
    this.state.round.suggestions[playerId] = clamped;
  }

  lockGuess(playerId: string) {
    this.guardPhase('GUESS');
    if (!this.isActiveTeam(playerId)) throw new Error(ERRORS.invalidTeam);
    const suggestions = Object.values(this.state.round.suggestions);
    const finalGuess = this.computeMedian(suggestions);
    this.state.round.finalGuess = finalGuess;
    this.state.round.state = 'REVEAL';
    this.state.round.revealed = true;
    this.state.round.revealedAt = Date.now();
    if (this.state.round.target !== null) {
      const points = this.computePoints(this.state.round.target, finalGuess);
      this.state.teams[this.state.round.activeTeam].score += points;
    }
  }

  nextRound() {
    this.guardPhase('REVEAL');
    const activeTeamScore = this.state.teams[this.state.round.activeTeam].score;
    if (activeTeamScore >= this.state.winningScore) {
      this.state.phase = 'GAME_OVER';
      return;
    }
    const nextTeam: TeamId = this.state.round.activeTeam === 'A' ? 'B' : 'A';
    const nextIndex = this.state.round.index + 1;
    this.state.round = this.initialRound(nextTeam, nextIndex);
    this.state.phase = 'ROUND';
  }

  resetGame() {
    // Keep players and team names, clear scores/round/deck
    const playersA = this.state.teams.A.players;
    const playersB = this.state.teams.B.players;
    const nameA = this.state.teams.A.name;
    const nameB = this.state.teams.B.name;
    this.state = this.initialState();
    this.state.teams.A.players = playersA.map(p => ({ ...p, isPsychic: false }));
    this.state.teams.B.players = playersB.map(p => ({ ...p, isPsychic: false }));
    this.state.teams.A.name = nameA;
    this.state.teams.B.name = nameB;
    this.resetDeck();
  }

  handleDisconnect(playerId: string) {
    // Remove player
    this.state.teams.A.players = this.state.teams.A.players.filter(p => p.id !== playerId);
    this.state.teams.B.players = this.state.teams.B.players.filter(p => p.id !== playerId);
    // If psychic left during CLUE/GUESS, reset round to ROUND_START
    if (this.state.phase === 'ROUND' && (this.state.round.state === 'CLUE' || this.state.round.state === 'GUESS')) {
      if (this.state.round.psychicId === playerId) {
        const active = this.state.round.activeTeam;
        const idx = this.state.round.index;
        this.state.round = this.initialRound(active, idx);
      }
    }
  }
}
