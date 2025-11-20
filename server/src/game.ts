import { GameState, Player, Team, TeamId, Round, SpectrumCard } from './types';

const SPECTRUM_CARDS: SpectrumCard[] = [
    { leftLabel: 'Unsexy emoji', rightLabel: 'Very sexy or flirty emoji' },
    { leftLabel: 'Total introvert', rightLabel: 'Total extrovert' },
    { leftLabel: 'Very healthy meal', rightLabel: 'Very junk food meal' },
    { leftLabel: 'Only old classic songs', rightLabel: 'Only newest trending songs' },
    { leftLabel: 'Very serious, slow movie', rightLabel: 'Full masala, over the top movie' },
    { leftLabel: 'Very safe feeling activity', rightLabel: 'Very risky feeling activity' },
    { leftLabel: 'Very easy exam', rightLabel: 'Very difficult exam' },
    { leftLabel: 'Very traditional Indian dish', rightLabel: 'Very international or foreign dish' },
    { leftLabel: 'Non spicy snack', rightLabel: 'Very spicy snack' },
    { leftLabel: 'Very serious person', rightLabel: 'Total time pass joker' },
    { leftLabel: 'Private personal diary', rightLabel: 'Front-page national newspaper headline' },
    { leftLabel: 'Simple birthday phone call', rightLabel: 'Full surprise party with decorations and gifts' },
    { leftLabel: 'Basic dal-chawal meal', rightLabel: 'Full thali with starters, mains and sweets and drinks' },
    { leftLabel: 'Free local garden visit', rightLabel: 'Overseas holiday resort stay' },
    { leftLabel: 'Very stable job', rightLabel: 'Very risky job' },
    { leftLabel: 'Very frugal person', rightLabel: 'Very spendthrift person' },
    { leftLabel: 'Very formal conversation', rightLabel: 'Very informal conversation' },
    { leftLabel: 'Very confident person', rightLabel: 'Very under confident person' },
    { leftLabel: 'Auto-rickshaw ride comfort', rightLabel: 'Business class flight comfort' },
    { leftLabel: 'Empty cinema hall', rightLabel: 'Housefull Friday night show' },
    { leftLabel: 'Simple two-ingredient dish', rightLabel: 'Very complex dish with many components' },
    { leftLabel: 'Tiny roadside stall', rightLabel: 'Huge supermarket store' },
    { leftLabel: 'Village bus stand', rightLabel: 'International airport terminal' },
    { leftLabel: 'One-room house', rightLabel: 'Big bungalow with many rooms' },
    { leftLabel: 'Very slow classical song', rightLabel: 'Very fast dance track' },
    { leftLabel: 'One person doing yoga alone in park', rightLabel: 'Thousands of people running in a city marathon' },
    { leftLabel: 'Quiet home study room', rightLabel: 'Stadium during cricket match' },
    { leftLabel: 'Plain cotton kurta', rightLabel: 'Heavy bridal lehenga or sherwani' },
    { leftLabel: 'Plain white wall', rightLabel: 'Wall covered with photos, art and shelves' },
    { leftLabel: 'One saree in cupboard', rightLabel: 'Walk-in wardrobe full of clothes and shoes' },
    { leftLabel: 'One rupee toffee', rightLabel: 'Brand new car' },
    { leftLabel: 'Old basic feature phone', rightLabel: 'Latest flagship smartphone' },
    { leftLabel: 'One plant in balcony', rightLabel: 'Balcony packed with plants like a mini jungle' },
    { leftLabel: 'Boiled potato', rightLabel: 'Deep fried pakoda' },
    { leftLabel: 'Purely liquid food', rightLabel: 'Completely solid dry snack' },
    { leftLabel: 'Ice-cold drink from fridge', rightLabel: 'Boiling hot cup of tea' },
    { leftLabel: 'Plastic stool', rightLabel: 'Recliner sofa' },
    { leftLabel: 'Very dim night bulb', rightLabel: 'Very bright stadium floodlight' },
    { leftLabel: 'Cycle rickshaw speed', rightLabel: 'Express train speed' },
    { leftLabel: 'Clean-shaven face', rightLabel: 'Very long full beard' },
    { leftLabel: 'Simple ballpoint pen', rightLabel: 'Collection of fancy fountain pens' },
    { leftLabel: 'Small photo file on phone', rightLabel: 'Full high-resolution movie file on laptop' },
];

