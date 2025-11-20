# Wavelength v2 Execution Plan (Bugfix + Spec Clarification)

Goal: deliver a single-lobby, LAN-only Wavelength that reliably starts and completes rounds, with unambiguous logic for psychic selection, guessing, reveal, scoring, and reset. This plan resolves the reported “Initiate_sequence does nothing / stuck waiting” flow and aligns the app to the requirements.

---

## 0) Foundations & Invariants
- **Single lobby, single game** in memory; process restart wipes all players/rounds.
- **Server authoritative** for phase, card, target, suggestions, scoring, turn order.
- **Socket events** are phase-guarded; invalid events are ignored with optional error toast client-side.
- **Deck** comes from `gameplay-prompts-list.md`, **randomly sampled without replacement** each round; when exhausted, reshuffle remaining list. Labels may be flipped randomly per round.
- **Final guess rule (no ambiguity)**: Collect numeric suggestions (0–100) from all active-team players during Guess phase. Final guess = **median** of all submitted suggestions; if no suggestion is received before timeout/lock, use the last known guess from psychic? No: fallback = 50 (center). Accept one suggestion per player; latest replaces their own previous suggestion.
- **Scoring rule (no ambiguity)**: With target T, guess G, diff = |T–G|. Bands: inner ≤5 → 4 pts; middle ≤10 → 3 pts; outer ≤15 → 2 pts; else 0. Bands used identically in visuals and scoring.
- **Timers (optional but deterministic)**: If enabled, Guess phase auto-locks at expiry using current median.

---

## 1) Server State & Events (authoritative)
### Tasks
- Add `suggestions: Record<playerId, number>` to Round, plus `finalGuess`, `cardIndex`/`deckOrder`.
- Add phase guard helpers: `assertPhase(phase)`, `assertActiveTeam(playerId)`.
- Implement deck loader to read `gameplay-prompts-list.md` once on boot; build a shuffled list; track cursor.
- Update events to enforce phases:
  - `join_game(name, teamId)`: add/update player; clear `isPsychic`; broadcast state.
  - `start_game()`: require ≥1 player per team; set scores=0, round=1, phase=ROUND_START, activeTeam=A (or alternate from last? choose A consistently).
  - `become_psychic()`: only in ROUND_START + active team; set `psychicId`; draw next card+target; flip 50%; phase→CLUE_PHASE.
  - `enter_guess_phase()`: optional explicit step or implicit after CLUE ready; phase→GUESS_PHASE; init empty `suggestions`.
  - `submit_suggestion(value)`: only GUESS_PHASE + active team; clamp 0–100; set `suggestions[playerId]=value`; broadcast live suggestions for UI.
  - `lock_guess()`: only GUESS_PHASE + active team; compute median; set `finalGuess`; phase→REVEAL_PHASE; call `scoreRound()`.
  - `next_round()`: only after REVEAL_PHASE; check win; if win, phase→GAME_OVER; else swap team, reset round, phase→ROUND_START.
  - `reset_game()`: reset to pristine lobby state (purging players) or keep players? Choose: keep connected players but clear scores/rounds; purge on process exit covers full wipe.
- Ensure `disconnect` removes player, unsets psychic if matching, and if psychic leaves during clue/guess, revert to ROUND_START for that team.

### Checklist
- [ ] Add Round fields: `suggestions`, `finalGuess`, `cardIndex`.
- [ ] Implement deck loader + shuffle from `gameplay-prompts-list.md`.
- [ ] Add guards for phase/team before mutating state.
- [ ] Implement median computation helper with fallback to 50 when no suggestions.
- [ ] Wire new/updated Socket.IO handlers as above.
- [ ] Update scoring to band spec (5/10/15).
- [ ] Handle psychic disconnect (fail-safe to ROUND_START same team).
- [ ] Broadcast full state after every mutation.

---

## 2) Client State & View Routing
### Tasks
- Force clients to render based on server `phase`, not on local join timing. If player is on a team, jump to Player view; otherwise allow spectator Board view toggle.
- Show clear CTAs per phase:
  - ROUND_START: active team members see “Become Psychic”; others see waiting state.
  - CLUE_PHASE: psychic sees card+target; others see waiting for clue/guess.
  - GUESS_PHASE: active team sees interactive spectrum + “Submit Suggestion” and “Lock Final Guess” (or auto-lock timer UI); psychic cannot submit.
  - REVEAL_PHASE: everyone sees guess/target/bands and points.
  - GAME_OVER: show winner and “Start New Game” (calls reset).
- Add live suggestion indicator (count or list) for active team during GUESS_PHASE.
- Ensure lobby CTA is disabled if server already left LOBBY (avoid “Initiate_sequence” confusion).

### Checklist
- [ ] Update routing in `App.tsx` to follow server phase; provide manual “Switch to Board” toggle always.
- [ ] Add Guess phase UI, lock button, timer display (if timer enabled).
- [ ] Show median/final guess when locked; disable further submissions.
- [ ] Surface reset/new game on phones and board in GAME_OVER (and optionally in REVEAL_PHASE).
- [ ] Provide error/toast if user triggers invalid action (e.g., not active team).

---

## 3) Spectrum Interaction & UX
### Tasks
- Keep the existing curved spectrum; ensure drag works on touch + mouse.
- During GUESS_PHASE, update local slider instantly and send suggestion on submit (not every drag).
- After lock, freeze slider and show the final guess marker; during reveal, animate target pointer and pulse bands.
- Display band widths matching server scoring (inner 5, middle 10, outer 15).

### Checklist
- [ ] Support touch events for spectrum drag.
- [ ] Send suggestion on “Submit Suggestion”; allow overwrite by same player until lock.
- [ ] Animate target/guess reveal; bands pulse.

---

## 4) New Game / Reset & Purge Behavior
### Decisions
- `reset_game` keeps current connected players on their teams but resets scores/round/phase to LOBBY. Full purge occurs naturally when server restarts.
- Expose reset on board + phones; confirm action with a simple modal/toast.

### Checklist
- [ ] Implement client buttons for reset in GAME_OVER (and optional pause menu).
- [ ] Server reset returns to LOBBY with empty round and scores reset.

---

## 5) Validation & Smoke Tests
- **Manual multi-tab test**: two browsers, two teams, run full cycle: join → start → pick psychic → clue → multiple suggestions → lock → reveal → next round → game over → reset.
- **Edge**: psychic disconnect mid-round → round reset to ROUND_START same team.
- **Deck**: run > deck length rounds to confirm reshuffle works.
- **Score**: verify band math with fixed target/guess inputs (unit helper or quick script).

---

## 6) Implementation Order (recommended)
1) Server: deck loader (random shuffle), state shape, guards, scoring to 5/10/15, median logic, new events.  
2) Client: routing by phase, Guess phase UI, lock button, reset/new game button.  
3) UX polish: spectrum touch/drag improvements, reveal animation, band visuals.  
4) Test multi-client flows; adjust any phase/guard mismatches.  
5) Clean up logs, ensure instructions on host URL and port are shown in UI.
