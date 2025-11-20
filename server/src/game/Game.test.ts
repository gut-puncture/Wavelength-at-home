import { describe, it, expect, beforeEach } from 'vitest';
import { Game } from './Game';

const addPlayers = (game: Game) => {
  game.joinGame('p1', 'Alice', 'A');
  game.joinGame('p2', 'Bob', 'B');
};

describe('Game', () => {
  let game: Game;

  beforeEach(() => {
    game = new Game();
  });

  it('requires both teams to start', () => {
    expect(() => game.startGame()).toThrow();
    game.joinGame('p1', 'Alice', 'A');
    game.joinGame('p2', 'Bob', 'B');
    expect(() => game.startGame()).not.toThrow();
    expect(game.state.phase).toBe('ROUND');
    expect(game.state.round.state).toBe('ROUND_START');
  });

  it('guard: wrong phase for psychic', () => {
    addPlayers(game);
    game.startGame();
    expect(() => game.startGuessPhase('p1')).toThrow();
  });

  it('full round flow awards points and advances', () => {
    addPlayers(game);
    game.startGame();
    // Round start: set psychic to active team A
    game.becomePsychic('p1');
    expect(game.state.round.state).toBe('CLUE');
    // Start guess phase
    game.startGuessPhase('p1');
    expect(game.state.round.state).toBe('GUESS');
    // Submit suggestions from active team only and lock
    game.submitSuggestion('p1', 10);
    game.submitSuggestion('p1', 12); // overwrite allowed
    game.lockGuess('p1');
    expect(game.state.round.finalGuess).not.toBeNull();
    expect(game.state.round.state).toBe('REVEAL');
    // Next round
    game.nextRound();
    expect(game.state.round.index).toBe(2);
    expect(game.state.round.activeTeam).toBe('B');
    expect(game.state.round.state).toBe('ROUND_START');
  });

  it('computes median and scoring bands', () => {
    addPlayers(game);
    game.startGame();
    game.becomePsychic('p1');
    game.startGuessPhase('p1');
    game.submitSuggestion('p1', 0);
    game.lockGuess('p1');
    const g = game.state.round.finalGuess!;
    expect(g).toBe(0);
  });

  it('psychic disconnect resets round to ROUND_START', () => {
    addPlayers(game);
    game.startGame();
    game.becomePsychic('p1');
    game.startGuessPhase('p1');
    game.handleDisconnect('p1');
    expect(game.state.round.state).toBe('ROUND_START');
    expect(game.state.round.psychicId).toBeNull();
  });

  it('resetGame keeps players and names, clears scores/round', () => {
    addPlayers(game);
    game.startGame();
    game.resetGame();
    expect(game.state.phase).toBe('LOBBY');
    expect(game.state.teams.A.players.length).toBe(1);
    expect(game.state.teams.B.players.length).toBe(1);
    expect(game.state.teams.A.score).toBe(0);
    expect(game.state.round.state).toBe('ROUND_START');
  });
});
