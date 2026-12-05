# Status

Last rewritten 2026-12-06, at the end of the skeleton phase (phases 1 and 2 of `docs/PROCESS.md`). The look section was added the same day, after phase 3a.

## The look so far

Three directions of the dial screen are built and running: `?look=bloom`, `?look=canopy`, `?look=leaf`. The lead's pick, Canopy, is the default; the reasons, the references and every colour are in `docs/DESIGN.md`. Screenshots of all three are in `.work/shots/directions/`. Shailesh's choice replaces the pick whenever it comes. The other screens are not designed yet. With Canopy as the default, `npm run play -- --quick` passed (scoring check, 20 cases). First load with fonts: 54.9 KB of the 150 KB budget. `npm run perf` has not been re-run with the new look.

## What works

The whole game, end to end, with a deliberately plain look: joining by QR code, lobby and teams, clue, shared live dial, hold to lock, the other team's bet, the reveal, game end, play again, the 2 to 3 player mode, the big screen, late joiners, phones that sleep or refresh, the laptop restarting mid-game. Cards: 302 in the party deck (Shailesh's 42 kept as written) and 48 in the after-hours deck.

Robot run (`npm run play`, 2026-12-06):

- Scoring check: passed, 22 hand-worked rounds over 3 games.
- Case walk-through: passed, 22 cases.
- Full games: 20 of 20 finished, 0 stuck, 0 errors, across group sizes 3, 4, 7 and 12. 21 browser games, 117 rounds, 393 s.
- Chaos acted out in that run: 49 refreshes, 53 screen locks, 32 dropped connections, 19 seats taken back by name, 17 phones leaving and returning, 20 self-skips, 26 card swaps, 14 two-person locks, 12 play-again-then-end-early, 2 late joiners.

Speed table (`npm run perf`, same day): all 15 measured rows within budget, 1 not measured yet.

| # | What | Budget | Actual |
|---|---|---|---|
| 1 | Touch event to own marker drawn, 95 in 100 | 16 ms | 2.6 ms |
| 2 | Finger to friends' phones, 95 in 100, 6 dragging | 100 ms | 82 ms |
| 3 | Reveal together, first to last of 13 screens | 50 ms | 4.6 ms |
| 4 | Frames over 33 ms while dragging; frames a second | 0; 58 | 0; 60.0 |
| 4 | Smoothness during the reveal | 0 over 33 ms | not measured yet: the plain look has no reveal motion |
| 5 | Joining: link to name box; download | 1000 ms; 150 KB | 60 ms; 19.7 KB (no fonts yet) |
| 6 | Page memory at round 30; growth from round 5 | 30 MB; 2 MB | 1.5 MB; +0.02 MB |
| 7 | Coming back: unlock; full refresh | 1000 ms; 1500 ms | 5.1 ms; 59 ms |
| 8 | Work on a waiting screen over 5 s | 0 | 0 frames, 0 timers, 0 animations |
| 9 | Laptop load, 6 fingers dragging, 13 screens | 5% of a core | 1.8% |
| 9 | Dial message size; messages a second per finger | 64 bytes; 30 | 37 bytes; 30.4 |

## Changes to the first speed table, and why

- The measured phones are slowed 4 times; the other phones are connected and playing at full speed. Chrome slows a page by spinning a whole processor core, so slowing all 12 on one 10-core laptop measured the laptop running out of cores (row 1 read 118 ms that way), not the game.
- Row 1 is measured from the touch event reaching the page to the frame being drawn. Before that, the test browser holds each injected touch for about 31 ms, the same on slowed and full-speed pages, so it is not ours. Row 2 includes that 31 ms and is therefore pessimistic. Real finger-to-glass delay can only be judged on real phones.
- Row 9 reads "6 fingers" where the first table said "12 phones dragging": the rules never let all 12 drag. Six is the team of seven that row 2 uses.

## Premises the design rests on, and their tests

| Premise | Cheapest real test | Result |
|---|---|---|
| A phone can be recognised across refresh, lock and reconnect by a secret it stores | Robot: refresh, lock, drop, leave and return | Holds in Chrome. Not yet tried in iPhone Safari, including private mode (fallback: take the seat back by name) |
| Plain pages with no framework meet the load and frame budgets | `npm run perf` | Holds: 19.7 KB, 60 ms, 60 frames a second |
| Batching marker moves every 25 ms stays under 100 ms to friends | `npm run perf` row 2 | Holds: 82 ms including the test browser's 31 ms |
| Scheduling the reveal 250 ms ahead on the laptop's clock starts all screens together | `npm run perf` row 3 | Holds: 4.6 ms worst on one machine. Real Wi-Fi not yet tried |
| The middle marker with a 1.5 s hold works with jittery fingers | Robot case: a 0.3 jitter does not cancel, a 15.0 move does | Holds |
| One process on the laptop carries 12 phones | `npm run perf` row 9 | Holds: 1.8% of a core |
| The game survives the laptop restarting | Robot case: server killed mid-game and restarted | Holds |
| The checks can catch what they claim | Broke the code three ways on purpose | Score band 4.0 changed to 4.1: scoring check failed. `touch-action` removed from the dial: "marker is 100.4 px from the finger". Target sent to everyone: "holds the hidden target and is not the clue giver" |
| Headless Chrome can stand in for 13 screens with real touches, freezes and slowed processors | Built it | Holds, with the limit noted above |
| Phones on the Wi-Fi can reach the laptop | Open the link on a real phone | **Not tested.** The Mac firewall may ask to allow Node |
| Vibration, sound and the hold gesture behave on real iPhones and Androids | One session on one iPhone and one mid-range Android | **Not tested.** Needed before real play |

## Found by the robot run and fixed

- A double tap on "Swap card" landed on "Skip me" as the buttons moved. Taps are now ignored for a third of a second after any tap or screen change.
- The lock bar appearing moved the dial under a dragging finger. The bar now always keeps its space, and the dial's position is read at every touch event.
- Buttons ran off the bottom of a 320 by 568 phone in the bet. The robot now fails on any control cut off by the screen edge.
- A full game (12) hid the name box, so a player whose phone forgot them could not take their seat back.
- The dial drew one frame late after a refresh.

## Next

1. The look, phase 3b: derive every other screen and component from the picked direction, each with its one-line reason in `docs/DESIGN.md`. Re-run `npm run perf` (download size with fonts, the reveal's smoothness) and the full robot run.
2. A fresh reader agent cuts weak cards from both decks.
3. One GPT read of the code for bugs, and one fresh player through the whole flow at phone size.

## Waiting on Shailesh

Nothing blocks. When he has ten minutes: `npm start`, scan the code with his own phone, and say whether dragging the marker and the hold-to-lock feel right. That is also the first test of the two untested premises above.

## Known gaps

- The plain look is not designed and is not meant to be judged.
- Sound is two beeps; the reveal has no motion yet.
- The 20-game robot run exercises the bet timeout and "every guesser left" paths once each (in the case walk-through), not in every game.
