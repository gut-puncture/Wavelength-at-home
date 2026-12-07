# Status

Last rewritten 2026-12-06, when the game was handed to Shailesh for its first real play.

## After Shailesh's first play (2026-12-07)

He played on his iPhone (Safari) with laptop browsers as the other players. Fixed from his list:
- The dial that stopped answering. Not reproduced as he met it: on Safari's engine at iPhone size a guesser places, drags and locks on every turn. One cause was found and shown there: a touch whose end never reaches the page left the dial deaf for the rest of the night. Now a fresh touch always takes over, the end of a touch is heard anywhere on the page, and leaving the page ends it. A touch on a screen that has heard nothing from the laptop for 5 s also checks the line. His iPhone must confirm.
- A sliding or resting finger selects nothing: no text selection, callout or double-tap zoom anywhere but the name boxes. His iPhone must confirm.
- Hold to lock is 0.6 s (was 0.8 s; 1.5 s before that). Hold to end the game is 1.5 s (was 3 s).
- More room on phones: wider side margins with the crown in the same column as the words, and more space around the sentence, the button and the bottom row.

GPT 6.2 Astra read the code once. Fixed from its list: a marker placed as the Wi-Fi dropped is sent again; sliding off a hold button cancels the hold; a locked marker no longer follows a finger still on the dial; a lock can no longer land with no marker left; the bottom row shows on iPhones older than iOS 15.4; the big screen no longer says "Tap anywhere". Left: the dial on a phone turned sideways (the game is upright only), and Play again with lopsided teams after people leave (Skip this turn already gets past it).

Checked after these changes: the quick robot run and the quick speed table. The numbers below are from the full runs on 2026-12-06, when the hold was 1.5 s.

## Speed for real use (2026-12-07)

After the first play the game felt slow although `npm run perf` passed. `node checks/perf-net.js` now measures with Wi-Fi between the phones and the laptop; the two bundles of work, with today's numbers and targets, are in `docs/PERF_BUNDLES.md`.

Budget change by the lead: a waiting screen may run one tiny check of its line about every 4 s (still no frames and no animations). It was 0. Reason: without it, a phone whose line died silently only notices when someone touches it, and shows a stale game until then.

Both bundles are built. Friends' markers now move on almost every frame, and a phone that comes back no longer shows the full-screen cover for a short break; the before, now and target numbers are in `docs/PERF_BUNDLES.md`. Still short of target: on busy Wi-Fi a friend's marker strays from the finger's path as much as before, and a full reload takes 150 to 310 ms.

## Delight, on every screen (2026-12-07)

Shailesh liked the guess and the reveal, so the same hand now runs through the rest. Each is under a third of a second, plays once, and leaves waiting screens still.
- Guess and reveal, as before: fronds lean from a moving marker, the newest finger leads, blossoms keep the score, one burst at the reveal, one quiet line with real names.
- Join: the tree carries a blossom for each person already in.
- Lobby: an arriving name slides in. This stands in for "buds with names"; the lobby has no tree, because the roster and the QR code need the room.
- Clue giver: the flower opens when the target arrives and after a swap; new card ends are dealt in.
- Bet: the picked side presses in, the other half darkens.
- End: the five flowers open one after another (0.6 s in all), with a three-beat buzz. Play again deals the first card in.
- Two and three players: the same, with one blossom a point.
- Every working button ticks in the hand.

Only his phone can judge: whether the iPhone ticks at all (iOS 18 or later), and how it all feels after an hour.

Checked on this code: every screen walked at phone size for 4 and for 3 players, to the end and through Play again; quick robot run passed; person-like run on both engines, no faults in 138 s; quick speed table all within budget (touch to marker drawn 5.1 ms against 16; waiting screen 0 frames, 0 animations); friends' markers check, guards held (0 frames over 33 ms, 0 frames after fingers lift).

