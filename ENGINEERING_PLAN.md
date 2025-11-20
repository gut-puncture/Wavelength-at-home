# Wavelength Scratch Rebuild – Exhaustive Engineering Plan
Single lobby, LAN-only Wavelength per `requirements-to-flesh-out.md` with prompts from `gameplay-prompts-list.md` and UI tone from `frontend-instructions.md`.

## 1) System Architecture
- **Server**: Node + TypeScript, Express (for health/static if needed), Socket.IO, Vitest for unit tests. In-memory state only; restart = purge.
- **Client**: Vite + React + TypeScript, TailwindCSS (theme per frontend instructions), Socket.IO client, Vitest + Testing Library.
- **Real-time model**: Server authoritative; clients render state snapshots. Socket events for all mutations; server broadcasts full `GameState` after every change and on connect.
- **Folders**:
  - `/server/src`: `game/` (Game class, state machine), `deck/` (loader & shuffle), `types/`, `socket/` (event wiring), `index.ts` (bootstrap).
  - `/client/src`: `types/` (mirrors server contracts), `state/` (socket store), `views/` (Lobby, Player, Board), `components/` (Spectrum, Buttons, Cards), `theme/`.
  - Root docs: `SPECIFICATION.md`, `requirements-to-flesh-out.md`, `gameplay-prompts-list.md`, `frontend-instructions.md`, `ENGINEERING_PLAN.md`.

## 2) Data Contracts (shared shape)
- **TeamId**: 'A' | 'B'
- **Player**: `{ id, name, team: TeamId, isPsychic: boolean, lastSeen: number }`
- **Team**: `{ id: TeamId, name: string, score: number, players: Player[] }`
- **SpectrumCard**: `{ leftLabel: string, rightLabel: string, flipped: boolean }`
- **Round**: `{ index: number, activeTeam: TeamId, psychicId: string | null, card: SpectrumCard | null, target: number | null, suggestions: Record<string, number>, finalGuess: number | null, state: 'ROUND_START'|'CLUE'|'GUESS'|'REVEAL', revealed: boolean, startedAt: number, revealedAt: number | null }`
- **GameState**: `{ phase: 'LOBBY'|'ROUND'|'GAME_OVER', teams: {A: Team, B: Team}, winningScore: number, round: Round, deckCursor: number, deckOrder: number[], lobbyId: string }`
- **Score bands**: diff ≤5 => 4 pts; ≤10 => 3 pts; ≤15 => 2 pts; else 0. Bands visual widths must reflect these.

## 3) Deck Management
- Loader reads `gameplay-prompts-list.md`, parses lines `N. left – right`.
- Shuffle order with Fisher–Yates; keep `deckOrder` array of indices; `deckCursor` advances each round; reshuffle when exhausted.
- Per round, flip labels with 50% probability; store `flipped` for UI.
- Tests: parser correctness, shuffle preserves set, reshuffle after exhaustion.

## 4) State Machine (server authoritative)
- **LOBBY**:
  - Join: add/update player with name+team; ensure `isPsychic=false`.
  - Rename teams (anyone).
  - Start game: requires ≥1 player on each team; sets scores=0, winningScore default 10, round index=1, activeTeam=A; phase→ROUND.
- **ROUND_START**:
  - State on Round: activeTeam set, card/target null, suggestions empty, finalGuess null, state='ROUND_START'.
  - Action: any active-team player can `become_psychic`.
- **CLUE**:
  - Server draws card+target (0–100), assigns psychicId, sets state='CLUE'.
  - Psychic-only control: `start_guess_phase`.
- **GUESS**:
  - state='GUESS'. Active-team members can `submit_suggestion(value 0–100)`; latest per player overwrites.
  - Any active-team member can `lock_guess` (or optional timer). On lock, server computes median(suggestions) or 50 if none, sets finalGuess, state='REVEAL', revealed=true, scores via bands, updates team score.
- **REVEAL**:
  - Waiting for `next_round`.
  - If active team score >= winningScore ⇒ phase='GAME_OVER'.
  - Else round index++, activeTeam toggles, reset round to ROUND_START.
- **GAME_OVER**:
  - Show winner; allow `reset_game` (keeps players/team names, resets scores, reshuffles deck, phase→LOBBY, round reset to activeTeam=A).
- **Disconnect handling**:
  - Remove player from roster; if psychic disconnects during CLUE/GUESS, round resets to ROUND_START with same activeTeam.
  - Reconnect: if name+team matches an existing player (case-insensitive match on name trimmed) replace id; else add new player.
- Tests: phase guard rejections, scoring, median, psychic disconnect logic, lock guess only in GUESS, next_round only in REVEAL.

