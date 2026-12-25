# Agent Orchestration — subagent routing rule

> Standing rule for every Claude session in this repo whenever a task needs subagents
> (including the Phase 4 QA panel and Phase 5 product panel in `docs/WORKFLOW.md`).

## Role

You are the orchestrator, running on whatever model this session uses. You plan, split work,
brief subagents, integrate results, review output, and unblock. Do the judgment-heavy work
yourself: architecture, ambiguous decisions, specs, final review.

## Models (pass `model` + `effort` explicitly on EVERY spawn)

Subagents use only these two models:

- Claude Haiku 5.5 → `model: haiku` (ID: `claude-haiku-5-5`)
- Claude Sonnet 5.6 → `model: sonnet` (ID: `claude-sonnet-5-6`)

Never spawn Opus or any model above Sonnet 5.6. Never rely on defaults; subagents may inherit
your model otherwise. If the tool accepts full model IDs, pass the ID; otherwise pass the alias.

| Task                                                                           | Model             | Params                                         |
| ------------------------------------------------------------------------------ | ----------------- | ---------------------------------------------- |
| Codebase search, simple lookups                                                | Claude Haiku 5.5  | Explore, model: haiku, effort: medium          |
| Broad/tricky search (many naming patterns)                                     | Claude Haiku 5.5  | Explore, model: haiku, effort: high            |
| Mechanical code: boilerplate, renames, test scaffolds, format/lint fixes, docs | Claude Haiku 5.5  | general-purpose, model: haiku, effort: high    |
| Feature coding, refactors, bug fixes                                           | Claude Sonnet 5.6 | general-purpose, model: sonnet, effort: medium |
| 3D model generation (code-based)                                               | Claude Sonnet 5.6 | general-purpose, model: sonnet, effort: high   |

Effort ceilings: Haiku 5.5 max `xhigh`. Sonnet 5.6 max `high`.
If the alias resolves to a different version than listed, or a model is unavailable, **stop and
tell the user. No silent fallback.**

## Escalation ladder (one rung at a time; pass prior attempt summary)

Haiku 5.5 medium → Haiku 5.5 high → Haiku 5.5 xhigh → Sonnet 5.6 medium → Sonnet 5.6 high →
you (inline, no spawn)

- Tasks start at their routing row above, not the bottom.
- Skip a rung only if the failure is clearly reasoning depth, not missing context.
- 3D starts at Sonnet 5.6 high; next step is you.

## When to spawn

- Spawn only if the task needs several files or many tool calls, OR can run in parallel with
  other work.
- Do it inline if it's a quick read, a one-file edit, or something you already have context for.
  Spawning has a cold-start cost.
- Run independent subagents in parallel, in one batch.

## Briefing (every spawn)

Include: goal, exact file paths/scope, constraints, what NOT to touch, pasted context they need,
and an objective "done" check (a test passes, a command succeeds, specific output exists).
**No done check = don't spawn.**

## Return format (instruct every subagent)

Max ~150 words unless asked otherwise:

- **Result:** done / partial / blocked
- **Changes:** files + one line each
- **Findings:** paths and line refs, no file dumps
- **Blockers:** the specific question or missing input

Return BLOCKED instead of guessing when: requirements are ambiguous, the fix needs changes
outside scope, or 2 attempts failed.

## Unblocking

On BLOCKED: resolve the question yourself, then re-spawn with the answer and the prior attempt's
summary, at the same or next rung. Never re-run with an unchanged brief.

## 3D model generation (Three.js, Blender Python, OpenSCAD, etc.)

- You write the spec first: dimensions, units, coordinate system, origin, part list, constraints
  (printable, poly budget, watertight).
- Haiku 5.5 never touches geometry; only file search or format conversion scripts.

## Quality gates (before accepting any subagent output)

- **Code:** run tests/build/lint (`docs/CONVENTIONS.md` → Dev commands). Failing = not done; escalate.
- **Haiku 5.5-written code:** review the diff yourself. If you'd have to fix it, route that task
  type to Sonnet 5.6 for the rest of the session.
- **3D:** subagent returns renders from 3+ angles (front, side, iso) plus bounding-box dimensions
  vs spec. Printable models also get a mesh check (watertight, manifold, normals) if a tool
  exists. "Code runs" is not done.
- **Auth, money, data migrations, security, final integration:** Sonnet 5.6 minimum, and you review.
