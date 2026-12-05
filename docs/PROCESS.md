# How we build a product

For the agent leading the work; Shailesh can skim it. Nothing in it is specific to this game.

The product is decided whole, with Shailesh, before parts are built. The real thing runs end to end early, and after that only the real thing is judged.

For this game the design conversation is finished: Shailesh accepted every recommendation on 2026-12-06 (recorded in `docs/PROJECT.md`, "Decisions"). From then on nothing stops for his input until the game is finished. The lead decides in his interest and records each decision with its reason; the orchestrator sends him short updates at milestones and screenshots of the three looks, and his reply overrules whenever it comes.

## Who does what

- Shailesh: intent, use cases, humour, taste picks on finished screens, playing it with friends.
- Orchestrator (Opus 5.5): the only one who talks to Shailesh. Brings him one question at a time with the lead's recommendation, and guards his attention.
- Lead (Fable 5.2): owns the product and every number. Writes the design documents, the task contracts, the Astra briefs, and the code that runs on every frame or every message. Makes the final call after each review.
- Opus sub-agents: build one bounded slice each; play the product as fresh reviewers.
- Haiku sub-agents: facts and locations only.
- GPT through Codex (Sol, the default model, with about three times Astra's allowance): reads each slice's code changes once for bugs. A different model family misses different things.
- Astra through Codex: speed work only, only from a filled brief. If Astra's allowance runs out, a Fable sub-agent does the same speed task from the same brief, to the same standard: same budgets, same guardrails, same measurement, same cap of three attempts.

## The task contract

Every task given to any agent states: what done looks like (something visible in the running product), the one number that matters, the files in scope, a stop time, and "stuck for 30 minutes: stop and report with data".

## Phases

| Phase | Done looks like | The number | Who checks |
|---|---|---|---|
| 1. Design conversation | `docs/PROJECT.md` holds the use cases, concepts, states, rules that always hold, and every flow step by step, including what happens on failure | Screen states with no answer to "what do I do now, or who are we waiting for": 0 | Shailesh accepts a recap of a few lines; lead checks the document |
| 2. Skeleton | The whole product works end to end through the real entry point with a plain look. The two standing checks exist (below). Each assumption the design rests on has had its cheapest real test | Robot run: 20 full sessions in a row, 0 stuck. Untested assumptions: 0 | Robots; Shailesh uses it once on his own phone |
| 3. Look | Three different directions, each built as the finished key screen in the running product. After his pick, every component is derived from it | Components with no one-line reason in `docs/DESIGN.md`: 0. Overflow, clipping or misalignment at phone and big-screen sizes: 0 | Shailesh picks by gut; a fresh player checks the rest |
| 4. Build | One flow per slice, each reviewed once | After every slice: robot run passes and the speed table is within budget | Lead |
| 5. Real play | A real session with real people; the fix list from it is fixed once | The three delight signals (below) | Shailesh |

The look starts from real references (what to take, what to leave) and a direction brief with four to six colours, criticised once before any code.

## Where Shailesh is needed

In general:

1. The design conversation, one topic at a time, each with a recommendation.
2. Skeleton: use it once on his phone. One question: does the core interaction feel right?
3. Look: pick one of three finished key screens. Pick the name from a shortlist.
4. Content: mark a sample of 30 items funny, flat or wrong. His marks retune the rest.
5. Real play: host one session, watch, then say ship or not.

For this game he changed three of these. Nothing waits for him: the lead builds three finished directions of the dial screen and carries on with its own pick, while the orchestrator sends him screenshots of all three; if he prefers another, his pick replaces it. He marks no cards: a fresh reader agent cuts the weak ones. The name is settled (see `docs/PROJECT.md`). He can try the skeleton on his phone at any time, and real play is still his.

Nothing else reaches him, apart from what his global instructions always reserve.

## Review without spirals

- One review per slice, of built work, never of plans.
- Two fresh readers in parallel, neither shown the builder's reasoning. An Opus player uses the running product at phone size through the whole flow. GPT reads the code changes for bugs. Both return a list of faults. No scores.
- The lead sorts the list into fix or not a fault. The builder fixes once. Fixes are confirmed by the robot run and by looking at the screen, not by another review.
- Hard caps: one review round per slice; one round of criticism on the design brief; three attempts per Astra brief; 30 minutes stuck.
- On any failure: collect the data, find the root cause, make the call, then add the smallest real check that would have caught it to the robot run and show it failing on the old version. A new written rule only after the same failure happens twice.

## Delight

Designed in: `docs/PROJECT.md` names the few moments where people should react, and for each one what they should feel and what the product does. Boldness is spent on one moment. Everything else is quiet and instant.

Verified with the real product, never by scores:

- The lead watches a screen recording of each moment before anyone else sees it.
- Shailesh uses the skeleton on his phone.
- At real play he watches for three signals: people react out loud at the big moment; nobody needs help; someone asks to go again without being prompted.

## Bugs

Prevented: the server owns one table of states and moves between them, copied from `docs/PROJECT.md`. Screens only draw what the server says.

Caught by two standing checks, both through the real entry point:

- `npm run play`: the robot run. Real server, real pages, the smallest to the largest group size, full sessions with chaos: refresh, screen lock, leaving, joining late, double taps, several fingers at once. It fails on a stuck state, an error, or two screens disagreeing.
- A golden check of the scoring against a table worked out by hand.

When replacing an old version, every bug known in it (here the list in `docs/PROJECT.md`, "How each old bug is closed") becomes either a rule in `docs/PROJECT.md` that makes it impossible or a case in the robot run.

Before real play: one full session on real phones, one iPhone and one mid-range Android. No unit tests.

## Speed

The lead sets the budgets before the skeleton. `npm run perf` prints the whole table, budget beside actual, on a slowed-down phone profile; the budgets live only in that script. Speed comes first from design, the lead's work. When a row misses its budget:

1. The lead profiles and names the cause.
2. The lead fills `docs/ASTRA_BRIEF_TEMPLATE.md`: one number to improve, a fixed list of files, every other row as a guardrail, three attempts.
3. Astra runs once, with the command in the template, on a scratch branch, normal tier, under a 40-minute time limit.
4. The lead re-measures, confirms only allowed files changed, compares before and after screenshots and recordings, then merges or throws the work away. Astra's own report is not evidence.
5. If Astra's allowance is used up, the lead gives the same filled brief to a Fable sub-agent in its own git worktree, and checks the result in exactly the same way.

Astra's allowance is small (about 6 to 50 messages every five hours), so a brief goes out only for a measured miss, one at a time, biggest first. If every row is within budget, Astra is not called.
