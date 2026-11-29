# Zero-setup start and conversational personalization

Status: `specified`. This is the 29 November 2026 product direction for the local Bloom
workspace. See [operability](../operability.md) for what the pinned systems run today.

## Open a chat

After a fresh recursive clone, `npm run setup` and `npm start` bring up the workspace. Aim
for a first chat turn in about two minutes on a clean install, with at most one click in
Bloom. The first screen is a chat with **Guide**, a built-in `agent.template`. Guide helps
people learn the workspace and offers to set up assistants for the jobs they describe.
Guide is the sole starter template. People can keep chatting when they skip that offer.

### Model discovery and fallback

- **D12 — declared local routes.** At start, Bloom can check a model route declared in
  its launch settings. The same-machine check uses a bounded list-model request, sends
  no user content or credentials, and follows no redirects. Bloom includes no bundled
  service addresses. A successful check identifies the model, shows **Found a model on
  this computer**, and provides an off switch. The person can also connect a local model
  in the workspace.
- **D13 — scripted demo.** With no usable local model, Guide runs in the scripted demo.
  Label the chat and its replies as a demo so the person knows they are scripted.
  **Connect a model** is the single action for seeing plain local setup guidance and
  configuring a model. The demo needs no download or credential.
- **D14 — own-key route.** Guide explains the route and points to the terminal command
  that opens the operating system credential prompt (`bloom setup`, then **Use my own API
  key**). Live cloud runs stay terminal-only,
  require `--allow-cloud`, and run in the sandbox. The browser never asks for, receives, or
  stores a key. Subscription access follows the separate [model access](model-access.md)
  contract.

### Starter safety (D11)

Seed records the starter policy with explicit `starter` origin. Its read behavior matches
level 2, within a folder the person explicitly opens. The workspace displays **Starter
safety** and what it allows. An unopened folder grants no access. Writes, commands, external
or irreversible actions, spend, and credentials never run automatically. External actions
have no execution path under the starter policy. Spend and credentials always require the
person. Starter approvals cannot create a standing permission or raise the starter policy's
level. The person's explicit choice of an autonomy level takes effect immediately and
replaces the starter policy. The level picker starts with every choice unselected.

Each approval card describes one action and names the setting that caused it. **Change**
opens that exact setting. Cards offer **Allow once**, **Always allow**, and **Refuse** when
those choices are available. Always-allow is available only where the person's policy
permits a standing permission. Show its effect before recording it.

## Personalize in chat

Guide offers setup in the chat, one question at a time. Each question can be skipped.
Someone can stop the conversation and resume at their saved step after a reload or in a
later visit. The welcome appears once. The chat transcript persists across reloads.

| Topic | What the person chooses |
| --- | --- |
| Assistants | Names, roles, and what each assistant should help with |
| Model | A route, with a terminal handoff for an own-key route |
| Autonomy | An explicit level and any available approval settings |
| Questions | How and when to receive questions |
| Data and context | A folder the person opens and any context routes they turn on |

Personalization uses the existing setup store and `setup.answers` progress. Saved agents
and policies conform to Seed's `agent.definition` and `autonomy.policy` records. A key,
token, or endpoint never belongs in these records. Context access is opt-in and scoped to
what the person opened or enabled. People can change or revoke routes in settings. See
[context access](context-access.md).

## Existing installations

Bloom checks for a saved cloud provider before evaluating setup completion. Refusing a cloud
provider preserves the saved setup progress for the terminal route.

| Existing state | What opens |
| --- | --- |
| Saved cloud provider, with either setup state | `EGRESS_REFUSED` in the local web workspace. Use the existing terminal route. |
| Finished setup without a saved cloud provider | The workspace with the person's own agents and settings |
| Unfinished setup without a saved cloud provider | Guide with starter safety and an offer to resume the saved setup |

Saving a setup answer, finishing setup, or connecting a model takes effect in the current
workspace. The person can keep the conversation open while settings change.

## Advanced setup

**Advanced setup** in the workspace opens the existing eight steps. `bloom setup` and
`node bin/bloom.mjs setup` remain available as advanced, deprecated entry points. Existing
options, including `--answers`, `--template`, and `--status`, keep their behavior.

| Step | What it covers |
| --- | --- |
| 1. Welcome | Begin or keep exploring |
| 2. Model routes | Choose and order model routes |
| 3. Workflow style | Choose simple or advanced |
| 4. Autonomy | Choose one of the five levels, with nothing preselected |
| 5. Questions | Choose delivery and quiet hours |
| 6. Context routes | Review and enable individual routes |
| 7. First agent | Choose a template or start from scratch, then name the agent and give it a job |
| 8. Review | Review, change, or finish the saved choices |

The [setup script](../../templates/agent-setup/setup-script.json) drives the advanced path.
The two copies in Bloom and Vivarium remain byte-identical and the umbrella check enforces
the match. See [ADR-0006](../adr/0006-chat-first-onboarding.md) for the proposed change to
first-run order and [ADR-0003](../adr/0003-first-run-setup-and-no-default-autonomy.md) for
the explicit-choice rule.
