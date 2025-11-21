import { Server, Socket } from 'socket.io';
import { Game } from '../game/Game';
import { TeamId } from '../types';

export const registerSocketEvents = (io: Server, socket: Socket, game: Game) => {
  const emitState = () => io.emit('state_update', game.state);
  const emitError = (message: string) => socket.emit('error', { message });

  const handle = (event: string, fn: () => void) => {
    try {
      fn();
      emitState();
    } catch (err: any) {
      emitError(err?.message || `${event} failed`);
    }
  };

  socket.on('join_game', (payload?: { name?: string; teamId?: TeamId }) => {
    const { name, teamId } = payload || {};
    if (typeof name !== 'string' || (teamId !== 'A' && teamId !== 'B')) {
      emitError('join_game failed: invalid payload');
      return;
    }
    handle('join_game', () => game.joinGame(socket.id, name, teamId));
  });

  socket.on('rename_team', (payload?: { teamId?: TeamId; name?: string }) => {
    const { teamId, name } = payload || {};
    if (typeof name !== 'string' || (teamId !== 'A' && teamId !== 'B')) {
      emitError('rename_team failed: invalid payload');
      return;
    }
    handle('rename_team', () => game.renameTeam(teamId, name));
  });

  // Backwards compatibility for legacy clients
  socket.on('update_team_name', (payload?: { teamId?: TeamId; name?: string }) => {
    const { teamId, name } = payload || {};
    if (typeof name !== 'string' || (teamId !== 'A' && teamId !== 'B')) {
      emitError('update_team_name failed: invalid payload');
      return;
    }
    handle('update_team_name', () => game.renameTeam(teamId, name));
  });

  socket.on('start_game', () => handle('start_game', () => game.startGame()));

  socket.on('become_psychic', () => handle('become_psychic', () => game.becomePsychic(socket.id)));

  socket.on('start_guess_phase', () => handle('start_guess_phase', () => game.startGuessPhase(socket.id)));

  socket.on('submit_suggestion', (payload?: { guess?: number | string }) => {
    const guessValue = typeof payload?.guess === 'number' ? payload.guess : Number(payload?.guess);
    if (!Number.isFinite(guessValue)) {
      emitError('submit_suggestion failed: invalid guess');
      return;
    }
    handle('submit_suggestion', () => game.submitSuggestion(socket.id, guessValue));
  });

  socket.on('lock_guess', () => handle('lock_guess', () => game.lockGuess(socket.id)));

  socket.on('next_round', () => handle('next_round', () => game.nextRound()));

  socket.on('reset_game', () => handle('reset_game', () => game.resetGame()));

  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
    game.handleDisconnect(socket.id);
    emitState();
  });
};
