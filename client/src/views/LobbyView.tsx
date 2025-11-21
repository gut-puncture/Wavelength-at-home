import React, { useEffect, useState } from 'react';
import { ArrowRight, Disc, Radio, Terminal, Triangle, Wifi } from 'lucide-react';
import type { GameState, TeamId } from '../types';

interface LobbyViewProps {
  gameState: GameState;
  onJoin: (name: string, teamId: TeamId) => void;
  onStartGame: () => void;
  onUpdateTeamName: (teamId: TeamId, name: string) => void;
  currentPlayerId?: string;
  onSwitchToBoard?: () => void;
  joinUrl?: string;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  gameState,
  onJoin,
  onStartGame,
  onUpdateTeamName,
  currentPlayerId,
  onSwitchToBoard,
  joinUrl,
}) => {
  const [name, setName] = useState('');
  const [selectedTeam, setSelectedTeam] = useState<TeamId | null>(null);
  const [mounted, setMounted] = useState(false);
  const [hasJoined, setHasJoined] = useState(false);
  const shareUrl = joinUrl || 'http://localhost:5173';

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (currentPlayerId) {
      const isPlayerInA = gameState.teams.A.players.some(p => p.id === currentPlayerId);
      const isPlayerInB = gameState.teams.B.players.some(p => p.id === currentPlayerId);
      if (isPlayerInA || isPlayerInB) {
        setHasJoined(true);
      }
    }
  }, [currentPlayerId, gameState]);

  const handleJoin = () => {
    if (name && selectedTeam) {
      onJoin(name, selectedTeam);
      setHasJoined(true);
    }
  };

  const teamAPlayers = gameState.teams.A.players.length;
  const teamBPlayers = gameState.teams.B.players.length;
  const inLobbyPhase = gameState.phase === 'LOBBY';
  const canStartGame = inLobbyPhase && teamAPlayers > 0 && teamBPlayers > 0;
  const startDisabledMessage = !inLobbyPhase
    ? 'Game already in progress.'
    : 'Need at least one player on each team to start.';
  const isGameLive = gameState.phase !== 'LOBBY';

  if (hasJoined) {
    return (
      <div
        className={`w-full max-w-lg mx-auto flex flex-col relative z-10 p-6 transition-opacity duration-1000 ${
          mounted ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="flex flex-col items-center gap-6 mb-12">
          <div className="bg-[#e0e0e0] text-black rounded-full p-1">
            <Radio size={32} strokeWidth={1.5} className="animate-[spin_10s_linear_infinite]" />
          </div>
          <div className="text-center z-10 mix-blend-difference">
            <h1 className="font-display text-4xl font-black tracking-tighter uppercase">
              System
              <br />
              Standby
            </h1>
            <p className="font-mono text-xs text-[#666] tracking-[0.2em] uppercase mt-2">Waiting for players...</p>
          </div>
        </div>

        {!!onSwitchToBoard && (
          <div className="mb-6">
            <button
              onClick={onSwitchToBoard}
              className="w-full py-3 font-mono text-xs uppercase tracking-[0.2em] text-center border border-[#333] hover:border-[#555] transition-colors"
            >
              Switch to Main Board
            </button>
          </div>
        )}

        <div className="space-y-6">
          <div className="border border-[#222] bg-[rgba(0,0,0,0.6)] p-4 rounded-none">
            <div className="flex items-center gap-3">
              <Wifi size={16} className="text-green-400" />
              <div className="flex flex-col">
                <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#666]">Share this link</span>
                <span className="font-mono text-sm text-[#e0e0e0]">{shareUrl}</span>
                <span className="text-[10px] text-[#444] uppercase tracking-[0.25em]">Same Wi-Fi · open in phone browser</span>
              </div>
            </div>
          </div>

          <div className="border border-[#333] p-4 relative">
            <div className="absolute -top-3 left-4 bg-[#050505] px-2 text-xs font-mono text-[#00f0ff] uppercase tracking-widest">
              Freq_A :: {gameState.teams.A.players.length} Units
            </div>
            <div className="space-y-2 mt-2">
              {gameState.teams.A.players.map(p => (
                <div key={p.id} className="flex items-center gap-2 font-mono text-sm text-[#e0e0e0]">
                  <span className="w-2 h-2 bg-[#00f0ff]" />
                  <span>{p.name}</span>
                  {p.id === currentPlayerId && <span className="text-[#666] text-[10px] ml-auto">[YOU]</span>}
                </div>
              ))}
              {gameState.teams.A.players.length === 0 && <div className="text-[#333] text-xs font-mono italic">Scanning...</div>}
            </div>
          </div>

          <div className="border border-[#333] p-4 relative">
            <div className="absolute -top-3 left-4 bg-[#050505] px-2 text-xs font-mono text-[#ff4d00] uppercase tracking-widest">
              Freq_B :: {gameState.teams.B.players.length} Units
            </div>
            <div className="space-y-2 mt-2">
              {gameState.teams.B.players.map(p => (
                <div key={p.id} className="flex items-center gap-2 font-mono text-sm text-[#e0e0e0]">
                  <span className="w-2 h-2 bg-[#ff4d00]" />
                  <span>{p.name}</span>
                  {p.id === currentPlayerId && <span className="text-[#666] text-[10px] ml-auto">[YOU]</span>}
                </div>
              ))}
              {gameState.teams.B.players.length === 0 && <div className="text-[#333] text-xs font-mono italic">Scanning...</div>}
            </div>
          </div>

          <button
            data-testid="start-button"
            onClick={onStartGame}
            disabled={!canStartGame}
            className={`
              w-full py-5 font-mono font-bold text-sm tracking-[0.2em] uppercase flex items-center justify-center gap-4 transition-all duration-300 relative overflow-hidden mt-8
              ${
                !canStartGame
                  ? 'bg-[#111] text-[#333] cursor-not-allowed border border-[#222]'
                  : 'bg-[#e0e0e0] text-black hover:bg-white border border-white glitch-hover'
              }
            `}
          >
            {!canStartGame ? (
              <p className="text-[var(--color-text-muted)] mt-4 animate-pulse text-center">{startDisabledMessage}</p>
            ) : (
              <>
                <span>Initiate_Sequence</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-full max-w-lg mx-auto flex flex-col relative z-10 p-6 transition-opacity duration-1000 ${
        mounted ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <header className="flex justify-between items-center border-b border-[#333] pb-4 mb-8">
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#666]">
          <Wifi size={14} className="text-green-500 animate-pulse" />
          <span>Net_Link: Secure</span>
        </div>
        {isGameLive && (
          <div className="text-[10px] text-[#888] uppercase tracking-[0.2em] font-mono">
            Game in progress — you can still hop in
          </div>
        )}
        {!!onSwitchToBoard && (
          <button
            onClick={onSwitchToBoard}
            className="text-[var(--color-text-muted)] text-xs font-mono uppercase tracking-[0.2em] hover:text-[var(--color-text)] transition-colors"
          >
            View Board
          </button>
        )}
      </header>

      <div className="flex flex-col items-center gap-6 mb-12 relative">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] border border-[#222] rounded-full opacity-50 pointer-events-none flex items-center justify-center">
          <div className="w-[200px] h-[200px] border border-[#222] rounded-full" />
        </div>

        <div className="bg-[#e0e0e0] text-black rounded-full p-1">
          <Radio size={32} strokeWidth={1.5} className="animate-[spin_10s_linear_infinite]" />
        </div>

        <div className="text-center z-10 mix-blend-difference">
          <h1 className="font-display text-5xl md:text-6xl font-black tracking-tighter leading-[0.9] uppercase">
            Wave
            <br />
            Length
          </h1>
          <div className="flex items-center justify-center gap-2 mt-3">
            <span className="h-[1px] w-8 bg-red-500" />
            <p className="font-mono text-xs text-red-500 tracking-[0.2em] uppercase">Psi-Sync Protocol</p>
            <span className="h-[1px] w-8 bg-red-500" />
          </div>
        </div>
      </div>

      <div className="space-y-10 flex-grow">
        <div className="glass-panel p-4 rounded-none border border-[#222]">
          <div className="flex items-center gap-3">
            <Wifi size={16} className="text-green-400" />
            <div className="flex flex-col">
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#666]">Share this link</span>
              <span className="font-mono text-sm text-[#e0e0e0]">{shareUrl}</span>
              <span className="text-[10px] text-[#444] uppercase tracking-[0.25em]">Same Wi-Fi · spectators welcome</span>
            </div>
          </div>
        </div>

        <div className="relative group">
          <label className="block font-mono text-[10px] uppercase tracking-widest text-[#666] mb-2 pl-1 flex justify-between">
            <span>// Subject_Identity</span>
            <span className={`${name ? 'text-green-500' : 'text-[#333]'}`}>{name ? 'DETECTED' : 'WAITING'}</span>
          </label>
          <div className="relative">
            <Terminal className="absolute top-4 left-4 text-[#444] group-focus-within:text-[#e0e0e0] transition-colors" size={18} />
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="CODENAME_REQ"
              className="w-full bg-[#0a0a0a] border border-[#333] text-[#e0e0e0] px-12 py-4 font-mono text-lg focus:outline-none focus:border-[#e0e0e0] focus:ring-1 focus:ring-[#e0e0e0] transition-all placeholder:text-[#333] rounded-none uppercase"
            />
            <div className="absolute top-0 left-0 w-2 h-2 border-t border-l border-[#e0e0e0]" />
            <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-[#e0e0e0]" />
            <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-[#e0e0e0]" />
            <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-[#e0e0e0]" />
          </div>
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase tracking-widest text-[#666] mb-4 pl-1 flex items-center gap-2">
            <span>// Select_Frequency</span>
            <span className="flex-grow h-[1px] bg-[#222]" />
          </label>

          <div className="grid grid-cols-2 gap-4 h-40">
            <div className="flex flex-col gap-2">
              <input
                type="text"
                value={gameState.teams.A.name}
                onChange={e => onUpdateTeamName('A', e.target.value)}
                className="bg-transparent border-b border-[#333] text-[#00f0ff] font-display text-sm text-center focus:outline-none focus:border-[#00f0ff] uppercase tracking-wider"
                placeholder="TEAM A NAME"
              />
              <button
                onClick={() => setSelectedTeam('A')}
                className={`
                  flex-grow relative flex flex-col items-center justify-center gap-2 border transition-all duration-200 group overflow-hidden
                  ${
                    selectedTeam === 'A'
                      ? 'bg-[#00f0ff] border-[#00f0ff] text-black'
                      : 'bg-transparent border-[#333] text-[#666] hover:border-[#666] hover:text-[#888]'
                  }
                `}
              >
                {selectedTeam === 'A' && (
                  <div
                    className="absolute inset-0 opacity-10"
                    style={{ backgroundImage: 'radial-gradient(#000 1px, transparent 0)', backgroundSize: '4px 4px' }}
                  />
                )}

                <div className="flex items-center gap-2 relative z-10">
                  <Triangle size={16} className={`transform rotate-90 ${selectedTeam === 'A' ? 'fill-black' : 'fill-current'}`} />
                  <span className="font-display text-xl font-bold tracking-tighter">JOIN</span>
                </div>

                <span
                  className={`font-mono text-[10px] tracking-widest uppercase relative z-10 ${
                    selectedTeam === 'A' ? 'opacity-100' : 'opacity-0 group-hover:opacity-50 transition-opacity'
                  }`}
                >
                  {selectedTeam === 'A' ? '>> LOCKED <<' : 'Connect'}
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <input
                type="text"
                value={gameState.teams.B.name}
                onChange={e => onUpdateTeamName('B', e.target.value)}
                className="bg-transparent border-b border-[#333] text-[#ff4d00] font-display text-sm text-center focus:outline-none focus:border-[#ff4d00] uppercase tracking-wider"
                placeholder="TEAM B NAME"
              />
              <button
                onClick={() => setSelectedTeam('B')}
                className={`
                  flex-grow relative flex flex-col items-center justify-center gap-2 border transition-all duration-200 group overflow-hidden
                  ${
                    selectedTeam === 'B'
                      ? 'bg-[#ff4d00] border-[#ff4d00] text-black'
                      : 'bg-transparent border-[#333] text-[#666] hover:border-[#666] hover:text-[#888]'
                  }
                `}
              >
                {selectedTeam === 'B' && (
                  <div
                    className="absolute inset-0 opacity-10"
                    style={{ backgroundImage: 'radial-gradient(#000 1px, transparent 0)', backgroundSize: '4px 4px' }}
                  />
                )}

                <div className="flex items-center gap-2 relative z-10">
                  <Disc size={16} className={`${selectedTeam === 'B' ? 'animate-spin' : ''}`} />
                  <span className="font-display text-xl font-bold tracking-tighter">JOIN</span>
                </div>

                <span
                  className={`font-mono text-[10px] tracking-widest uppercase relative z-10 ${
                    selectedTeam === 'B' ? 'opacity-100' : 'opacity-0 group-hover:opacity-50 transition-opacity'
                  }`}
                >
                  {selectedTeam === 'B' ? '>> LOCKED <<' : 'Connect'}
                </span>
              </button>
            </div>
          </div>
        </div>

        <button
          onClick={handleJoin}
          disabled={!name || !selectedTeam}
          className={`
            w-full py-5 font-mono font-bold text-sm tracking-[0.2em] uppercase flex items-center justify-center gap-4 transition-all duration-300 relative overflow-hidden
            ${
              !name || !selectedTeam
                ? 'bg-[#111] text-[#333] cursor-not-allowed border border-[#222]'
                : 'bg-[#e0e0e0] text-black hover:bg-white border border-white glitch-hover'
            }
          `}
        >
          {!name || !selectedTeam ? (
            <span>Awaiting_Inputs...</span>
          ) : (
            <>
              <span>Initialize_Game</span>
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </div>

      <div className="mt-12 text-center border-t border-[#222] pt-6">
        <p className="font-mono text-[10px] text-[#444] uppercase tracking-wider hover:text-[#666] cursor-pointer transition-colors">
          // System_Status: Add_More_Players [+]
        </p>
      </div>
    </div>
  );
};
