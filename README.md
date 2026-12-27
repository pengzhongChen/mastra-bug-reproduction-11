# `resumeData` that fails the step's `resumeSchema` permanently fails the parent run when the step is inside a nested workflow

`npm install && npm run repro`

No API keys, LLM provider, database or Docker services are needed; the reproduction uses `InMemoryStore`.

## What it does

1. A parent workflow runs a nested workflow `child` as a step. Inside `child`, a step `ask`
   suspends with a `resumeSchema` that requires `who` to be a string.
2. The reproduction calls `resume({ step: ['child', 'ask'], resumeData: { who: 12345 } })` — data
   that violates that schema.
3. It reads both snapshots, tries to recover, and then repeats the same bad call against a
   top-level step with the same schema as a control.

## Expected output

```
parent before  = suspended {"child":[0]}
core version   = 1.91.0
resume status  = failed (no error thrown to the caller)
calls          = ["ask:suspend"] <- no step ran
parent after   = failed {}
child after    = suspended
--- recovery: the same call with valid resumeData ---
  THREW       = This workflow run was not suspended
--- control: the same bad resumeData on a top-level step ---
  flat before = suspended
  flat THREW  = Invalid resume data:
  flat after  = suspended {"ask":[0]}
  flat retry  = success <- still resumable
```

## Why it is a bug

- On a top-level step, invalid `resumeData` is rejected before anything is claimed: `resume()`
  throws `Invalid resume data`, the run stays `suspended`, and a corrected call still works.
- On the same step inside a nested workflow, the parent validates `resumeData` against `child`'s
  own `resumeSchema` — which a nested-workflow step does not have — so the check is skipped and the
  run is claimed. The nested run then rejects the data from inside the parent's execution.
- The parent run ends `failed` with an empty `suspendedPaths`, while the nested run is still
  `suspended`. **No step ran**, yet the run can no longer be resumed: the corrected call throws
  `This workflow run was not suspended`.
- The same `resumeSchema` therefore gives opposite guarantees depending on where the step sits.
