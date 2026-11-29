# Operability

Status: this page records one path and keeps it honest: a person clones the tree, runs one
setup command, answers first-run setup, and runs an agent session on their own machine.
Each row says what "operable" means for one step, the label the step has earned, and the
evidence behind the label. `implemented` means the behavior is in the code and exercised
by tests. `specified` means a published design defines it. `planned` means the roadmap
names it. `observed` requires a dated run with recorded evidence.

| # | Operable when | Label | Evidence |
| --- | --- | --- | --- |
| O1 | A fresh `git clone --recurse-submodules` plus one command (`npm run setup`) checks Node ≥ 22.13, brings every submodule to its gitlink, installs bloom's dependencies at its pin, and prints the next step. It is idempotent and never needs a key. | implemented | [scripts/lib/setup.mjs](../scripts/lib/setup.mjs), held by [test/setup.test.mjs](../test/setup.test.mjs) |
| O2 | `npm run doctor` reports, per system, pin, version, and "tests at pin: pass/fail/skipped". For bloom it adds installed, setup complete, a runnable route, and the chosen level, read through bloom's own command. It never prints an endpoint, key, or path. | implemented | [scripts/lib/doctor.mjs](../scripts/lib/doctor.mjs), held by [test/doctor.test.mjs](../test/doctor.test.mjs) |
| O3 | First-run setup runs its eight steps in a terminal; the autonomy step opens with nothing chosen and accepts only an explicit 1–5. The answers, the agent definition, and the autonomy policy are stored in the person's data directory, never in a repository. | implemented | bloom's `bloom setup`, the shipped copy of [the setup script](../templates/agent-setup/setup-script.json), seed's agent-definition and autonomy-policy contracts; held by bloom's setup tests and the byte-equality drift rule in `npm run check` |
| O4 | For an own-key route, the person types the key in the operating system's credential prompt. The config holds a store reference. The agent definition omits the key and the endpoint. | implemented | bloom's credential store slice, tested with a stub. The route policy is in [Model access](product/model-access.md) and [ADR-0004](adr/0004-model-access-routes.md). |
| O5 | A session refuses to start until setup is complete and a route is ready (`--demo` exempt). A ready session enforces the chosen level per the design brief's action-class table; every question names the setting that caused it. | implemented | bloom's session gate, held by its per-level matrix tests; the table is [section 2.3 of the brief](vision/design-brief.md), the decision [ADR-0003](adr/0003-first-run-setup-and-no-default-autonomy.md) |
| O6 | The local web workspace uses the same setup records and policy as the terminal. Real turns require completed setup. | implemented | bloom's web workspace reads the same readiness, exercised by its session tests. |
| O7 | CI runs a secret-free end-to-end smoke: setup from an answers fixture, then one headless session against a fake chat-completions provider started inside the test, a write and a command passing through the gate, then session export asserted. | implemented | bloom's `npm run smoke`, run by its CI on every desktop and by the umbrella's `smoke` job at the pin |
| O8 | The Windows credential adapter prompts through Windows, stores the credential, and checks presence without reading the value into the application. | implemented | bloom #28. Tested with a stub and in Windows CI with a synthetic credential. |
| O9 | The local web workspace presents the first-run setup when setup is incomplete, using the same steps and records as the terminal. | implemented | bloom's web first-run flow ([First-run setup](product/first-run-setup.md)), tested with a stub provider and in CI on Linux, macOS, and Windows. |
| O10 | The subscription route can use a person's existing subscription. | specified | [Model access](product/model-access.md). Vendor sign-in is pending. |

## Verify the pinned checkout

- `npm run setup` in a fresh clone: submodules at their gitlinks, bloom's dependencies
  installed, the next step printed; a second run changes nothing.
- `npm run doctor`: every system's pin, version, and test verdict at that pin; bloom's
  install state, setup state, route state, and chosen level, read through bloom's own
  command.
- The pinned bloom: `bloom setup` (interactive, `--answers`, `--template`, `--status`),
  web first-run setup, model keys in the OS credential store, sessions gated on setup and
  level, the scripted demo, `bloom doctor`, and the end-to-end smoke, all offline with no
  key.
- The umbrella checks that systems' dependency pins agree with the pins it records and
  runs `npm ci` at the bloom pin. It also runs each system's tests at its pin and the smoke
  job. Bloom runs its suite on three desktops, its browser check, and the smoke.

## What is still to ship

Subscription access depends on vendor sign-in. The desktop shell is planned in the
[system roadmap](roadmap/system-work.md).
