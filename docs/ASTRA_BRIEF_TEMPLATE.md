# Astra brief template

The lead fills one of these per speed task. One brief, one number, one Codex session. Astra's allowance is about 6 to 50 messages every five hours, so a brief is sent only for a measured miss, and never two at once. Text in `<angle brackets>` is a slot. Run details are in `docs/CODEX.md`.

Astra goes first. If its allowance has run out, a Fable 5.2 sub-agent gets the same filled brief, works in its own git worktree, and is held to the same budgets, guardrails, measurement and three-attempt cap. The lead checks its result the same way.

## How the lead runs it

On a clean scratch branch, with the filled brief saved as `prompt.md`:

```
perl -e 'alarm shift; exec @ARGV' 2400 \
codex exec -m gpt-6.2-astra -c model_reasoning_effort=medium \
  -s workspace-write -c approval_policy=never \
  --disable fast_mode --disable ultrafast_mode --disable goals --disable memories \
  -C . --output-schema docs/report.schema.json -o run-report.json --json \
  - < prompt.md > run-events.jsonl
```

The `2400` is the time limit in seconds. Medium effort first; never a fast or priority tier. Codex cannot restrict which files are written, so afterwards the lead runs `git diff --stat`, reverts anything outside the allowed list, re-measures, and runs the robot run, which Astra never sees.

## The brief

```
This prompt overrides AGENTS.md wherever they conflict.

GOAL
Improve one number: <metric> from <measured now> to <target>.

CONTEXT
Measured cause, found by profiling: <one or two sentences, with file and function>.
The number is printed by: <measurement command>. Use the middle value of its 5 runs.

CONSTRAINTS
Edit only these files: <files>.
Do not edit anything else. Never edit: the measurement script, the robot run,
any test or its expected results, package.json, lockfiles, configs, documents.
Add no dependency, no new tests, no new helper or abstraction layer. Reuse
existing code. Preserve all behaviour that callers and players rely on.

None of these may get worse:
1. Every other row of the speed table: within its budget and not more than 5%
   worse than your baseline run.
2. Nothing is removed, shortened, skipped or simplified: no feature, animation,
   sound, vibration, text, game rule or failure handling.
3. The screen looks the same: the screenshots the measurement command saves
   match the baseline set. Animation lengths and curves are unchanged.
4. Behaviour is the same on slow phones and bad connections, not only in the
   measured case.
5. <any guardrail specific to this task>

Do not game the number: no special-casing the measured inputs, no caching
results, no lowering how often things update, how many messages are sent, or
how much work is done. A change that improves the goal and breaks any line
above is a failed attempt: revert it.

METHOD
Run the measurement command once before any edit; that is your baseline.
Make one small change per attempt, one commit per attempt, with before and
after numbers in the commit message. Measure once after each attempt. If an
attempt does not beat the previous number by more than 5%, revert it.
Fix the measured cause. Do not look for other things to improve.

Allowed commands: the measurement command, and <quick check command> once at
the end. Do not run the full test suite, lint clean-up, or a review of your
own work.

DONE WHEN
The first of: the target is reached, or <3> attempts have been made.
Stop early only if the fix needs a file outside the list, a command fails and
you cannot proceed, or a step would delete something. Then stop and report; do
not ask and do not widen the scope.

REPORT
Fill the report schema: result (reached / improved but short / no gain); the
speed table before and after; each attempt (change, number, kept or reverted);
files changed; every blocker, failed command and missing tool you met; up to
3 things you saw and did not touch.
```

`docs/report.schema.json` holds exactly those report fields, so the shape of the report is fixed by the file and not by asking for brevity.

## Slots for this game

- Measurement command: `npm run perf -- --quick` (about 80 seconds; prints the whole table). The 30-round memory row needs `npm run perf` (about 5 minutes).
- Quick check command: `npm run play -- --quick` (about 70 seconds).
- The budgets are in `checks/perf.js` and nowhere else. The robot run is `checks/play.js`. Neither may be edited by whoever does the speed work.
