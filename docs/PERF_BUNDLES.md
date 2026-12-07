# Speed work for real use

`npm run perf` passes every budget, yet the game felt slow in Shailesh's first real play. That table runs on the laptop alone, with no Wi-Fi between the phones and the laptop. `node checks/perf-net.js` measures what people meet. The work is split into two bundles, each with numbers to improve and numbers that must hold.

## How it is measured

- Six phones and the big screen play a real game. Four are one team (three fingers on the dial), two watch.
- Each phone reaches the laptop through its own relay inside the check. The relay delays packets the way this home's Wi-Fi does on a bad evening: 3 ms plus a random wait averaging 12 ms each way, and 1.5% of packets wait a further 80 to 250 ms. Packets stay in order, so everything behind a late one is late too. The figures come from 300 pings to an awake Wi-Fi device here (26 ms in the middle, 71 ms at 95 in 100, 159 ms at 99 in 100, there and back), made about twice as harsh at the slow end.
- The measured phone is Chrome slowed 4 times, the stand-in for an old Android. Safari's engine is not used: a sleeping phone cannot be acted out on it. Shailesh's iPhone confirms.
- Every number is read on the receiving phone itself, once per drawn frame, from where things are on its glass.
- Between runs on the same code the smoothness numbers move by up to a fifth. A change smaller than that is noise.

## What Shailesh met

"The page refreshes when it is trying to get in touch with the game." Nothing reloads. When a phone's line to the laptop dies and is remade, the whole screen is replaced by the dark "Cannot reach the laptop" cover for 0.32 to 0.4 s, then the game returns. That happened in 16 of 16 acted cases where the line died silently during sleep or was reset while awake, so on a real phone it shows on most unlocks after more than a few seconds asleep. 0.3 s of it is a fixed wait before the first retry. Each laptop restart put the cover up for 2.1 s on every phone. Whether iPhone Safari also threw the page away cannot be measured here; when it does, the reload takes 0.23 to 0.62 s.

"Fast dial moves look choppy on the other device." A friend's marker is redrawn only when a position message arrives, 30 times a second, and jumps straight to it. On a 60-frame screen it stands still in half of all frames even with no Wi-Fi, and Wi-Fi bunches the messages, so it freezes and then leaps.

## Bundle A: friends' markers glide

Three fingers move for 7 s: one sweeps the whole dial fast, one wanders, one moves and stops. The watching phone is compared with each finger's true path, after allowing for one fixed delay.

| Number (busy Wi-Fi unless said) | Before | Now | Target |
|---|---|---|---|
| Frames where a friend's marker stands still while the finger moves | 63 to 68% | 2.9 to 4.5% | 1% |
| Leaps to catch up, per marker per second | 4.6 to 6.0 | 1.0 to 2.4 | 0.2 |
| Marker's distance from the finger's path, 95 in 100 | 10 to 15% of the dial | 9.5 to 21% | 1% |
| The same, 99 in 100 | 28 to 43% of the dial | about 43% | 6% |
| Frames standing still, laptop only | 49 to 50% | 0.4 to 1.5% | 2% |
| Distance from the path, 95 in 100, laptop only | 2.7 to 3.9% | 2.2 to 3.8% | 1% |

"Now" is the range over the runs of 2026-12-07 after the work. On busy Wi-Fi the distance from the path did not move: it is set by the 80 to 250 ms stalls, during which no phone can know where the finger went. The delay is now 80 to 92 ms on busy Wi-Fi and 52 to 68 ms on the laptop alone.

Must hold:

- Marker's delay behind the finger: at most 10 ms more than today, so 126 ms on busy Wi-Fi (today 100 to 116) and 90 ms on the laptop alone (today 76 to 80). Smoothness comes from predicting the finger and correcting, not from holding positions back.
- No change at all: frames over 33 ms on the watching phone (0); work on a watching phone 1.5 s after the fingers lift (0); position messages from one finger (30 a second); messages to a watcher (30 a second).
- Bytes to a watcher: at most 600 a second (today 412). Laptop load with 3 fingers: at most 2.5% of a core (today 1.6%).
- Every row of `npm run perf -- --quick` within its budget; touch to own marker drawn stays under 8 ms (today 3.7 to 5.8).
- `npm run play -- --quick` and `node checks/person/run.js` pass. `app.markers` stays the true latest positions; only the drawing may smooth.

Files: `client/core/app.js`, `client/look/gulmohar/look.js` (drawing markers and the needle), `look.css`, `server/index.js` (passing positions on), `shared/config.js`. Not in scope: `server/game.js`, `checks/`, anything a still screen shows.

Command: `node checks/perf-net.js --only smooth` (about 40 s).

## Bundle B: coming back without a flash

One slowed phone watches the guess on busy Wi-Fi while seven things happen to it, 2 to 8 times each: it sleeps and the line is closed meanwhile; it sleeps and the line dies silently; the line is reset while awake; Wi-Fi stalls for 3 s; it is out of range for 10 s; the laptop restarts the game; the page is thrown away and loads again.

| Number | Before | Now | Target |
|---|---|---|---|
| Short interruptions (the first four kinds) that put up the full-screen cover | 57%, 16 of 28 | 0 of 28 | 0 |
| Phone back (unlocked, or line reset) to the live game, 95 in 100 | 466 to 691 ms | 77 to 164 ms | 100 ms |
| Out of range 10 s: live again after Wi-Fi returns | never by itself; only after a touch | 0.6 to 0.7 s, by itself | 1 s, by itself |
| Page thrown away: reload to the right screen, worst of 6 | 453 ms (300 to 620 across runs) | 146 to 312 ms | 150 ms |

Must hold:

- A laptop that is really gone is still announced: in the 2 s restart the cover is up for at least 300 ms (today 2.1 s), and the phone is live within 300 ms of the laptop's return (today 145 ms at worst).
- After all the interruptions the game plays on to the next reveal (today yes).
- Every row of `npm run perf -- --quick` within its budget. The waiting-screen row allows one tiny check of the line about every 4 s, with no frames and no animations (the lead changed it from 0 on 2026-12-07; the reason is in `docs/STATUS.md`).
- `npm run play -- --quick` and `node checks/person/run.js` pass. A player stays their phone: no seat is lost.

Files: `client/core/net.js`, `client/core/app.js`, `client/look/gulmohar/look.js` (the cover only), `look.css`, `client/index.html`, `client/main.js`, `server/index.js` (connections only). Not in scope: `server/game.js`, `checks/`, the words on the cover.

Command: `node checks/perf-net.js --only back` (about 4 minutes; `--quick` about 1).

People will see one change, which Shailesh's lead agreed: for about the first second of a lost line the game stays on screen as it was, and the cover appears only if the line is still down after that.

## Measured and already good

- The reveal on busy Wi-Fi: screens start 7 ms late at 95 in 100, and 5 ms apart at worst over 8 reveals. It is planned a quarter of a second ahead, which covers the Wi-Fi.
- Dragging your own marker, joining, memory and laptop load: the rows of `npm run perf`, all within budget.
