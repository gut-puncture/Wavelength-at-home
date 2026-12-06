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

> Slot: the person-like run is being designed separately. When it exists, its command and rules go here.

Whatever form it takes, these hold:

- It sees only the screen. It never asks the code where a control is or when it is ready.
- An action that does nothing is a failure the first time. No silent retries.
- It runs on the browsers people have, including iPhone Safari's engine.
- One person can play several seats, change their mind, and miss.

Until it exists, the builder plays one full game by hand in a browser at phone size before each of Shailesh's tries, and his tries are the test.

The robot run (`npm run play`) stays as the check that the game never gets stuck when phones sleep, drop or rejoin. Use the quick form while working and the full form once, at step 5. If a run fails and the cause is not found in ten minutes, decide whether the check or the product is wrong before running it again. Add a check only for a bug that reached a person.

## Speed

Speed comes from the design: little code, small messages, nothing running on a waiting screen. The speed table (`npm run perf -- --quick`) runs once at step 5. Speed work starts only when a row misses its budget or Shailesh feels something slow on a real phone. Then the builder finds the cause and fixes it. If two attempts fail, Astra through Codex gets one short prompt: the one number to improve, the files it may change, what must not change, and the command that measures it. The builder measures the result itself. Never a fast or priority tier.

## Rules that keep it short

- No step exists to review another step. One fix pass after each try or check, then move on.
- No document is written to justify a decision. Decisions show in the product.
- No process, form or check is built before the thing it serves exists.
