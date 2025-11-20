import React from 'react';
import type { GameState } from '../types';
import { Spectrum } from '../components/Spectrum';
import { TeamBadge } from '../components/TeamBadge';

interface MainBoardViewProps {
    gameState: GameState;
}

export const MainBoardView: React.FC<MainBoardViewProps> = ({ gameState }) => {
    const activeTeam = gameState.teams[gameState.round.activeTeam];
    const psychicName = activeTeam.players.find(p => p.id === gameState.round.psychicId)?.name || 'Psychic';

    return (
        <div className="flex flex-col items-center w-full max-w-7xl mx-auto h-screen p-8 overflow-hidden">
            {/* Scoreboard */}
            <div className="flex justify-between items-center w-full mb-12 glass-panel p-6 rounded-full">
                <div className="flex items-center gap-6">
                    <TeamBadge teamId="A" size="lg" active={gameState.round.activeTeam === 'A'} />
                    <div className="flex flex-col">
                        <span className="text-sm font-bold uppercase text-[var(--color-text-muted)] tracking-widest">{gameState.teams.A.name}</span>
                        <span className="text-5xl font-display font-bold text-[var(--color-secondary)]">{gameState.teams.A.score}</span>
                    </div>
                </div>

                <div className="flex flex-col items-center">
                    <h1 className="text-4xl font-display text-gradient tracking-tighter mb-2">Wavelength</h1>
                    <div className="text-sm font-bold uppercase tracking-[0.3em] text-[var(--color-text-muted)]">
                        Target: {gameState.winningScore}
                    </div>
                </div>

                <div className="flex items-center gap-6 text-right">
                    <div className="flex flex-col">
                        <span className="text-sm font-bold uppercase text-[var(--color-text-muted)] tracking-widest">{gameState.teams.B.name}</span>
                        <span className="text-5xl font-display font-bold text-[var(--color-primary)]">{gameState.teams.B.score}</span>
                    </div>
                    <TeamBadge teamId="B" size="lg" active={gameState.round.activeTeam === 'B'} />
                </div>
            </div>

            {/* Main Game Area */}
            <div className="flex-1 w-full flex flex-col justify-center items-center relative">
                {gameState.phase === 'ROUND_START' && (
                    <div className="text-center animate-scale-in">
                        <h2 className="text-6xl font-display mb-6">Round Start</h2>
                        <div className="flex items-center justify-center gap-4 text-3xl text-[var(--color-text-muted)]">
                            <span>It's</span>
                            <TeamBadge teamId={gameState.round.activeTeam} size="md" active />
                            <span>'s Turn</span>
                        </div>
                    </div>
                )}

                {(gameState.phase === 'CLUE_PHASE' || gameState.phase === 'GUESS_PHASE') && (
                    <div className="w-full max-w-5xl animate-fade-in">
                        <div className="text-center mb-12">
                            <h2 className="text-4xl font-display mb-2">
                                <span className="text-[var(--color-text-muted)]">Psychic:</span> {psychicName}
                            </h2>
                            <p className="text-xl text-[var(--color-text-muted)] animate-pulse">
                                {gameState.phase === 'CLUE_PHASE' ? "Giving a clue..." : "Team is guessing (median of suggestions)..."}
                            </p>
                        </div>

                        <div className="scale-125 transform origin-top">
                            <Spectrum
                                card={gameState.round.spectrum}
                                target={null}
                                guess={gameState.round.finalGuess}
                                revealed={false}
                                interactive={false}
                            />
                        </div>
                    </div>
                )}

                {gameState.phase === 'REVEAL_PHASE' && (
                    <div className="w-full max-w-5xl animate-fade-in">
                        <div className="text-center mb-12">
                            <h2 className="text-5xl font-display text-gradient mb-4">The Reveal</h2>
                        </div>
                        <div className="scale-125 transform origin-top">
                            <Spectrum
                                card={gameState.round.spectrum}
                                target={gameState.round.target}
                                guess={gameState.round.finalGuess}
                                revealed={true}
                                interactive={false}
                            />
                        </div>
                    </div>
                )}

                {gameState.phase === 'GAME_OVER' && (
                    <div className="text-center animate-scale-in">
                        <h1 className="text-9xl font-display text-gradient mb-8">Game Over</h1>
                        <div className="text-4xl text-[var(--color-text-muted)]">
                            Team {gameState.teams.A.score >= gameState.winningScore ? 'A' : 'B'} Wins!
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
