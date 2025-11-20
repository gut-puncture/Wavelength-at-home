# Wavelength Scratch Rebuild – Implementation Task List (Exhaustive, Checklists)
Track every task from bootstrap to polish. Checkboxes are for ongoing updates.

## Repo & Tooling Setup
- [x] Init server project (`server/`): package.json, tsconfig, vitest.config, scripts (dev/build/test).
- [ ] Init client project (`client/`): package.json, tsconfig, vite.config, tailwind config, postcss config, vitest config, setupTests.
- [x] Add root `.gitignore`, README pointer to specs, and ensure docs (`SPECIFICATION.md`, `ENGINEERING_PLAN.md`, `requirements-to-flesh-out.md`, `gameplay-prompts-list.md`, `frontend-instructions.md`) are present.

## Server: Types & Deck
- [x] Create `server/src/types.ts` with canonical shapes (TeamId, Player, Team, SpectrumCard, RoundState, Round, GameState).
- [x] Create `server/src/deck/loader.ts` to parse `gameplay-prompts-list.md` lines `N. left – right` (supports -, –, —), trim, return array.
- [x] Create `server/src/deck/shuffle.ts` with Fisher–Yates shuffle utility.
- [x] Add Vitest tests for loader (count/shape) and shuffle (preserves set, changes order).

## Server: Game Logic (state machine)
- [ ] Create `server/src/game/errors.ts` with standardized error messages (invalid phase, wrong team, missing psychic, missing targets, start conditions, etc.).
- [ ] Implement `server/src/game/Game.ts`:
  - [ ] Constructor loads deck, creates shuffled `deckOrder`, sets `deckCursor=0`, initializes `GameState` (phase=LOBBY, scores=0, activeTeam=A).
  - [ ] Helpers: `drawCard()`, `randomTarget()`, `computeMedian()`, `computePoints()`, `isActiveTeam(id)`, `guardPhase(expected)`, `resetRound(activeTeam)`.
  - [ ] Public methods with phase/team guards:
    - [ ] `joinGame(id, name, teamId)` add/update player, clear isPsychic.
    - [ ] `renameTeam(teamId, name)` update team name.
    - [ ] `startGame()` require ≥1 player per team, reset scores/round, phase→ROUND, round.state=ROUND_START, index=1, activeTeam=A.
    - [ ] `becomePsychic(playerId)` ROUND_START + active team: set psychicId, set isPsychic flags, draw card (with flip), set target, round.state=CLUE.
    - [ ] `startGuessPhase(playerId)` CLUE + psychic only: round.state=GUESS, clear suggestions/finalGuess.
    - [ ] `submitSuggestion(playerId, guess)` GUESS + active team: clamp 0–100, set suggestions[playerId]=guess.
    - [ ] `lockGuess(playerId)` GUESS + active team: compute median or 50; set finalGuess; compute points via bands (≤5=4, ≤10=3, ≤15=2); add to active team score; set round.state=REVEAL, revealed=true, revealedAt=now.
    - [ ] `nextRound()` REVEAL only: if active team score ≥ winningScore ⇒ phase=GAME_OVER; else round.index++, swap activeTeam, reset round to ROUND_START.
    - [ ] `resetGame()` keep players/team names, clear scores, reshuffle deck, phase=LOBBY, round reset activeTeam=A.
    - [ ] `handleDisconnect(playerId)` remove player; if psychic in CLUE/GUESS, reset round to ROUND_START same activeTeam.
    - [ ] Reconnect logic: name+team match replaces id; else add new player.
  - [ ] Vitest coverage: scoring diffs (0,5,6,10,11,15,16), median odd/even/single/empty(50), guards reject invalid phases/teams, deck reshuffle after exhaustion, startGame gating, lockGuess rejection outside GUESS, nextRound rejection outside REVEAL, psychic disconnect resets round, resetGame retains players/names.

## Server: Socket Layer
- [ ] Create `server/src/socket/events.ts`: bind Socket.IO to Game methods; on each event call, guard errors, emit `error` to requester on failure, emit `state_update` on success.
- [ ] Events to handle: `join_game`, `rename_team`, `start_game`, `become_psychic`, `start_guess_phase`, `submit_suggestion`, `lock_guess`, `next_round`, `reset_game`.
- [ ] Server emits: `state_update` (full GameState) after every success; `error {message}` on invalid actions.
- [ ] Create `server/src/index.ts`: Express app with CORS open, health route, Socket.IO server on 0.0.0.0:3000, wire events, log connects/disconnects.
- [ ] Manual socket sanity (can be postponed until client is ready).

## Client: Bootstrap & Shared Types
- [ ] Init Vite React TS project, Tailwind per `frontend-instructions.md`.
- [ ] Copy `server/src/types.ts` to `client/src/types.ts` (or generate via script).
- [ ] Add global styles/theme tokens (fonts, colors, gradients, motions) per frontend instructions.
- [ ] Ensure `npm run build` passes.

