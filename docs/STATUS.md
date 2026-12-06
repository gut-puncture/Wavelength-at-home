# Status

Last rewritten 2026-12-06, when the game was handed to Shailesh for its first real play.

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
