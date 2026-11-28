# Operability

Status: this page is the honest state of one path: a person clones the tree, runs one setup
command, answers first-run setup, and runs an agent session on their own machine. Each row
says what "operable" means for one step, the label that step carries today, and the evidence
behind the label. Labels follow the repository rule: `implemented` (the behavior is in the
code and its tests exercise it), `specified` (a document defines it, the code does not do it
yet), `planned` (a roadmap row names it). No row is upgraded without its evidence.

| # | Operable when | Label | Evidence |
| --- | --- | --- | --- |
| O1 | A fresh `git clone --recurse-submodules` plus one command (`npm run setup`) checks Node ≥ 22.13, brings every submodule to its gitlink, installs bloom's dependencies at its pin, and prints the next step. It is idempotent and never needs a key. | implemented | [scripts/lib/setup.mjs](../scripts/lib/setup.mjs), held by [test/setup.test.mjs](../test/setup.test.mjs) |
| O2 | `npm run doctor` reports, per system, pin, version, and "tests at pin: pass/fail/skipped". For bloom it adds install state; until the pinned bloom grows a setup command, it says `setup: not available at this pin` instead of inventing an answer. It never prints an endpoint, key, or path. | implemented | [scripts/lib/doctor.mjs](../scripts/lib/doctor.mjs), held by [test/doctor.test.mjs](../test/doctor.test.mjs) |
| O3 | First-run setup runs its eight steps in a terminal; the autonomy step opens with nothing chosen and accepts only an explicit 1–5. Answers, the agent definition, and the autonomy policy are stored in the person's data, never in a repository. | specified | The eight steps as data: [setup-script.json](../templates/agent-setup/setup-script.json); the prose: [first-run setup](product/first-run-setup.md); bloom's terminal slice is `planned` in [system-work.md](roadmap/system-work.md) |
| O4 | An own-key route stores the key through the OS credential store's own prompt, typed by the person. Config holds a reference; the definition never holds a key or endpoint. | specified | [model access](product/model-access.md) and [ADR-0004](adr/0004-model-access-routes.md); no adapter for the store is shipped yet |
| O5 | A session refuses to start until setup is complete and a route is ready, then enforces the chosen autonomy level per the design brief's action-class table; every question names the setting that caused it. | specified | [ADR-0003](adr/0003-first-run-setup-and-no-default-autonomy.md); bloom's coding loop asks before every write and command today ([architecture](../systems/bloom/docs/architecture.md)), without levels |
| O6 | The local web workspace reads the same completed setup and policy and refuses real turns without it. | specified | bloom's web workspace reads the same provider rules as the terminal today; the setup-readiness refusal is `planned` |
| O7 | CI runs a secret-free end-to-end smoke: setup from an answers fixture, one headless session against a fake provider started inside the test, a write and a command through the gate, then session export asserted. | planned | [the smoke slice](roadmap/system-work.md) in bloom; CI today runs each system's own tests at its pin |
| O8 | This table, the README "Run it" section, and the ledgers match what runs, with labels. | implemented | this page; [README "Run it"](../README.md#run-it); the ledgers live in each system |

## What runs today, observed

- `npm run setup` in a fresh clone: submodules at their gitlinks, bloom's dependencies
  installed, the next step printed; a second run changes nothing.
- `npm run doctor`: every system's pin, version, and test verdict at that pin; bloom
  installed and `setup: not available at this pin`.
- The pinned bloom: `npm test`, the scripted web demo, `bloom eval --smoke`, and a headless
  scripted run all pass offline with no key. bloom's own labels are in
  [its capability ledger](../systems/bloom/docs/capabilities/index.json).

## What does not run yet

The first-run setup screens, the model-route readiness, the autonomy levels, the credential
store, and the session gate do not exist in the pinned code. Until they land in their owning
repositories and the pins move, this table says `specified` or `planned` for those rows and
the doctor says what is missing instead of guessing.
