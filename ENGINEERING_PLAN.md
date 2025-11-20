# Wavelength Scratch Rebuild – Exhaustive Engineering Plan (No Ambiguity)
One lobby, one game, LAN only. Prompts from `gameplay-prompts-list.md`. Product rules per `requirements-to-flesh-out.md`. Visual tone per `frontend-instructions.md`. Server is authoritative; all logic on server; client is a renderer with input intents.

---

## 0) Repository Layout (to create)
- Root: `SPECIFICATION.md`, `ENGINEERING_PLAN.md`, `requirements-to-flesh-out.md`, `gameplay-prompts-list.md`, `frontend-instructions.md`.
- `server/`
  - `package.json`, `tsconfig.json`, `vitest.config.ts`
  - `src/types.ts` (canonical contracts; copied to client)
  - `src/deck/loader.ts` (parse prompts), `src/deck/shuffle.ts` (Fisher–Yates)
  - `src/game/Game.ts` (state machine and logic), `src/game/errors.ts` (error strings)
  - `src/socket/events.ts` (bind socket events to Game), `src/index.ts` (Express + Socket.IO bootstrap)
- `client/`
  - `package.json`, `vite.config.ts`, `tsconfig*.json`, `tailwind/postcss` configs, `vitest.config.ts`, `setupTests.ts`
  - `src/types.ts` (copied from server), `src/state/socket.ts` (connection + store)
  - `src/components/` (Spectrum, Button, Card, TeamBadge, Layout, Toast)
  - `src/views/` (LobbyView, PlayerView, MainBoardView)
  - `src/theme/` (tokens/styles from frontend instructions)

---

## 1) Data Model (canonical shapes)
```ts
type TeamId = 'A' | 'B';

interface Player { id: string; name: string; team: TeamId; isPsychic: boolean; lastSeen: number; }
interface Team { id: TeamId; name: string; score: number; players: Player[]; }
interface SpectrumCard { leftLabel: string; rightLabel: string; flipped: boolean; }
type RoundState = 'ROUND_START' | 'CLUE' | 'GUESS' | 'REVEAL';

interface Round {
  index: number;
  activeTeam: TeamId;
  psychicId: string | null;
  card: SpectrumCard | null;
  target: number | null;                // int 0–100
  suggestions: Record<string, number>;  // playerId -> 0–100
  finalGuess: number | null;            // median(suggestions) or 50 fallback
  state: RoundState;
  revealed: boolean;
  startedAt: number;                    // ms epoch
  revealedAt: number | null;            // ms epoch
}

interface GameState {
  phase: 'LOBBY' | 'ROUND' | 'GAME_OVER';
  teams: { A: Team; B: Team };
  winningScore: number;                 // default 10
  round: Round;
  deckCursor: number;
  deckOrder: number[];                  // indices into baseDeck
  lobbyId: string;                      // constant 'HOUSE_PARTY'
}
```
Scoring bands: diff ≤5 → 4 pts; ≤10 → 3 pts; ≤15 → 2 pts; else 0. Visual band widths must match these diffs.

---

## 2) Deck Management (server)
- Parse `gameplay-prompts-list.md` lines `N. left – right` (support -, –, —). Trim whitespace.
- Keep `baseDeck: {leftLabel, rightLabel}`.
- On start/reset: generate `deckOrder = shuffle(indices)`, `deckCursor = 0`.
- Draw card: if `deckCursor >= deckOrder.length`, reshuffle fresh order and reset cursor. Select `card = baseDeck[deckOrder[deckCursor]]`, increment cursor. Flip with 50% probability (swap labels, set `flipped`).
- Tests: parser returns all prompts, shuffle preserves set, draw reshuffles after exhaustion, flip toggles labels.

---

## 3) Game State Machine (server authoritative)
Public methods (all emit state on success; otherwise throw Error/return failure):
- `joinGame(id, name, teamId)`
- `renameTeam(teamId, name)`
- `startGame()`
- `becomePsychic(playerId)`
- `startGuessPhase(playerId)` // psychic only
- `submitSuggestion(playerId, guess)` // active team only
- `lockGuess(playerId)` // active team only
- `nextRound()`
- `resetGame()`
- `handleDisconnect(playerId)`

