import fs from 'fs';
import path from 'path';
import { GameState, Player, TeamId, SpectrumCard } from './types';

const GAMEPLAY_FILE = path.resolve(__dirname, '..', '..', 'gameplay-prompts-list.md');

const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
};

const parseDeckFromFile = (): SpectrumCard[] => {
    try {
        const raw = fs.readFileSync(GAMEPLAY_FILE, 'utf-8');
        const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        const cards: SpectrumCard[] = [];

        for (const line of lines) {
            const match = line.match(/^\d+\.\s*(.+?)\s*[-–—]\s*(.+)$/);
            if (match && match[1] && match[2]) {
                cards.push({ leftLabel: match[1].trim(), rightLabel: match[2].trim() });
            }
        }

        if (cards.length === 0) {
            console.warn('No spectrum cards parsed from gameplay-prompts-list.md. Check file format.');
        }

        return cards;
    } catch (err) {
        console.error('Failed to load gameplay prompts list:', err);
        return [];
    }
};

const pickShuffledDeck = (base: SpectrumCard[]): SpectrumCard[] => {
    if (base.length === 0) return [];
    return shuffle(base);
};

export class Game {
    state: GameState;
    private baseDeck: SpectrumCard[];
    private deck: SpectrumCard[];
    private deckCursor = 0;

    constructor() {
        this.baseDeck = parseDeckFromFile();
        this.deck = pickShuffledDeck(this.baseDeck);
        this.state = this.getInitialState();
    }

    private getInitialRound(activeTeam: TeamId = 'A') {
        return {
            activeTeam,
            psychicId: null,
            spectrum: null,
            target: null,
            suggestions: {},
            finalGuess: null,
            cardIndex: null,
            revealed: false,
        };
    }

    private getInitialState(): GameState {
        return {
            lobbyId: 'HOUSE_PARTY',
            phase: 'LOBBY',
            teams: {
                A: { id: 'A', name: 'Team A', score: 0, players: [] },
                B: { id: 'B', name: 'Team B', score: 0, players: [] },
            },
            round: this.getInitialRound('A'),
            winningScore: 10,
        };
    }

    private resetDeck() {
        this.deckCursor = 0;
        this.deck = pickShuffledDeck(this.baseDeck);
    }

    private drawNextCard(): { card: SpectrumCard; index: number } | null {
        if (this.deck.length === 0) return null;
        if (this.deckCursor >= this.deck.length) {
            this.resetDeck();
        }

        const index = this.deckCursor;
        const card = this.deck[this.deckCursor];
        this.deckCursor += 1;

        const isFlipped = Math.random() > 0.5;
        return {
            card: isFlipped
                ? { leftLabel: card.rightLabel, rightLabel: card.leftLabel }
                : card,
            index,
        };
    }

    private isPlayerOnActiveTeam(playerId: string) {
        const teamId = this.state.round.activeTeam;
        return this.state.teams[teamId].players.some(p => p.id === playerId);
    }

    private setPsychicFlag(playerId: string) {
        const { A, B } = this.state.teams;
        A.players.forEach(p => (p.isPsychic = p.id === playerId));
        B.players.forEach(p => (p.isPsychic = p.id === playerId));
    }

    addPlayer(id: string, name: string, teamId: TeamId) {
        // Runtime validation for teamId
        if (teamId !== 'A' && teamId !== 'B') {
            console.warn(`Invalid teamId: ${teamId} for player ${name}`);
            return;
        }

        // Remove from existing teams if present
        this.removePlayer(id);

        const newPlayer: Player = { id, name, team: teamId, isPsychic: false };
        this.state.teams[teamId].players.push(newPlayer);
    }

    removePlayer(id: string) {
        this.state.teams.A.players = this.state.teams.A.players.filter(p => p.id !== id);
        this.state.teams.B.players = this.state.teams.B.players.filter(p => p.id !== id);

        // If the psychic leaves during clue/guess, restart the round for that team.
        if (this.state.round.psychicId === id) {
            this.state.round = this.getInitialRound(this.state.round.activeTeam);
            this.state.phase = 'ROUND_START';
        }
    }

    updateTeamName(teamId: TeamId, name: string) {
        this.state.teams[teamId].name = name;
    }

