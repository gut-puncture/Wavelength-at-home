import React, { useEffect, useState } from 'react';
import type { GameState } from '../types';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Spectrum } from '../components/Spectrum';
import { TeamBadge } from '../components/TeamBadge';

interface PlayerViewProps {
    gameState: GameState;
    playerId: string;
    onBecomePsychic: () => void;
    onStartGuessPhase: () => void;
    onSubmitSuggestion: (guess: number) => void;
    onLockGuess: () => void;
    onNextRound: () => void;
    onResetGame: () => void;
}

export const PlayerView: React.FC<PlayerViewProps> = ({
    gameState,
    playerId,
    onBecomePsychic,
    onStartGuessPhase,
    onSubmitSuggestion,
    onLockGuess,
    onNextRound,
    onResetGame
}) => {
    const [guess, setGuess] = useState(50);

    const myTeamId = gameState.teams.A.players.find(p => p.id === playerId)?.team ||
        gameState.teams.B.players.find(p => p.id === playerId)?.team;

    const mySuggestion = gameState.round.suggestions?.[playerId];
    const suggestionsCount = Object.keys(gameState.round.suggestions || {}).length;

    useEffect(() => {
        if (typeof mySuggestion === 'number') {
            setGuess(mySuggestion);
        }
    }, [mySuggestion]);

    const isMyTeamActive = gameState.round.activeTeam === myTeamId;
    const isPsychic = gameState.round.psychicId === playerId;
    const psychicName = gameState.teams[gameState.round.activeTeam].players.find(p => p.id === gameState.round.psychicId)?.name || 'Psychic';

    // Helper to render phase-specific content
    const renderContent = () => {
        switch (gameState.phase) {
            case 'ROUND_START':
                return (
                    <div className="text-center space-y-6 animate-fade-in">
                        <h2 className="text-3xl font-display text-gradient">Round Start</h2>
                        <div className="flex justify-center items-center gap-4">
                            <span className="text-[var(--color-text-muted)] uppercase tracking-widest text-sm">Active Team</span>
                            <TeamBadge teamId={gameState.round.activeTeam} size="lg" active />
                        </div>

                        {isMyTeamActive ? (
                            <div className="p-8 bg-[var(--color-bg-card)] rounded-[var(--radius-lg)] border border-[var(--color-border)] shadow-lg">
                                <p className="mb-6 text-lg">Your team needs a Psychic!</p>
                                <Button onClick={onBecomePsychic} className="animate-bounce">
                                    I'll be the Psychic
                                </Button>
                            </div>
                        ) : (
                            <div className="p-8 bg-[var(--color-bg-card)] rounded-[var(--radius-lg)] border border-[var(--color-border)] opacity-80">
                                <p className="text-[var(--color-text-muted)]">Waiting for {gameState.teams[gameState.round.activeTeam].name} to pick a Psychic...</p>
                            </div>
                        )}
                    </div>
                );

            case 'CLUE_PHASE':
                if (isPsychic) {
                    return (
                        <div className="space-y-6 animate-fade-in w-full">
                            <div className="text-center">
                                <h2 className="text-2xl font-display text-[var(--color-secondary)] mb-2">You are the Psychic!</h2>
                                <p className="text-[var(--color-text-muted)]">Give a clue that matches the target position.</p>
                            </div>

                            <Card className="w-full overflow-visible">
                                <Spectrum
                                    card={gameState.round.spectrum}
                                    target={gameState.round.target}
                                    guess={null}
                                    revealed={true} // Psychic sees the target
                                    interactive={false}
                                />
                                <div className="mt-8 text-center p-4 bg-[var(--color-bg-dark)] rounded-[var(--radius-md)] border border-[var(--color-border)]">
                                    <p className="text-sm text-[var(--color-text-muted)] uppercase tracking-widest mb-2">Your Target</p>
                                    <div className="text-4xl font-display font-bold text-[var(--color-primary)]">{gameState.round.target}%</div>
                                </div>
                            </Card>

                            <div className="flex justify-center">
                                <Button onClick={onStartGuessPhase} size="lg">
                                    Start Guessing
                                </Button>
                            </div>
                        </div>
                    );
                }

                return (
                    <div className="space-y-6 animate-fade-in w-full">
                        <div className="text-center">
                            <h2 className="text-2xl font-display text-[var(--color-text-muted)] mb-2">Waiting for Clue</h2>
                            <p className="text-[var(--color-text-muted)]">{psychicName} is preparing the clue. Ask them to hit "Start Guessing" after they speak it.</p>
                        </div>

                        <Card className="w-full opacity-80">
                            <Spectrum
                                card={gameState.round.spectrum}
                                target={null}
                                guess={null}
                                revealed={false}
                                interactive={false}
                            />
                        </Card>
                    </div>
                );

            case 'GUESS_PHASE':
                if (isPsychic) {
                    return (
                        <div className="space-y-6 animate-fade-in w-full">
                            <div className="text-center">
                                <h2 className="text-2xl font-display text-[var(--color-secondary)] mb-2">You are the Psychic</h2>
                                <p className="text-[var(--color-text-muted)]">Your team is submitting suggestions. Lock the final guess when ready.</p>
                            </div>

                            <Card className="w-full overflow-visible">
                                <Spectrum
                                    card={gameState.round.spectrum}
                                    target={gameState.round.target}
                                    guess={gameState.round.finalGuess || null}
                                    revealed={true}
                                    interactive={false}
                                />
                                <div className="mt-8 flex justify-center gap-3 items-center">
                                    <Button onClick={onLockGuess} size="lg" variant="secondary">
                                        Lock Final Guess (median)
                                    </Button>
                                    <div className="text-[var(--color-text-muted)] text-sm">
                                        Suggestions: {suggestionsCount}
                                    </div>
                                </div>
                            </Card>
                        </div>
                    );
                }

                if (isMyTeamActive) {
                    return (
                        <div className="space-y-6 animate-fade-in w-full">
                            <div className="text-center">
                                <h2 className="text-2xl font-display text-[var(--color-primary)] mb-2">Submit Your Suggestion</h2>
                                <p className="text-[var(--color-text-muted)]">Drag the dial and submit. Median of all suggestions becomes the final guess.</p>
                                <div className="mt-2 text-xs uppercase tracking-widest text-[var(--color-text-muted)]">Suggestions so far: {suggestionsCount}</div>
                            </div>

                            <Card className="w-full overflow-visible">
                                <Spectrum
                                    card={gameState.round.spectrum}
                                    target={null} // Hidden for guessers
                                    guess={guess}
                                    revealed={false}
                                    interactive={true}
                                    onGuessChange={setGuess}
                                />
                                <div className="mt-8 flex flex-col gap-3 items-center">
                                    <div className="text-sm text-[var(--color-text-muted)]">
                                        Your last submission: {typeof mySuggestion === 'number' ? `${mySuggestion.toFixed(1)}` : 'none'}
                                    </div>
                                    <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto justify-center">
                                        <Button onClick={() => onSubmitSuggestion(guess)} size="lg" className="shadow-[0_0_30px_rgba(0,242,234,0.4)]">
                                            Submit Suggestion
                                        </Button>
                                        <Button onClick={onLockGuess} size="lg" variant="secondary">
                                            Lock Final Guess
                                        </Button>
                                    </div>
                                </div>
                            </Card>
                        </div>
                    );
                }

                return (
                    <div className="space-y-6 animate-fade-in w-full">
                        <div className="text-center">
                            <h2 className="text-2xl font-display text-[var(--color-text-muted)] mb-2">Spectating</h2>
                            <p className="text-[var(--color-text-muted)]">{psychicName} is leading the round.</p>
                        </div>

                        <Card className="w-full opacity-80">
                            <Spectrum
                                card={gameState.round.spectrum}
                                target={null}
                                guess={gameState.round.finalGuess}
                                revealed={false}
                                interactive={false}
                            />
                        </Card>
                    </div>
                );

            case 'REVEAL_PHASE':
                return (
                    <div className="space-y-6 animate-fade-in w-full">
                        <div className="text-center">
                            <h2 className="text-3xl font-display text-gradient mb-4">The Reveal</h2>
                        </div>

                        <Card className="w-full overflow-visible">
                            <Spectrum
                                card={gameState.round.spectrum}
                                target={gameState.round.target}
                                guess={gameState.round.finalGuess}
                                revealed={true}
                                interactive={false}
                            />
                        </Card>

                        <div className="flex justify-center pt-8">
                            <Button onClick={onNextRound} size="lg" variant="secondary">
                                Next Round
                            </Button>
                        </div>
                    </div>
                );

            case 'GAME_OVER':
                const winner = gameState.teams.A.score >= gameState.winningScore ? 'A' : 'B';
                const isWinner = myTeamId === winner;

                return (
                    <div className="text-center space-y-8 animate-scale-in">
                        <h1 className="text-4xl md:text-6xl font-display text-gradient">Game Over</h1>
                        <div className="p-8 glass-panel rounded-[var(--radius-lg)]">
                            <h2 className="text-4xl font-bold mb-4">
                                {isWinner ? "VICTORY!" : "DEFEAT"}
                            </h2>
                            <p className="text-xl text-[var(--color-text-muted)]">
                                Team {winner} wins!
                            </p>
                        </div>
                        <Button onClick={onResetGame} variant="outline">Play Again</Button>
                    </div>
                );

            default:
                return <div>Loading...</div>;
        }
    };

    return (
        <div className="w-full max-w-4xl mx-auto p-3 md:p-4 pb-20">
            {/* Header with Game Info */}
            <div className="flex justify-between items-center mb-6 md:mb-8 glass-panel p-3 md:p-4 rounded-full sticky top-2 z-50 backdrop-blur-md bg-opacity-90">
                <div className="flex items-center gap-2 md:gap-4">
                    <TeamBadge teamId="A" size="sm" active={gameState.round.activeTeam === 'A'} />
                    <span className="font-display font-bold text-lg md:text-xl">{gameState.teams.A.score}</span>
                </div>

                <div className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-[var(--color-text-muted)] bg-[var(--color-bg-dark)] px-3 py-1 rounded-full border border-[var(--color-border)]">
                    Target: {gameState.winningScore}
                </div>

                <div className="flex items-center gap-2 md:gap-4">
                    <span className="font-display font-bold text-lg md:text-xl">{gameState.teams.B.score}</span>
                    <TeamBadge teamId="B" size="sm" active={gameState.round.activeTeam === 'B'} />
                </div>
            </div>

            {renderContent()}
        </div>
    );
};
