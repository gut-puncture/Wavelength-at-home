# Wavelength House Party – Product Specification (Scratch Rebuild)

## Scope & Constraints
- One lobby, one game at a time on a single laptop host.
- ~10 players join over LAN by opening the host URL in a browser.
- No persistence across server restarts; memory state only.
- Only three authoritative sources retained in repo: `requirements-to-flesh-out.md`, `gameplay-prompts-list.md`, `frontend-instructions.md`.

## Entities
- **Player**: `{id, name, team: 'A'|'B', isPsychic, connectedAt, lastSeen}`.
- **Team**: `{id, name, score, players[]}`.
- **Round**: `{index, activeTeam, psychicId, card: {leftLabel, rightLabel, flipped}, target(0-100), suggestions: Map<playerId, number>, finalGuess, state, revealedAt}`.
- **Game**: `{phase, winningScore, roundNumber, round: Round, deckCursor, deckOrder, history[] (lightweight summary)}`.
- **Card**: text pair from `gameplay-prompts-list.md`.

## Deck & Randomness
- On server start (or game reset) load all prompts from `gameplay-prompts-list.md`.
- Generate a shuffled deck order (Fisher–Yates). Draw sequentially; reshuffle when exhausted.
- Per round, flip left/right labels with 50% probability.

## Phases & Transitions (authoritative on server)
1) **LOBBY**: join/rename teams; start disabled until each team has ≥1 player.
2) **ROUND_START**: show active team; any active-team player can tap “Become Psychic”.
3) **CLUE**: server assigns card+target; psychic only sees target. Psychic taps “Start Guessing” to continue.
4) **GUESS**: active-team members submit suggestions (0–100). Latest per player overwrites prior. Final guess can be locked by any active-team member (or auto-timeout if configured).
5) **REVEAL**: server locks final guess = **median(suggestions)**; fallback 50 if none. Reveal target, compute score, update team score.
6) **ROUND_END/NEXT_ROUND**: if team score >= winningScore → GAME_OVER; else swap active team and go to ROUND_START.
7) **GAME_OVER**: show winner; allow “Start New Game” → reset scores/round, keep connected players.

## Scoring (exact)
- diff = |target - finalGuess|.
- ≤5 → 4 pts; ≤10 → 3 pts; ≤15 → 2 pts; else 0.
- Visual bands must match these widths.

## Player Actions (valid only in matching phases)
- Join/leave lobby; rename teams (anyone).
- Start game (requires both teams populated).
- Become psychic (ROUND_START, active team only).
- Start guessing (CLUE, psychic only).
- Submit suggestion (GUESS, active team only, clamp 0–100).
- Lock guess (GUESS, active team). Server still recomputes median on lock.
- Next round (REVEAL only).
- Reset game (GAME_OVER or admin action) — keep players/team names; clear scores/rounds/deck cursor.

## Views & Visibility (aligned to frontend-instructions)
- Laptop/main board: persistent scores/team names, active team, psychic name, spectrum with guess/target/reveal animation, winner banner.
- Phone lobby: name entry, team select, live rosters, start control disabled until both teams filled.
- Phone psychic: card labels + target, controls to start guessing and lock; no ability to submit suggestion.
- Phone active-team non-psychic: spectrum slider to submit suggestion; show count of suggestions; can lock.
- Phone inactive team: spectate spectrum; no controls.

## Networking Model
- Single Node/TS server with Socket.IO broadcasts full state on connect and after every mutation.
- Clients are dumb displays; all game logic on server.
- Reconnect: when a client rejoins, they send name+team; server rebinds ID if name/team matches existing entry, else adds a new player.
- Validation: every event checks phase and team membership; ignores invalid calls.

## Reset/Purge
- `reset_game`: scores=0, round reinitialized, deck reshuffled; players and team names retained.
- Process restart wipes all players (desired).

## Testing Expectations
- Unit: scoring bands, median calculation, deck loading/shuffle, phase guards.
- Integration/manual: multi-tab flow (join → start → psychic → clue → guess submissions → lock → reveal → next round → reset), psychic disconnect mid-round resets to ROUND_START for that team.