Not committed: `git` on this laptop stopped mid-session, asking for the Xcode licence to be accepted (`sudo xcodebuild -license`). The changes are in `client/look/gulmohar/look.js`, `look.css` and the three documents.

## Where it stands

The whole game works end to end in the gulmohar look:
- Joining by QR code, the lobby and teams.
- The clue, the shared live dial and hold to lock.
- The other team's bet, the reveal, the end of the game and play again.
- The 2 to 3 player mode, the big screen and late joiners (the big screen shows a small join code during play).
- Phones that sleep, refresh or drop, and the laptop restarting mid-game.

Cards: 302 in the party deck (Shailesh's 42 kept as written) and 48 in the after-hours deck.

The only look is `client/look/gulmohar/`; `plain/` is the bare placeholder. Values are in `docs/DESIGN.md`. Screenshots of every main screen are in `.work/shots/v3/` (not in git).

## Last checks (2026-12-06, final code)

`npm run play` passed:
- Scoring check: 38 hand-worked rounds over 5 games, covering scores, equal turns and who gives the clue.
- Case walk-through: 24 cases.
- Layout check: 35 screens, 332 looks at six sizes. It looks for anything off screen, cut, overlapping, broken mid-word, or the dial moving when text changes, and checks contrast of at least 7 to 1 plus text and tap sizes.
- Full games: 20 of 20 finished, 0 stuck, 0 errors.

The chaos acted out in that run:

| Event | Count |
|---|---|
| Screen locks | 64 |
| Refreshes | 48 |
| Dropped connections | 37 |
| Card swaps | 38 |
| Two-person locks | 29 |
| Phones leaving and returning | 23 |
| Self-skips | 20 |
| Seats taken back by name | 16 |
| Last turns | 15 |
| Late joiners | 4 |

`npm run perf`: all 17 rows within budget (full run, then the quick run on the final code).

| What | Budget | Actual |
|---|---|---|
| Touch to own marker drawn | 16 ms | 2.1 ms |
| Finger to friends' phones, 6 dragging | 100 ms | 79 ms |
| Reveal together, 13 screens | 50 ms | 12 ms |
| Long frames while dragging, lock, reveal; frames a second | 0; 58 | 0; 60 |
| Joining: link to name box; download | 1 s; 150 KB | 82 ms; 73.9 KB |
| Memory growth over 25 rounds | 2 MB | +0.03 MB |
| Coming back: unlock; refresh | 1 s; 1.5 s | 4.6 ms; 66 ms |
| Work on a waiting screen | 0 | 0 |
| Laptop load | 5% of a core | 2.0% |
| Dial message; messages a second | 64 B; 30 | 37 B; 30.4 |

The measured phones are slowed 4 times. The test browser itself holds each touch for about 31 ms before the page sees it; real finger-to-glass delay can only be judged on real phones.

## Found by a fresh player and fixed

- A team could win having had one more turn. Now the game ends only after equal turns; a tie plays on in pairs.
- A second person typing the same name silently took an away player's seat. Now they are asked "Is that you?".
- A next clue giver whose phone slept lost their turn for good. Now they keep their place in line.
- The reveal showed the score before the flower opened. Now it shows only once the flower is open.
- "Closest" contradicted the score. The result now says plainly that the needle scores.
- The dial moved under a dragging finger when the sentence below it grew. Every text area now keeps a fixed height.
- Also fixed: mid-word line breaks, team wording in the 2 to 3 player game, the player not seeing their own team, crossing name lines, and silent skips and swaps.

## Not tested

- A real iPhone and Android: the feel of dragging and holding, vibration, sound, and iPhone Safari keeping the phone's seat (the fallback is taking the seat back by name).
- Real Wi-Fi. The laptop answers on its Wi-Fi address and the Mac firewall is off, but no other device has joined yet.

## Known gaps

- On a 320 by 568 phone the dial is small and extra names fold into "+N more".
- Two markers on the same frond can get leaning name lines on phones.
- Sound is simple tones from the big screen.
