import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import type { GameState, TeamId } from './types';
import { Layout } from './components/Layout';
import { LobbyView } from './views/LobbyView';
import { MainBoardView } from './views/MainBoardView';
import { PlayerView } from './views/PlayerView';
import { Button } from './components/Button';

// Initialize socket outside component to avoid reconnection on render
const socketUrl = `http://${window.location.hostname}:3000`;
console.log('Attempting to connect to socket at:', socketUrl);
const socket: Socket = io(socketUrl);

function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [isConnected, setIsConnected] = useState(socket.connected);
  const [viewMode, setViewMode] = useState<'LOBBY' | 'PLAYER' | 'BOARD'>('LOBBY');
  const [playerId, setPlayerId] = useState<string>('');

  useEffect(() => {
    function onConnect() {
      console.log('Socket connected successfully:', socket.id);
      setIsConnected(true);
      setPlayerId(socket.id || '');
    }

    function onDisconnect() {
      console.log('Socket disconnected');
      setIsConnected(false);
    }

    function onConnectError(err: Error) {
      console.error('Socket connection error:', err);
    }

    function onStateUpdate(newState: GameState) {
      console.log('Received state update:', newState);
      setGameState(newState);
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('state_update', onStateUpdate);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('state_update', onStateUpdate);
    };
  }, []);

  useEffect(() => {
    if (!gameState || !playerId) return;

    const isInTeam = gameState.teams.A.players.some(p => p.id === playerId) ||
      gameState.teams.B.players.some(p => p.id === playerId);

    if (gameState.phase === 'LOBBY') {
      if (viewMode !== 'LOBBY') setViewMode('LOBBY');
      return;
    }

    // Game in progress: always route to game views
    if (isInTeam) {
      if (viewMode !== 'PLAYER') setViewMode('PLAYER');
    } else {
      if (viewMode !== 'BOARD') setViewMode('BOARD'); // spectators default to board
    }
  }, [gameState?.phase, viewMode, playerId, gameState?.teams]);

  const handleJoin = (name: string, teamId: TeamId) => {
    socket.emit('join_game', { name, teamId });
    // Don't switch view immediately. LobbyView handles the "joined" state.
    // We will switch to PLAYER view when the game starts via the useEffect above.
  };

  const handleStartGame = () => {
    socket.emit('start_game');
  };

  const handleBecomePsychic = () => {
    socket.emit('become_psychic');
  };

  const handleStartGuessPhase = () => {
    socket.emit('start_guess_phase');
  };

  const handleSubmitSuggestion = (guess: number) => {
    socket.emit('submit_suggestion', { guess });
  };

  const handleLockGuess = () => {
    socket.emit('lock_guess');
  };

  const handleNextRound = () => {
    socket.emit('next_round');
  };

  const handleResetGame = () => {
    socket.emit('reset_game');
  };

  const handleUpdateTeamName = (teamId: TeamId, name: string) => {
    socket.emit('update_team_name', { teamId, name });
  };

  if (!isConnected || !gameState) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-screen">
          <div className="text-2xl font-display animate-pulse">Connecting to Server...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      {viewMode === 'LOBBY' && (
        <div className="flex flex-col gap-4">
          <div className="absolute top-4 right-4 z-50">
            <Button size="sm" variant="ghost" onClick={() => setViewMode('BOARD')}>
              Switch to Main Board
            </Button>
          </div>
          <LobbyView
            gameState={gameState}
            onJoin={handleJoin}
            onStartGame={handleStartGame}
            onUpdateTeamName={handleUpdateTeamName}
            currentPlayerId={playerId}
          />
        </div>
      )}

      {viewMode === 'BOARD' && (
        <MainBoardView gameState={gameState} />
      )}

      {viewMode === 'PLAYER' && (
        <PlayerView
          gameState={gameState}
          playerId={playerId}
          onBecomePsychic={handleBecomePsychic}
          onStartGuessPhase={handleStartGuessPhase}
          onSubmitSuggestion={handleSubmitSuggestion}
          onLockGuess={handleLockGuess}
          onNextRound={handleNextRound}
          onResetGame={handleResetGame}
        />
      )}
    </Layout>
  );
}

export default App;
