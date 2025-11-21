import React from 'react';
import type { GameState } from '../types';
import { Spectrum } from '../components/Spectrum';
import { TeamBadge } from '../components/TeamBadge';
import { Button } from '../components/Button';

interface MainBoardViewProps {
  gameState: GameState;
  onResetGame?: () => void;
  joinUrl?: string;
}

export const MainBoardView: React.FC<MainBoardViewProps> = ({ gameState, onResetGame, joinUrl }) => {
  const roundState = gameState.round.state;
  const activeTeam = gameState.teams[gameState.round.activeTeam];
  const psychicName = activeTeam.players.find(p => p.id === gameState.round.psychicId)?.name || 'Psychic';
  const shareUrl = joinUrl || 'http://localhost:5173';

  const winner =
    gameState.phase === 'GAME_OVER'
      ? gameState.teams.A.score >= gameState.winningScore
        ? 'A'
        : 'B'
      : null;

  const renderRoundContent = () => {
    if (gameState.phase === 'LOBBY') {
      return (
        <div className="text-center animate-fade-in">
          <h2 className="text-5xl font-display text-gradient mb-2">Lobby</h2>
          <p className="text-[var(--color-text-muted)]">Waiting for players to start the game.</p>
        </div>
      );
    }

    if (gameState.phase === 'GAME_OVER' && winner) {
      return (
        <div className="text-center animate-scale-in">
          <h1 className="text-9xl font-display text-gradient mb-8">Game Over</h1>
          <div className="text-4xl text-[var(--color-text-muted)] mb-8">Team {winner} Wins!</div>
          {onResetGame && (
            <Button variant="secondary" size="lg" onClick={onResetGame}>
              Start New Game
            </Button>
          )}
        </div>
      );
    }

    if (roundState === 'ROUND_START') {
      return (
        <div className="text-center animate-scale-in">
          <h2 className="text-6xl font-display mb-6">Round Start</h2>
          <div className="flex items-center justify-center gap-4 text-3xl text-[var(--color-text-muted)]">
            <span>It's</span>
            <TeamBadge teamId={gameState.round.activeTeam} size="md" active />
            <span>'s Turn</span>
          </div>
        </div>
      );
    }

    if (roundState === 'CLUE' || roundState === 'GUESS') {
      return (
        <div className="w-full max-w-5xl animate-fade-in">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-display mb-2">
              <span className="text-[var(--color-text-muted)]">Psychic:</span> {psychicName}
            </h2>
            <p className="text-xl text-[var(--color-text-muted)] animate-pulse">
              {roundState === 'CLUE' ? 'Giving a clue...' : 'Team is guessing (median of suggestions)...'}
            </p>
          </div>

          <div className="scale-125 transform origin-top">
            <Spectrum card={gameState.round.card} target={null} guess={gameState.round.finalGuess} revealed={false} interactive={false} />
          </div>
        </div>
      );
    }

    if (roundState === 'REVEAL') {
      return (
        <div className="w-full max-w-5xl animate-fade-in">
          <div className="text-center mb-12">
            <h2 className="text-5xl font-display text-gradient mb-4">The Reveal</h2>
          </div>
          <div className="scale-125 transform origin-top">
            <Spectrum
              card={gameState.round.card}
              target={gameState.round.target}
              guess={gameState.round.finalGuess}
              revealed={true}
              interactive={false}
            />
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="flex flex-col items-center w-full max-w-7xl mx-auto min-h-screen p-4 md:p-8 overflow-hidden">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between w-full mb-12 glass-panel p-6 rounded-[var(--radius-lg)]">
        <div className="flex items-center gap-4 md:gap-6">
          <TeamBadge teamId="A" size="lg" active={gameState.round.activeTeam === 'A'} />
          <div className="flex flex-col">
            <span className="text-sm font-bold uppercase text-[var(--color-text-muted)] tracking-widest">{gameState.teams.A.name}</span>
            <span className="text-5xl font-display font-bold text-[var(--color-secondary)]">{gameState.teams.A.score}</span>
          </div>
        </div>

        <div className="flex flex-col items-center text-center">
          <h1 className="text-4xl font-display text-gradient tracking-tighter mb-2">Wavelength</h1>
          <div className="text-sm font-bold uppercase tracking-[0.3em] text-[var(--color-text-muted)]">Target: {gameState.winningScore}</div>
        </div>

        <div className="flex items-center gap-4 md:gap-6 text-right justify-center md:justify-end">
          <div className="flex flex-col text-center md:text-right">
            <span className="text-sm font-bold uppercase text-[var(--color-text-muted)] tracking-widest">{gameState.teams.B.name}</span>
            <span className="text-5xl font-display font-bold text-[var(--color-primary)]">{gameState.teams.B.score}</span>
          </div>
          <TeamBadge teamId="B" size="lg" active={gameState.round.activeTeam === 'B'} />
        </div>
      </div>

      <div className="flex-1 w-full flex flex-col justify-center items-center relative">{renderRoundContent()}</div>

      <div className="w-full mt-10 glass-panel p-4 rounded-[var(--radius-md)] border border-[var(--color-border)]">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-[var(--color-text-muted)]">Share this link on Wi-Fi</p>
            <p className="font-mono text-sm text-[var(--color-text)]">{shareUrl}</p>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">
            Friends on the same network can open this URL to join or spectate.
          </p>
        </div>
      </div>
    </div>
  );
};
