import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { Game } from './game';
import { TeamId } from './types';

dotenv.config();

const app = express();
app.use(cors());

const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const PORT = parseInt(process.env.PORT || '3000', 10);

// Single game instance for the house party
const game = new Game();

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // Send initial state
    socket.emit('state_update', game.state);

    socket.on('join_game', ({ name, teamId }: { name: string, teamId: TeamId }) => {
        game.addPlayer(socket.id, name, teamId);
        io.emit('state_update', game.state);
    });

    socket.on('update_team', ({ teamId }: { teamId: TeamId }) => {
        // Find player and update (re-add handles move)
        // We need to know the name, or we can just look it up if we stored it better.
        // For simplicity, let's assume the client sends the name again or we find it.
        // Actually, Game.addPlayer removes the ID first, so we just need the name.
        // But we don't have the name here easily unless we store a map of socketId -> name.
        // Let's iterate to find the name.
        let name = 'Unknown';
        const pA = game.state.teams.A.players.find(p => p.id === socket.id);
        const pB = game.state.teams.B.players.find(p => p.id === socket.id);
        if (pA) name = pA.name;
        if (pB) name = pB.name;

        game.addPlayer(socket.id, name, teamId);
        io.emit('state_update', game.state);
    });

    socket.on('update_team_name', ({ teamId, name }: { teamId: TeamId, name: string }) => {
        game.updateTeamName(teamId, name);
        io.emit('state_update', game.state);
    });

    socket.on('start_game', () => {
        game.startGame();
        io.emit('state_update', game.state);
    });

    socket.on('become_psychic', () => {
        game.becomePsychic(socket.id);
        io.emit('state_update', game.state);
    });

    socket.on('start_guess_phase', () => {
        game.startGuessPhase(socket.id);
        io.emit('state_update', game.state);
    });

    socket.on('submit_suggestion', ({ guess }: { guess: number }) => {
        game.submitSuggestion(socket.id, guess);
        io.emit('state_update', game.state);
    });

    socket.on('lock_guess', () => {
        game.lockGuess(socket.id);
        io.emit('state_update', game.state);
    });

    socket.on('next_round', () => {
        game.nextRound();
        io.emit('state_update', game.state);
    });

    socket.on('reset_game', () => {
        game.resetGame();
        io.emit('state_update', game.state);
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        game.removePlayer(socket.id);
        io.emit('state_update', game.state);
    });
});

httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on http://0.0.0.0:${PORT}`);
});
