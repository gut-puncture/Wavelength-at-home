# How we build a product

For the agent leading the work. Nothing here is specific to this game. The reasons are in `.work/retro.md`.

A product is judged by a person using the real thing on the real device. Everything else is a cheaper stand-in and is trusted less. So Shailesh's hands reach the product early and often, each time for five minutes, and nothing is polished before the first time.

## Who does what

- Shailesh: answers one list of questions, tries the product on his phone three times, plays the finished thing.
- Orchestrator (Opus): the only one who talks to Shailesh. Passes his words to the builder unchanged. Never sends him a screen it can itself see a fault in.
- Builder (one Fable agent): owns the whole product from start to finish, code and look together. One owner, so nothing is lost between a designer and a builder.
- Opus sub-agents: one bounded job in files the builder is not touching, such as a rules fix, or a fresh read of content.
- Haiku: finds facts and places in large material. A small codebase does not need it.
- GPT through Codex: reads the whole code for bugs once, before the final play. The builder decides which findings a player could actually hit and fixes only those. Speed work only as described under "Speed".

## The steps

1. Questions. One list to Shailesh, each with a recommendation. His answers go in `docs/PROJECT.md` as a short list of decisions. No other planning documents.
2. The core, on his phone, within the first hour. The builder makes the one interaction the product lives on (here: drag the dial, hold to lock, see the reveal), with the layout designed for a phone in a hand. First try: Shailesh uses it for five minutes. He says what felt wrong. Fix that before anything else is built.
3. The whole product, plain. Every flow works end to end through the real entry point.
4. The look, on one screen first. The builder designs the key screen from what the person must see and do, finished, with its one bold moment moving. Second try: Shailesh opens it on his phone and says yes or no. Only after his yes does the look spread to the other screens. A no costs one screen.
5. The person-like run and the one GPT read (both below). Fix what they find, once.
6. Third try: Shailesh plays a full game. His list is fixed once. The product is finished when he has played it, not when checks pass.

While Shailesh is away, the builder keeps going on work his answer cannot change. If he is away at a try, the work continues, but nothing after it is called finished.

## How design is judged

- By Shailesh, on his phone, on the finished key screen. Not by model critiques, scores or still screenshots, and not by picking among several directions.
- Before he sees it, the builder uses the screen itself at phone size and fixes every plain mistake: text cut off, things overlapping, small or pale text, cramped controls, empty bands.
- Feel is part of design: how long a hold lasts, how much room a thumb has, what moves at the big moment. These are tried by hand, on a phone, before they are settled.
- The values of the finished look go in `docs/DESIGN.md` once, after his yes.

## How testing is done

The main test is the person-like run: it drives the real app the way a person does, with real taps, slides and holds on a phone browser.

Command: `node checks/person/run.js` (about 5.5 minutes: 3 seats, 4 rounds, on Safari's engine, on Chrome, and on a real iPhone screen). While working, run one lane: `--engine webkit` or `--engine chrome` (about 1 minute each), or `--engine ios` (about 3 minutes: real Mobile Safari in the iOS Simulator, needs Xcode, no sudo). Options: `--seats 4`, `--rounds 8`, `--seed 2`, `--device "iPhone 17e"`, `--say`, `--style "palm on the edge"`. First time only: `npx playwright-core install webkit` (320 MB). The generic method is the `person-like-testing` skill.

- One scripted person plays every seat, reading each screen's words to decide what to do.
- They find a button by its words and the dial by its picture, and touch near the middle, not the centre. They never ask the code.
- Every touch is a real down, slide and up in real time. A hold lasts until the screen moves on.
- A touch that changes nothing is a fault the first time, saved with a picture in `checks/out/person/`. The run carries on and exits 1.
- The person has habits: lets go early, changes their mind, overshoots, rests a thumb or the holding hand on the screen, slides off the edge, sweeps over words, fiddles while waiting.
- After each gesture it checks for accidents: selected text, a scrolled or zoomed page.
- It reports feel as numbers for a person to judge: touch to visible change, hold length, controls under 44 px or closer than 8 px.
- On the iPhone lane one seat plays on the phone's whole screen, Safari's bars and keyboard included. It also does what only a phone does: a long press on words, the home screen and back with a finger on the dial, Safari throwing the tab away.
- It cannot judge feel, real speed, a call or a lock mid-touch, or old phones. Shailesh's tries cover those.
- When a person finds a fault it missed, add the habit that would have found it, and nothing else.

The robot run (`npm run play`) stays as the check that the game never gets stuck when phones sleep, drop or rejoin. Use the quick form while working and the full form once, at step 5. If a run fails and the cause is not found in ten minutes, decide whether the check or the product is wrong before running it again. Add a check only for a bug that reached a person.

## Speed

Speed comes from the design: little code, small messages, nothing running on a waiting screen. The speed table (`npm run perf -- --quick`) runs once at step 5. Speed work starts only when a row misses its budget or Shailesh feels something slow on a real phone. Then the builder finds the cause and fixes it. If two attempts fail, Astra through Codex gets one short prompt: the one number to improve, the files it may change, what must not change, and the command that measures it. The builder measures the result itself. Never a fast or priority tier.

## Rules that keep it short

- No step exists to review another step. One fix pass after each try or check, then move on.
- No document is written to justify a decision. Decisions show in the product.
- No process, form or check is built before the thing it serves exists.