Phase rules (strict):
- **LOBBY**: allow `joinGame`, `renameTeam`, `startGame`, `resetGame`. `startGame` requires ≥1 player in each team; sets phase='ROUND', round.index=1, activeTeam='A', round.state='ROUND_START', scores=0.
- **ROUND_START**: only active-team `becomePsychic` allowed.
- **CLUE**: server already set `card+target` on `becomePsychic`; only psychic may `startGuessPhase`.
- **GUESS**: active-team may `submitSuggestion` (clamp 0–100; latest wins per player); any active-team may `lockGuess`. On lock: compute `finalGuess = median(suggestions)` else 50; compute points via bands; add to active team; set round.state='REVEAL', revealed=true, revealedAt=now.
- **REVEAL**: only `nextRound`. If active team score ≥ winningScore ⇒ phase='GAME_OVER'; else round.index++, activeTeam swap (A↔B), reset round to ROUND_START (card/target cleared, suggestions cleared).
- **GAME_OVER**: only `resetGame` (keeps players/team names, resets scores, reshuffles deck, phase='LOBBY', activeTeam resets to 'A').
- **Disconnect**: always remove player. If they were psychic during CLUE/GUESS, reset current round to ROUND_START (same activeTeam, index unchanged). If they were sole player in a team, game can continue but start rules require ≥1 per team for new games.
- Reconnect: if `joinGame` arrives with same name (case-insensitive trimmed) and team match, replace id on that player; else add new.

Internal helpers:
- `computePoints(diff)`, `computeMedian(values)`, `isActiveTeam(playerId)`, `guardPhase(expected)`, `resetRound(activeTeam)`, `drawCard()`, `randomTarget()`.

Tests (Vitest):
- Guards reject invalid phase/team actions.
- scoring points for diff cases 0/5/6/10/11/15/16.
- median odd/even/single/empty (=50).
- deck draw reshuffles after exhaustion.
- startGame blocked if teams empty.
- lockGuess not allowed outside GUESS.
- nextRound not allowed outside REVEAL.
- psychic disconnect in CLUE/GUESS resets round to ROUND_START.
- resetGame keeps players/names, clears scores/round/deck cursor.

---

## 4) Socket API (exact)
- Client → Server events:
  - `join_game` `{name, teamId}`
  - `rename_team` `{teamId, name}`
  - `start_game`
  - `become_psychic`
  - `start_guess_phase`
  - `submit_suggestion` `{guess}`
  - `lock_guess`
  - `next_round`
  - `reset_game`
- Server → Client events:
  - `state_update` `GameState` (full snapshot every mutation + on connect)
  - `error` `{message}` (phase/team validation failures, missing prerequisites)
- Socket wiring: each handler calls Game method, catches errors, emits `error` to requester, always emits `state_update` on success.

---

## 5) Client Application (deterministic behavior)
- **State layer (`state/socket.ts`)**
  - Connect to server; store `gameState`, `playerId`, `isConnected`.
  - Derived selectors: `isInTeam`, `myTeamId`, `isPsychic`, `roundState`, `phase`, `activeTeam`.
  - Emit helpers for all socket events; handle `error` to show toast.

- **Routing rule**
  - If `phase === 'LOBBY'` ⇒ show `LobbyView`.
  - Else if `isInTeam` ⇒ show `PlayerView`.
  - Else ⇒ show `MainBoardView` (spectator), with optional toggle to join form.

- **Views**
  - `LobbyView`:
    - Inputs: name, team select; team rename text fields (anyone).
    - Roster lists per team; highlight self.
    - Start button enabled only if phase=LOBBY and both teams have ≥1 player; disabled state shows reason.
    - If phase≠LOBBY (late joiner), show “Game already in progress” and offer Board/Join toggle.
  - `PlayerView` (phase-specific):
    - ROUND_START: active team shows “Become Psychic”; others see waiting panel.
    - CLUE:
      - Psychic: shows card labels + target value, “Start Guessing” CTA.
      - Others: waiting message instructing psychic to start.
    - GUESS:
      - Psychic: sees card+target, suggestion count, “Lock Final Guess (median)”.
      - Active non-psychic: interactive Spectrum (mouse + touch), “Submit Suggestion”, “Lock Final Guess”; shows last submitted value; shows total suggestion count.
      - Inactive team: spectrum read-only, no controls.
    - REVEAL: spectrum shows guess + target + bands; text shows points earned; button “Next Round”.
    - GAME_OVER: winner banner (team name), scores, “Start New Game” (reset).
  - `MainBoardView`:
    - Always: team names, scores, winningScore, active team badge, psychic name if set.
    - ROUND_START: headline “Team X pick a Psychic”.
    - CLUE/GUESS: spectrum with guess pointer (finalGuess if available), labels; target hidden.
    - REVEAL: reveal animation (target slides/fades in, bands glow); points text.
    - GAME_OVER: winner banner, reset CTA.

- **Components**
  - `Spectrum`: props `{card, target, guess, revealed, interactive, onGuessChange}`; curved dial; bands sized for 5/10/15 diff; clamps 0–100; supports mouse/touch drag; uses CSS transitions for needle and reveal.
  - `Button`, `Card`, `Layout`, `TeamBadge`, `Toast` per theme guidelines (expressive fonts/colors, non-default UI).

