# Wavelength Scratch Rebuild – Engineering Plan

## Stack & Layout
- **Server**: TypeScript, Node, Express (or bare HTTP), Socket.IO, Vitest for unit tests.
- **Client**: Vite + React + TypeScript, Tailwind (reuse patterns from prior UI), Socket.IO client, Vitest + Testing Library for component tests.
- **Repository layout (to create)**:
  - `server/` (src/, tsconfig, package.json, vitest config)
  - `client/` (src/, vite.config, package.json, tailwind config, vitest setup)
  - Shared docs: `requirements-to-flesh-out.md`, `gameplay-prompts-list.md`, `frontend-instructions.md`, `SPECIFICATION.md`, `ENGINEERING_PLAN.md`

## Milestones (do sequentially, commit per milestone)
1) **Bootstrap server project**
   - Init package.json, tsconfig, basic Express + Socket.IO server.
   - Add types for Player, Team, Round, Game.
   - Tests: none yet, just build passes.
2) **Deck loader + helpers**
   - Implement loader to parse `gameplay-prompts-list.md`, produce array of {leftLabel, rightLabel}.
   - Add shuffle utility (Fisher–Yates) and card draw with flip.
   - Tests: deck parsing, shuffle length/purity, flip probability sanity.
3) **Game state machine**
   - Implement in-memory Game class per SPEC: phases, guards, random target, suggestion map, median, scoring bands (5/10/15), reset behavior.
   - Tests: scoring bands, median, phase guards rejecting invalid actions, psychic disconnect resets round to ROUND_START, deck reshuffle after exhaustion.
4) **Socket event layer**
   - Wire events: `join`, `rename_team`, `start_game`, `become_psychic`, `start_guess_phase`, `submit_suggestion`, `lock_guess`, `next_round`, `reset_game`, `disconnect`.
   - Broadcast full state on connect and after every mutation.
   - Tests: lightweight integration via Game methods (Socket layer thin; manual sanity once client exists).
5) **Bootstrap client project**
   - Init Vite React TS, Tailwind per `frontend-instructions.md`.
   - Create layout shell and theme tokens; add Socket.IO client and state hydration on connect.
   - Tests: build passes; basic render smoke test.
6) **Lobby view**
   - Name entry, team select, live rosters, start button gated to both teams populated; rename teams (anyone).
   - Tests: component logic for enabling start; snapshot/render.
7) **Player/Main Board views**
   - Spectrum component (reuse curved dial), bands matching scoring widths; touch + mouse drag.
   - Phase-driven rendering: ROUND_START (become psychic) → CLUE (psychic only) → GUESS (suggest/lock) → REVEAL → GAME_OVER.
   - Tests: spectrum pointer math unit test; render phase snapshots.
8) **Manual multiplayer smoke**
   - Run server+client, open 3 tabs: A psychic, A guesser, B spectator. Full flow verify.
9) **Polish & resiliency**
   - Handle reconnect (name+team remap), disable invalid buttons by phase/team, simple toast/errors, optional guess timer.
   - Tests: reconnect path unit, button enabled states.

## Testing Notes
- Use Vitest for server Helpers (median, scoring, deck) and components.
- Manual multi-tab test is mandatory before tagging done.

## Delivery Notes
- Keep commits small per milestone.
- No reliance on persistent storage; memory only.
