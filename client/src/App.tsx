import { useEffect, useState } from 'react';
import { socketStore } from './state/socket';
import { Layout } from './components/Layout';
import { LobbyView } from './views/LobbyView';
import { MainBoardView } from './views/MainBoardView';
import { PlayerView } from './views/PlayerView';
import { Button } from './components/Button';
import { ToastStack } from './components/Toast';
import type { TeamId } from './types';

type ViewMode = 'LOBBY' | 'PLAYER' | 'BOARD';

function App() {
  const { state, derived } = socketStore.useSocketStore();
  const gameState = state.gameState;
  const [viewMode, setViewMode] = useState<ViewMode>('LOBBY');
  const [joinUrl, setJoinUrl] = useState('http://localhost:5173');

  useEffect(() => {
    socketStore.connect();
    socketStore.autoJoinFromStorage();
    return () => socketStore.disconnect();
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setJoinUrl(`${window.location.protocol}//${window.location.host}`);
    }
  }, []);

  useEffect(() => {
    if (!gameState) return;
    if (gameState.phase === 'LOBBY') {
      if (viewMode !== 'BOARD') setViewMode('LOBBY');
      return;
    }
    if (derived.isInTeam) {
      if (viewMode !== 'PLAYER') setViewMode('PLAYER');
    } else if (viewMode !== 'BOARD') {
      setViewMode('BOARD');
    }
  }, [gameState, derived.isInTeam, viewMode]);

  const handleJoin = (name: string, teamId: TeamId) => socketStore.joinGame(name, teamId);
  const handleStartGame = () => socketStore.startGame();
  const handleBecomePsychic = () => socketStore.becomePsychic();
  const handleStartGuessPhase = () => socketStore.startGuessPhase();
  const handleSubmitSuggestion = (guess: number) => socketStore.submitSuggestion(guess);
  const handleLockGuess = () => socketStore.lockGuess();
  const handleNextRound = () => socketStore.nextRound();
  const handleResetGame = () => socketStore.resetGame();
  const handleUpdateTeamName = (teamId: TeamId, name: string) => socketStore.renameTeam(teamId, name);

  if (!state.isConnected || !gameState) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-2xl font-display animate-pulse">Connecting to Server...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <ToastStack toasts={state.toasts} onDismiss={socketStore.dismissToast} />

      {viewMode === 'LOBBY' && (
        <LobbyView
          gameState={gameState}
          onJoin={handleJoin}
          onStartGame={handleStartGame}
          onUpdateTeamName={handleUpdateTeamName}
          currentPlayerId={state.playerId}
          onSwitchToBoard={() => setViewMode('BOARD')}
          joinUrl={joinUrl}
        />
      )}

      {viewMode === 'BOARD' && (
        <div className="flex flex-col gap-4">
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => setViewMode('LOBBY')}>
              Back to Lobby
            </Button>
          </div>
          <MainBoardView gameState={gameState} onResetGame={handleResetGame} joinUrl={joinUrl} />
        </div>
      )}

      {viewMode === 'PLAYER' && (
        <PlayerView
          gameState={gameState}
          playerId={state.playerId}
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