export class Game {
    state: GameState;
    private currentCardIndex = 0;

    constructor() {
        this.state = this.getInitialState();
    }

    private getInitialState(): GameState {
        return {
            lobbyId: 'HOUSE_PARTY',
            phase: 'LOBBY',
            teams: {
                A: { id: 'A', name: 'Team A', score: 0, players: [] },
                B: { id: 'B', name: 'Team B', score: 0, players: [] },
            },
            round: {
                activeTeam: 'A',
                psychicId: null,
                spectrum: null,
                target: null,
                guess: null,
                revealed: false,
            },
            winningScore: 10,
        };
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
    }

    updateTeamName(teamId: TeamId, name: string) {
        this.state.teams[teamId].name = name;
    }

    startGame() {
        this.state.phase = 'ROUND_START';
        this.state.teams.A.score = 0;
        this.state.teams.B.score = 0;
        this.state.round = {
            activeTeam: 'A', // Start with Team A
            psychicId: null,
            spectrum: null,
            target: null,
            guess: null,
            revealed: false,
        };
    }

    becomePsychic(playerId: string) {
        // Verify player is on active team
        const teamId = this.state.round.activeTeam;
        const player = this.state.teams[teamId].players.find(p => p.id === playerId);

        if (!player) return; // Not on active team

        this.state.round.psychicId = playerId;

        // Generate Round Data
        // Use sequential card
        const card = SPECTRUM_CARDS[this.currentCardIndex % SPECTRUM_CARDS.length];
        this.currentCardIndex++;

        // Randomly flip
        const isFlipped = Math.random() > 0.5;
        this.state.round.spectrum = isFlipped
            ? { leftLabel: card.rightLabel, rightLabel: card.leftLabel }
            : card;

        this.state.round.target = Math.floor(Math.random() * 101); // 0-100

        this.state.phase = 'CLUE_PHASE';
    }

    submitGuess(guess: number) {
        this.state.round.guess = guess;
        this.state.phase = 'REVEAL_PHASE';
        this.state.round.revealed = true;

        this.calculateScore();
    }

    private calculateScore() {
        if (this.state.round.target === null || this.state.round.guess === null) return;

        const diff = Math.abs(this.state.round.target - this.state.round.guess);
        let points = 0;

        // Scoring Bands (Total Width / +/- Tolerance):
        // Inner:  4%  (+/- 2)  -> 4 points
        // Middle: 14% (+/- 7)  -> 3 points
        // Outer:  24% (+/- 12) -> 2 points

        // Note: guess can be float (x.5), target is int.
        // diff calculation handles this correctly.

        if (diff <= 2) {
            points = 4;
        } else if (diff <= 7) {
            points = 3;
        } else if (diff <= 12) {
            points = 2;
        }

        this.state.teams[this.state.round.activeTeam].score += points;
    }

    nextRound() {
        // Check win condition
        const activeTeam = this.state.teams[this.state.round.activeTeam];
        if (activeTeam.score >= this.state.winningScore) {
            this.state.phase = 'GAME_OVER';
            return;
        }

        // Switch teams
        const nextTeam = this.state.round.activeTeam === 'A' ? 'B' : 'A';

        this.state.phase = 'ROUND_START';
        this.state.round = {
            activeTeam: nextTeam,
            psychicId: null,
            spectrum: null,
            target: null,
            guess: null,
            revealed: false,
        };
    }

    resetGame() {
        this.state = this.getInitialState();
    }
}