## Client: State & Socket
- [ ] Create `client/src/state/socket.ts`: connect to server, store `gameState`, `playerId`, `isConnected`.
- [ ] Derived selectors: `isInTeam`, `myTeamId`, `isPsychic`, `roundState`, `phase`, `activeTeam`.
- [ ] Emit helpers for all socket events; subscribe to `state_update` and `error` (pipe to toast).
- [ ] Provide context/hook for views to access state and emitters.
- [ ] Persist name + team in `localStorage` so a user hitting back/reload can quickly rejoin/rebind (pre-fill form, auto-emit join if phase != LOBBY).

## Client: Components (UI matches prior design)
- [ ] `Button`, `Card`, `Layout`, `TeamBadge` (reuse prior styling from old UI).
- [ ] `Toast` component for error messages.
- [ ] `Spectrum` component:
  - [ ] Curved dial SVG with bands sized to scoring (diff 5/10/15).
  - [ ] Props `{card, target, guess, revealed, interactive, onGuessChange, disabled?}`.
  - [ ] Mouse + touch drag; clamp 0–100; smooth needle animation; reveal animation for bands/target.
  - [ ] Tests: value→angle clamp (0/50/100), bands render when `revealed=true`, touch/mouse update callbacks.

## Client: Views (phase-accurate)
- [ ] `LobbyView`:
  - [ ] Inputs: name, team select; team rename fields (apply immediately).
  - [ ] Roster display per team; highlight self.
  - [ ] Start button enabled only when phase=LOBBY and both teams ≥1; disabled reason shown otherwise (explicit rule: one player minimum per team).
  - [ ] If phase≠LOBBY (late joiner), allow joining a team mid-game and route to PlayerView; also offer “View Board” toggle.
- [ ] `PlayerView` (driven by gameState + player role):
  - [ ] ROUND_START: active team sees “Become Psychic”; others see waiting message.
  - [ ] CLUE: psychic sees card labels + target value + “Start Guessing”; others see waiting copy.
  - [ ] GUESS:
    - [ ] Psychic: sees card+target, suggestion count, “Lock Final Guess (median)” button.
    - [ ] Active non-psychic: Spectrum interactive, “Submit Suggestion”, “Lock Final Guess”, show last submitted value + suggestion count.
    - [ ] Inactive team: read-only Spectrum, no controls.
  - [ ] REVEAL: Spectrum shows guess + target + bands; points text; “Next Round” button.
  - [ ] GAME_OVER: winner banner (team name), scores, “Start New Game” button.
- [ ] `MainBoardView`:
  - [ ] Persistent: team names/scores, winningScore, active team badge, psychic name if set.
  - [ ] ROUND_START: prompt “Team X pick a Psychic”.
  - [ ] CLUE/GUESS: Spectrum with guess needle (finalGuess if exists, else null), labels; target hidden.
  - [ ] REVEAL: target reveal animation (slide/fade), bands glow; points earned text.
  - [ ] GAME_OVER: winner banner, reset CTA.
  - [ ] Show host instructions / join URL (and QR if time) for guests on same Wi-Fi; ensure visible in lobby/board.
- [ ] Responsive layout per frontend instructions (mobile/desktop).

## Client: Tests
- [ ] LobbyView RTL: start button enablement (phase=LOBBY and both teams populated), disabled reason otherwise.
- [ ] PlayerView snapshots for ROUND_START (active/non), CLUE (psychic/non), GUESS (psychic/active/inactive), REVEAL, GAME_OVER.
- [ ] MainBoardView: target hidden until REVEAL; shows finalGuess in GUESS/REVEAL; scores displayed.
- [ ] Spectrum unit tests (described above).
- [ ] Socket state hook smoke test (mock socket).

## Integration & Manual QA
- [ ] Run server+client locally; open three tabs (psychic, teammate, spectator).
- [ ] Flow: join teams → start game → become psychic → CLUE → GUESS with multiple suggestions → lock guess → REVEAL → next round → repeat until GAME_OVER → reset → new game can start.
- [ ] Psychic disconnect during CLUE/GUESS resets round to ROUND_START same team.
- [ ] Deck wrap-around after exhausting prompts (play many rounds).
- [ ] Reconnect: close tab, reopen with same name+team, ID should update and state should reflect current phase.
- [ ] Late join mid-game: new player chooses team during GUESS/REVEAL/ROUND_START, sees correct view for their team, can participate if active team in GUESS.

## Polish / Optional
- [ ] Error toasts for server `error` events.
- [ ] Optional guess timer in GUESS (auto-lock with median on expiry).
- [ ] Minor animation tuning per frontend instructions (reveal motion, hover effects).

## Laptop Hosting Notes
- [ ] Server binds `0.0.0.0:3000`; client served via Vite dev or build+static hosting.
- [ ] Display LAN URL/port on lobby screen for players to join.
- [ ] No persistence; restarting server clears all players/teams/scores (desired).
