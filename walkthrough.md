# Walkthrough - Game Start Fix
> [!IMPORTANT]
> **Critical Fix Applied**: The game was failing to start because players were being switched to a "Loading..." screen immediately after joining, losing access to the "Start Game" button.

## Hypotheses & Resolution
The user reported that the game never begins despite players joining. Here are the 3 main hypotheses and the findings:

1.  **The "Loading..." Limbo (CONFIRMED)**:
    *   **Hypothesis**: The frontend was entering a state where it was waiting for something that would never happen.
    *   **Finding**: `App.tsx` was switching users to `PlayerView` immediately upon joining. However, `PlayerView` did not handle the `LOBBY` phase and defaulted to rendering `<div>Loading...</div>`.
    *   **Fix**: Modified `App.tsx` to keep users in the `LobbyView` (which correctly shows the roster and "Start Game" button) until the game actually starts.

2.  **The Missing Start Button (CONFIRMED)**:
    *   **Hypothesis**: The "Start Game" trigger was inaccessible.
    *   **Finding**: Since the "Start Game" button is located in `LobbyView`, and all players were effectively forced out of `LobbyView` into the "Loading..." screen upon joining, no one could start the game.
    *   **Fix**: Ensuring players stay in `LobbyView` until the game starts ensures the host (or any player) can click "Start Game".

3.  **Spectator/State Handling (ADDRESSED)**:
    *   **Hypothesis**: The game logic might be fragile if a user isn't on a team.
    *   **Finding**: `PlayerView` had a check that threw an error if a user wasn't on a team.
    *   **Fix**: Removed this check to allow spectators to watch the game without errors.

## Verification
1.  **Join Game**: Open the game in multiple tabs/devices. Join as different players.
2.  **Observe Lobby**: You should now see the "System Standby" screen with the list of joined players updating in real-time. You should NOT see "Loading...".
3.  **Start Game**: Click "Initialize_Sequence" (Start Game).
4.  **Game Transition**: All connected clients should automatically switch to the Game/Player view.

## Technical Changes
*   **`client/src/App.tsx`**: Removed premature `setViewMode('PLAYER')` in `handleJoin`. Added `useEffect` to switch view only when `gameState.phase` changes.
*   **`client/src/views/PlayerView.tsx`**: Removed strict team check to support spectators.
