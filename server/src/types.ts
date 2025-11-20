export type TeamId = 'A' | 'B';

export interface Player {
    id: string;
    name: string;
    team: TeamId;
    isPsychic: boolean;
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
}

export interface Round {
    activeTeam: TeamId;
    psychicId: string | null;
    spectrum: SpectrumCard | null;
    target: number | null; // 0-100
    guess: number | null; // 0-100
    revealed: boolean;
}

export interface GameState {
    lobbyId: string;
    phase: 'LOBBY' | 'GAME_SETUP' | 'ROUND_START' | 'CLUE_PHASE' | 'GUESS_PHASE' | 'REVEAL_PHASE' | 'GAME_OVER';
    teams: {
        A: Team;
        B: Team;
    };
    round: Round;
    winningScore: number;
}
