<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/vivarium-banner-dark.svg">
  <img src=".github/assets/vivarium-banner-light.svg" alt="Vivarium banner: an arched glass case on a base with a young two-leaf sprout inside, and the tagline Seven systems, one agent platform." width="1280">
</picture>

# Vivarium

Seven systems, one agent platform.

Vivarium is a personal agent platform. A person raises an assistant with a character and a job, gives it memory they consent to keep, and works alongside it: it reads what they point it at, asks before it acts outside its bounds, and leaves a record of what it did. It runs on the person's own machine first, and every route it takes to a model, a file, or a service is one the person switched on.

This repository pins the seven systems at exact commits and records what each one owns. The seven repositories hold the product code. This tree records which revisions work together.

bloom is Vivarium's user interface; the other six systems are the parts behind it.

## The systems

| System | Role | Layer |
| --- | --- | --- |
| [seed](https://github.com/Vidoxlabs/seed) | Harness floor: run records, tool identity, provider adapters, the shared contracts | floor |
| [capillary](https://github.com/Vidoxlabs/capillary) | Context: bounded retrieval with sources attached, and relations | peer |
| [myosotis](https://github.com/Vidoxlabs/myosotis) | Memory: consent to keep, structural forget | peer |
| [drosera](https://github.com/Vidoxlabs/drosera) | Tools: tool faces, skills, hooks, cookbooks | peer |
| [aestivation](https://github.com/Vidoxlabs/aestivation) | Review and delegation: plans, verdicts, questions to the person, the assembly gate | peer |
| [bloom](https://github.com/Vidoxlabs/bloom) | User interface: terminal setup, local web workspace, and head agent. The desktop shell is planned. | composer |
| [trellis](https://github.com/Vidoxlabs/trellis) | Testing from outside the call path: shape, behavior, consistency, operational probes | outside |

The floor holds the contracts. The four peers do not import each other; they meet at seed. bloom is the only composer: it is where a person raises an agent and where the parts are put together. trellis tests from outside the call path, so a failure in the tree is not a failure the tree can hide.

## System map

<!-- vivarium:map:start -->
```mermaid
flowchart BT
    bloom["bloom · interface"]
    capillary["capillary · context"]
    myosotis["myosotis · memory"]
    drosera["drosera · tools"]
    aestivation["aestivation · review"]
    trellis["trellis · probes"]:::outside
    seed["seed · harness floor"]:::floor

    bloom -->|imports drosera 1b49e5f| drosera
    bloom -->|imports seed cd65202| seed
    bloom -.->|contracts| seed
    capillary -.->|contracts| seed
    myosotis -.->|contracts| seed
    drosera -.->|contracts| seed
    aestivation -.->|contracts| seed
    capillary -.->|"context to memory, planned"| myosotis
    trellis -.->|probes| bloom
    trellis -.->|probes| capillary
    trellis -.->|probes| myosotis
    trellis -.->|probes| drosera
    trellis -.->|probes| aestivation
    trellis -.->|probes| seed

    linkStyle 2,3,4,5,6,7 stroke-dasharray: 6 4
    linkStyle 8,9,10,11,12,13 stroke-dasharray: 2 4
    classDef floor stroke-width:3px
    classDef outside stroke-dasharray: 4 3
```

Solid is an import today, labelled with the pinned short SHA. Dashed is a contract. Dotted is a probe from outside the call path. Edges marked planned are not built yet.
<!-- vivarium:map:end -->

## Status

<!-- vivarium:status:start -->
| System | Pin | Version | CI |
| --- | --- | --- | --- |
| seed | [cd65202](https://github.com/Vidoxlabs/seed/commit/cd65202b238c8d1c4c3c26aa360e391c0c979775) | 0.12.0 | [![seed tests](https://github.com/Vidoxlabs/seed/actions/workflows/ci.yml/badge.svg)](https://github.com/Vidoxlabs/seed/actions/workflows/ci.yml) |
| capillary | [8436366](https://github.com/Vidoxlabs/capillary/commit/8436366efaabf525c442b84ecec7c0c24b7c4ee4) | 1.3.0 | [![capillary tests](https://github.com/Vidoxlabs/capillary/actions/workflows/ci.yml/badge.svg)](https://github.com/Vidoxlabs/capillary/actions/workflows/ci.yml) |
| myosotis | [206c7a8](https://github.com/Vidoxlabs/myosotis/commit/206c7a82dd18a5ef23029f9866cf450d26b7d917) | 1.2.0 | [![myosotis tests](https://github.com/Vidoxlabs/myosotis/actions/workflows/ci.yml/badge.svg)](https://github.com/Vidoxlabs/myosotis/actions/workflows/ci.yml) |
| drosera | [1b49e5f](https://github.com/Vidoxlabs/drosera/commit/1b49e5f05f2ddcae69820a606e86ab8aad810df0) | 2.4.0 | [![drosera tests](https://github.com/Vidoxlabs/drosera/actions/workflows/ci.yml/badge.svg)](https://github.com/Vidoxlabs/drosera/actions/workflows/ci.yml) |
| aestivation | [de803ba](https://github.com/Vidoxlabs/aestivation/commit/de803badda9e9ea12712c2d8fbcdec2a9ddac1ad) | 0.5.0 | [![aestivation tests](https://github.com/Vidoxlabs/aestivation/actions/workflows/ci.yml/badge.svg)](https://github.com/Vidoxlabs/aestivation/actions/workflows/ci.yml) |
| bloom | [26ba597](https://github.com/Vidoxlabs/bloom/commit/26ba597aaa3e0fa2f4069000b87a5b8df7d065ec) | 0.12.0 | [![bloom tests](https://github.com/Vidoxlabs/bloom/actions/workflows/check.yml/badge.svg)](https://github.com/Vidoxlabs/bloom/actions/workflows/check.yml) |
| trellis | [c0fc6e5](https://github.com/Vidoxlabs/trellis/commit/c0fc6e538b37e390bddc9c412c110a99d5c1cd92) | 0.8.0 | [![trellis tests](https://github.com/Vidoxlabs/trellis/actions/workflows/ci.yml/badge.svg)](https://github.com/Vidoxlabs/trellis/actions/workflows/ci.yml) |
<!-- vivarium:status:end -->

## Quick start

```bash
git clone --recurse-submodules https://github.com/Vidoxlabs/vivarium.git
cd vivarium
npm run check
npm run sync   # move every system to the latest main and regenerate the manifest
```

Already cloned it without the systems? Run `git submodule update --init --recursive`.

`npm run check` is offline and deterministic. It fails when a generated file drifts from the pins, when a submodule is not at its gitlink, when a relative link or a `systems/` path does not resolve, or when a public-safety rule trips. `npm test` runs the unit tests for the tool itself.

## Run it

With Node.js 22.13 or newer, run these commands from the Vivarium checkout.

```bash
npm run setup
npm start
```

Open the workspace link printed in your terminal. The chat-first workspace opens with
Guide and uses a declared local model when available. Without one, it opens a labelled
scripted demo. You can keep chatting, connect a local model, or personalize assistants
with Guide. See the [first-run specification](docs/product/first-run-setup.md) and the
[pinned checkout evidence](docs/operability.md).

`npm run setup` brings the seven systems to their recorded commits and installs the
needed dependencies. `npm run doctor` is optional and reports each system's test verdict
at its pin, along with Bloom's setup status.

Use **Advanced setup** in the workspace to reach the eight steps. The terminal path is
also available as `node bin/bloom.mjs setup` in the Bloom checkout. If you choose your
own API key, enter it through your operating system's credential prompt. Cloud model
calls use the existing terminal sandbox route. Subscription access is **specified**.

## How changes flow

1. **Change a system in its own repository.** A pull request there, its own tests, its own review. Nothing in this repository edits a submodule.
2. **The pin moves here.** Either the scheduled bump opens a pull request with the new pins and the regenerated manifest and map, or a person runs `npm run sync` and opens `chore(systems): bump <names>`. Either way the pin is a commit that is on that system's `main`.
3. **Readers get the prose from the docs hub.** [docs](https://github.com/Vidoxlabs/docs) syncs every system's README and documentation, so this repository links to those pages instead of copying them.
4. **`docs` is linked, not pinned.** It is product-neutral and may serve more than one product, so it is not part of the snapshot. Neither is [videsign](https://github.com/Vidoxlabs/videsign), the design canon this repository's banner follows.

## Links

| Where | What it is |
| --- | --- |
| [docs](https://github.com/Vidoxlabs/docs) | The documentation hub, with every system's documentation synced |
| videsign | The design canon, including the shared banner system |
| [docs/system-map.md](docs/system-map.md) | The generated map and the full pin table |
| [AGENTS.md](AGENTS.md) | The context file a code agent reads before touching the tree |
| [docs/product/](docs/product/) | The product specs: naming, first-run setup, model access, context access |
| [templates/agent-setup/](templates/agent-setup/) | The agent schema, the setup script, and three generic example agents |
| [docs/vision/design-brief.md](docs/vision/design-brief.md) | The living product brief: direction, not claims |
| [docs/adr/](docs/adr/) | The decision records, from the umbrella layout to the web app's context routes |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to work in the umbrella, and what belongs in a system instead |
| [SECURITY.md](SECURITY.md) | Where to report a vulnerability, privately |
| [TRADEMARKS.md](TRADEMARKS.md) | The name and mark note |

## License

This software is licensed under the MIT License. See [LICENSE](LICENSE).
The Vidoxlabs name and mark are trademarks of Vidoxlabs LLC. They are not covered by this repository's MIT license.
