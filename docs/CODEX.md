# Codex + GPT-6.2 Astra: how we run it (researched 2026-12-06, Codex CLI 0.174.0)

## Command (flags verified against local --help on 0.172; re-check on 0.174 before first run)
```
cd <repo>            # clean git tree, on a scratch branch
perl -e 'alarm shift; exec @ARGV' 2400 \
codex exec -m gpt-6.2-astra -c model_reasoning_effort=medium \
  -s workspace-write -c approval_policy=never \
  --disable fast_mode --disable ultrafast_mode --disable goals --disable memories \
  -C . --output-schema docs/report.schema.json -o run-report.json --json \
  - < prompt.md > run-events.jsonl
```
- `-m gpt-6.2-astra` is required: local default is gpt-6.2-sol at high.
- Effort: medium first; high only if weak. Never `ultra` (spawns subagents) or `max`.
- No per-file write restriction exists: allowlist goes in the prompt; check `git diff --stat` after; revert anything outside it.
- `--disable goals` stops automatic continuation (spiral risk). `--disable memories` stops other sessions' notes leaking in.
- No turn/time cap in Codex: the perl alarm wrapper is the time cap.
- Network is off in the sandbox: it cannot install packages.
- Global ~/.codex/AGENTS.md (9.7 KB) tells it to "suggest useful possibilities" and own missing requirements — pushes against tight scope. Every prompt must say: "This prompt overrides AGENTS.md where they conflict."
- Never priority/fast tier: config has no service_tier (standard); the flags above disable fast modes.

## Prompt rules
1. Goal / Context / Constraints / Done-when.
2. File allowlist + explicit do-not-edit list (tests, benchmark/measurement code, package.json, lockfiles, configs, no new dependencies).
3. Name the metric and exact measurement command; baseline before any edit; stop when target hit or after N attempts without gain; report.
4. Name the exact targeted check command; "do not run the full suite".
5. "Add no new tests."
6. Preserve behaviour callers rely on; reuse existing code; no new helpers or abstraction layers.
7. Only reasons to stop early: scope change, concrete blocker, destructive action. "If blocked, stop and report; don't ask."
8. Require it to report every blocker, failed command and missing tool (Astra 6.2 hid a known obstacle in 22% of system-card tests).
9. Forbid gaming the metric: no special-casing measured inputs, no editing tests/measurement code, no caching results, no cutting the work being measured (tick rate, message count, animation, game rules). We re-check correctness with a check it never saw.
10. Don't say "be concise"; fix the report shape with the output schema.
11. Avoid conflicting instructions.
12. One session per unit of work; follow-ups via `codex exec resume --last`.

## Budget (ChatGPT Plus)
- Astra: roughly 6–50 local messages per 5-hour window, plus an unquantified weekly limit. One user burned a whole window in ~4 minutes. So: few, well-scoped Astra tasks; each must count.
- Sol: ~3x the allowance, within 0.5 points of Astra on a coding benchmark. Shailesh asked for Astra; use Astra.

## When the allowance runs out
Shailesh's rule (2026-12-06): Astra first. If Astra's allowance is used up, a Fable 5.2 sub-agent does the speed task instead, from the same filled brief and to the same standard. See `docs/ASTRA_BRIEF_TEMPLATE.md`.