## 5) Socket API (client→server)
- `join_game {name, teamId}` (LOBBY only)
- `rename_team {teamId, name}` (any phase)
- `start_game` (LOBBY only; server validates both teams populated)
- `become_psychic` (ROUND_START, active team)
- `start_guess_phase` (CLUE, psychic only)
- `submit_suggestion {guess}` (GUESS, active team)
- `lock_guess` (GUESS, active team)
- `next_round` (REVEAL only)
- `reset_game` (GAME_OVER or admin)
- Server emits: `state_update GameState` on connect and after any mutation; optionally `error {message}` for invalid actions (client shows toast).

## 6) Client Application Structure
- **State hookup**: Socket provider that stores latest `GameState`, connection status, and derived flags (am I on a team? am I psychic?).
- **Views**:
  - `LobbyView`: name entry, team selection, roster display, team rename inputs, start button disabled until both teams have ≥1 player; warning if game not in lobby.
  - `PlayerView`: phase-driven panels:
    - ROUND_START: active team sees “Become Psychic” CTA.
    - CLUE (psychic): shows card+target, “Start Guessing” button; (others) waiting copy.
    - GUESS (psychic): shows target; “Lock Final Guess (median)”; suggestion count.
    - GUESS (active non-psychic): interactive spectrum slider (mouse+touch), “Submit Suggestion”, “Lock Final Guess”, shows last submitted value and suggestion count.
    - GUESS (inactive team): spectate spectrum, no controls.
    - REVEAL: spectrum with guess+target+bands; “Next Round”.
    - GAME_OVER: winner banner, “Start New Game” (reset).
  - `MainBoardView`: scoreboard (team names/scores), active team badge, psychic name, spectrum in CLUE/GUESS (guess only), reveal animation in REVEAL, winner state in GAME_OVER.
- **Components**:
  - `Spectrum`: curved dial, bands width matching scoring; props `{card, target, guess, revealed, interactive, onGuessChange}`; supports mouse/touch.
  - UI primitives: Button, Card, Layout, TeamBadge per frontend instructions.
- **Routing rule**: If phase=LOBBY → show Lobby. Else if user on a team → PlayerView. Else → Board by default with optional toggle.
- **Error handling**: Show toasts on `error` events or invalid-state actions.

## 7) Build & Tooling Setup
- **Server**: `npm init -y`, deps `express`, `socket.io`, `ts-node`, `typescript`, `dotenv` (if needed), devDeps `ts-node-dev` or `nodemon`, `vitest`, `@types/*`.
- **Client**: `npm create vite@latest` (React+TS), add `tailwindcss`, `postcss`, `autoprefixer`, `socket.io-client`, `clsx`, `tailwind-merge`; configure theme per `frontend-instructions.md`.
- **Scripts**:
  - Server: `dev` (ts-node-dev), `test` (vitest), `build` (tsc).
  - Client: `dev`, `build`, `test` (vitest), `lint` (optional).

## 8) Implementation Steps (commit after each)
1) **Init server scaffold**: tsconfig, index.ts, health route, Socket.IO skeleton; GameState types stub; build/test run.
2) **Deck loader + shuffle**: implement parser and shuffle; vitest for loader/shuffle.
3) **Game class**: full state machine, scoring, median, deck draw, guards, disconnect handling; vitest for logic and guards.
4) **Socket wiring**: map events to Game methods, emit state/error; manual smoke with curl/socket-client; adjust tests/mocks if needed.
5) **Init client scaffold**: Vite React TS, Tailwind theme; ensure `gameplay-prompts-list.md` accessible? (No: prompt data on server only).
6) **State provider**: Socket hookup, state storage, derive flags; render gate.
7) **LobbyView**: UI + logic gating; unit tests for button enablement.
8) **Spectrum component**: dial geometry, bands; unit test converting values to angles; touch/mouse support.
9) **Player/MainBoard views**: phase-driven rendering; controls emit socket events; snapshot tests for phase permutations.
10) **Manual multi-tab QA**: join two teams, pick psychic, clue→guess (multiple suggestions), lock, reveal, next round, game over, reset; psychic disconnect case.
11) **Polish**: error toasts, reconnect by name+team, optional guess timer toggle, copy/labels per frontend style.

## 9) Test Plan
- **Server unit (Vitest)**:
  - scoring bands vs diff
  - median calc odd/even/missing
  - deck parser/shuffle length
  - guards reject invalid phase/team actions
  - psychic disconnect triggers ROUND_START reset
  - deck reshuffle after exhaustion
- **Client unit**:
  - Spectrum angle math/clamping; renders bands when revealed
  - Lobby start button enabled only when both teams populated and phase=LOBBY
  - Phase rendering snapshot for PlayerView/MainBoardView
- **Manual integration**:
  - Multi-tab flow covers all phases
  - Reconnect flow using same name+team
  - Game over -> reset -> new game start

## 10) Non-Goals
- No persistence, no scaling/multi-lobby, no auth, no external DB. Everything in-memory on the host laptop.
