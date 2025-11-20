import { Server, Socket } from 'socket.io';
import { Game } from '../game/Game';

export const registerSocketEvents = (io: Server, socket: Socket, game: Game) => {
  const emitState = () => io.emit('state_update', game.state);
  const emitError = (message: string) => socket.emit('error', { message });

  socket.on('join_game', ({ name, teamId }) => {
    try {
      game.joinGame(socket.id, name, teamId);
      emitState();
    } catch (err: any) {
      emitError(err.message || 'join_game failed');
    }
  });

  socket.on('rename_team', ({ teamId, name }) => {
    try {
      game.renameTeam(teamId, name);
      emitState();
    } catch (err: any) {
      emitError(err.message || 'rename_team failed');
    }
  });

  socket.on('start_game', () => {
    try {
      game.startGame();
      emitState();
    } catch (err: any) {
      emitError(err.message || 'start_game failed');
    }
  });

  socket.on('become_psychic', () => {
    try {
      game.becomePsychic(socket.id);
      emitState();
    } catch (err: any) {
      emitError(err.message || 'become_psychic failed');
    }
  });

  socket.on('start_guess_phase', () => {
    try {
      game.startGuessPhase(socket.id);
      emitState();
    } catch (err: any) {
      emitError(err.message || 'start_guess_phase failed');
    }
  });

  socket.on('submit_suggestion', ({ guess }) => {
    try {
      game.submitSuggestion(socket.id, guess);
      emitState();
    } catch (err: any) {
      emitError(err.message || 'submit_suggestion failed');
    }
  });

  socket.on('lock_guess', () => {
    try {
      game.lockGuess(socket.id);
      emitState();
    } catch (err: any) {
      emitError(err.message || 'lock_guess failed');
    }
  });

  socket.on('next_round', () => {
    try {
      game.nextRound();
      emitState();
    } catch (err: any) {
      emitError(err.message || 'next_round failed');
    }
  });

  socket.on('reset_game', () => {
    try {
      game.resetGame();
      emitState();
    } catch (err: any) {
      emitError(err.message || 'reset_game failed');
    }
  });

  socket.on('disconnect', () => {
    game.handleDisconnect(socket.id);
    emitState();
  });
};