- **Styling**
  - Follow `frontend-instructions.md`: bold/expressive typography, gradients, motion on reveal (bands pulse, target slide), responsive for mobile/desktop.

---

## 6) Build & Scripts (explicit)
- **Server package.json**:
  - deps: `express`, `socket.io`, `cors`, `typescript`, `ts-node`, `ts-node-dev`, `dotenv` (optional)
  - devDeps: `@types/express`, `@types/node`, `@types/cors`, `@types/socket.io`, `vitest`
  - scripts: `"dev": "ts-node-dev --respawn src/index.ts"`, `"build": "tsc -p tsconfig.json"`, `"test": "vitest run"`
- **Client package.json**:
  - deps: `react`, `react-dom`, `socket.io-client`, `clsx`, `tailwind-merge`
  - devDeps: `vite`, `typescript`, `@vitejs/plugin-react`, `tailwindcss`, `postcss`, `autoprefixer`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@types/*`
  - scripts: `"dev": "vite"`, `"build": "tsc -b && vite build"`, `"test": "vitest run"`, `"lint": "eslint ."` (optional)

---

## 7) Implementation Steps (fine-grained, commit each)
1) **Server bootstrap**: set up tsconfig, package scripts, Express+Socket.IO skeleton, health route, CORS open for LAN; confirm `npm run dev` works.
2) **Types**: implement `src/types.ts` with canonical interfaces; export from `index.ts` for client copying.
3) **Deck**: `loader.ts` parse prompts; `shuffle.ts` Fisher–Yates; tests for parser/shuffle; export `loadDeck`, `shuffleOrder`.
4) **Game class**: implement state shape, guards, scoring, median, deck draw, reconnect/psychic disconnect handling; full Vitest coverage per section 3.
5) **Socket wiring**: implement `events.ts` mapping all socket events to Game methods with guard errors; emit `state_update` and `error`; manual socket-client sanity.
6) **Client bootstrap**: Vite React TS + Tailwind theme per guidelines; copy `types.ts` from server; ensure `npm run build` passes.
7) **Socket state**: `state/socket.ts` with connection, state store, derived selectors, emit helpers, error toasts.
8) **LobbyView**: implement form, team rename, rosters, start gating; RTL tests for button enablement and phase warning.
9) **Spectrum**: implement curved dial with bands; mouse/touch drag; unit tests for value→angle/clamp and band render on `revealed`.
10) **Player/MainBoard views**: implement phase-driven layouts per section 5; wire buttons to socket emits; snapshot tests for key permutations (ROUND_START psychic/non-psychic, GUESS roles, REVEAL, GAME_OVER).
11) **Manual QA**: run server+client; three tabs (psychic, teammate, spectator); run full loop: join→start→psychic→clue→guess (multi suggestions)→lock→reveal→next round→game over→reset; test psychic disconnect during GUESS; test deck wrap-around.
12) **Polish**: toasts for `error`, optional guess timer toggle (still median on lock), responsive tweaks, reveal animation timing.

---

## 8) Test Plan (explicit cases)
- **Server Vitest**
  - `computePoints` diffs: 0,5,6,10,11,15,16.
  - `computeMedian`: odd (3,7,9), even (2,6), single (5), empty ⇒ 50.
  - Deck: parser count matches file; shuffle preserves set; draw reshuffles when cursor passes end; flip flag changes labels.
  - Guards: `startGame` fails if teams empty; `becomePsychic` only ROUND_START active team; `startGuessPhase` only CLUE + psychic; `submitSuggestion` only GUESS + active team; `lockGuess` only GUESS + active team; `nextRound` only REVEAL.
  - Psychic disconnect during CLUE/GUESS resets round state to ROUND_START same activeTeam.
  - `resetGame` keeps players/names, clears scores/round/deck cursor; phase → LOBBY.
- **Client Vitest/RTL**
  - LobbyView: start button enabled only when phase=LOBBY and both teams have ≥1; disabled reason text present otherwise.
  - Spectrum: 0/50/100 value produces correct needle angle; clamp applied; bands visible only when `revealed=true`; touch and mouse handlers update guess.
  - PlayerView snapshots: ROUND_START (active/non-active), CLUE (psychic/non), GUESS (psychic/active/inactive), REVEAL, GAME_OVER.
  - MainBoardView: target hidden until REVEAL; displays finalGuess in GUESS/REVEAL; scores/active team badges shown.
- **Manual integration**
  - Multi-device flow as described in step 11.
  - Reconnect: same name+team replaces id, receives current state.
  - Deck wrap-around after exhausting prompts.

---

## 9) Non-Goals
- No persistence, auth, multi-lobby, or internet-wide scaling. Everything lives in memory on the host laptop for one party session.