    startGame() {
        const hasTeamA = this.state.teams.A.players.length > 0;
        const hasTeamB = this.state.teams.B.players.length > 0;
        if (!hasTeamA || !hasTeamB) {
            console.warn('Cannot start game without at least one player on each team.');
            return;
        }

        this.resetDeck();

        this.state.phase = 'ROUND_START';
        this.state.teams.A.score = 0;
        this.state.teams.B.score = 0;
        this.state.round = this.getInitialRound('A');
    }

    becomePsychic(playerId: string) {
        if (this.state.phase !== 'ROUND_START') return;

        // Verify player is on active team
        if (!this.isPlayerOnActiveTeam(playerId)) return;

        const draw = this.drawNextCard();
        if (!draw) {
            console.warn('No cards available to draw.');
            return;
        }

        this.state.round.psychicId = playerId;
        this.setPsychicFlag(playerId);

        this.state.round.spectrum = draw.card;
        this.state.round.cardIndex = draw.index;
        this.state.round.target = Math.floor(Math.random() * 101); // 0-100
        this.state.round.suggestions = {};
        this.state.round.finalGuess = null;

        this.state.phase = 'CLUE_PHASE';
    }

    startGuessPhase(playerId: string) {
        if (this.state.phase !== 'CLUE_PHASE') return;
        if (!this.state.round.psychicId) return;
        if (this.state.round.psychicId !== playerId) return; // Only the psychic can start guessing

        this.state.phase = 'GUESS_PHASE';
        this.state.round.suggestions = {};
        this.state.round.finalGuess = null;
    }

    submitSuggestion(playerId: string, guess: number) {
        if (this.state.phase !== 'GUESS_PHASE') return;
        if (!this.isPlayerOnActiveTeam(playerId)) return;

        const clampedGuess = Math.min(100, Math.max(0, guess));
        this.state.round.suggestions[playerId] = clampedGuess;
    }

    lockGuess(playerId: string) {
        if (this.state.phase !== 'GUESS_PHASE') return;
        if (!this.isPlayerOnActiveTeam(playerId)) return;

        const suggestions = Object.values(this.state.round.suggestions || {});
        const finalGuess = suggestions.length > 0 ? this.computeMedian(suggestions) : 50;

        this.state.round.finalGuess = finalGuess;
        this.state.phase = 'REVEAL_PHASE';
        this.state.round.revealed = true;

        this.calculateScore();
    }

    private calculateScore() {
        if (this.state.round.target === null || this.state.round.finalGuess === null) return;

        const diff = Math.abs(this.state.round.target - this.state.round.finalGuess);
        let points = 0;

        // Bands: ≤5 => 4 pts, ≤10 =>3 pts, ≤15 =>2 pts, else 0
        if (diff <= 5) {
            points = 4;
        } else if (diff <= 10) {
            points = 3;
        } else if (diff <= 15) {
            points = 2;
        }

        this.state.teams[this.state.round.activeTeam].score += points;
    }

    private computeMedian(values: number[]) {
        if (values.length === 0) return 50;
        const sorted = [...values].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        if (sorted.length % 2 === 0) {
            return (sorted[mid - 1] + sorted[mid]) / 2;
        }
        return sorted[mid];
    }

    nextRound() {
        if (this.state.phase !== 'REVEAL_PHASE') return;

        // Check win condition
        const activeTeam = this.state.teams[this.state.round.activeTeam];
        if (activeTeam.score >= this.state.winningScore) {
            this.state.phase = 'GAME_OVER';
            return;
        }

        // Switch teams
        const nextTeam = this.state.round.activeTeam === 'A' ? 'B' : 'A';

        this.state.phase = 'ROUND_START';
        this.state.round = this.getInitialRound(nextTeam);
    }

    resetGame() {
        // Keep connected players and team names but reset scores/round/phase
        const playersA = this.state.teams.A.players;
        const playersB = this.state.teams.B.players;
        const teamAName = this.state.teams.A.name;
        const teamBName = this.state.teams.B.name;

        this.state = this.getInitialState();
        this.state.teams.A.players = playersA.map(p => ({ ...p, isPsychic: false }));
        this.state.teams.B.players = playersB.map(p => ({ ...p, isPsychic: false }));
        this.state.teams.A.name = teamAName;
        this.state.teams.B.name = teamBName;
        this.resetDeck();
    }
}
