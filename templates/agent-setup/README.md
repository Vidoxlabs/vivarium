# Agent setup templates

Status: the three examples and the schema follow the `agent.template` contract seed ships
(implemented in seed, exercised by its tests); bloom renders the setup script in its
terminal (implemented in bloom), and the umbrella's check holds the two setup scripts
byte-identical. The examples are templates: no personal details, no keys, no endpoints,
and no autonomy level a running agent could hold.

## What is here

| File | What it is |
| --- | --- |
| `agent.schema.json` | A JSON Schema (draft 2020-12) for one agent template, in the closed shape seed's `agent.template` contract defines: identity and job in the person's words, suggested workflow style, route kinds with labels, a tool scope of seed-grammar tool ids, and display-only instructions |
| `setup-script.json` | The eight setup screens as data, in order, each with its choices and the setting where the answer is changed later; byte-identical to the copy bloom ships |
| `planner.json`, `builder.json`, `researcher.json` | Three generic example templates that validate against the schema |
| `README.md` | This page |

## These are examples, not agents

The three example templates are generic: a planner, a builder, a researcher. They show
the shape and nothing else. `autonomy` is the literal placeholder `"chosen-in-setup"`,
which a template must carry and a definition must never: the person picks a level in
setup, and the level they pick is recorded in the autonomy policy record, referenced by
their agent definition (seed's contract, implemented). A person's own agents live in
their user data, on their machine, never in a repository. This repository ships only
these templates.

## The autonomy rule, in one paragraph

No template and no definition holds a level: the schema requires the placeholder in a
template, seed's definition contract refuses the placeholder anywhere and holds a policy
reference instead, and seed's autonomy policy record requires an explicit level from 1
to 5 with no default anywhere. `npm test` fails if a `default` keyword appears in the
schema, if an example carries a level a running agent could hold, or if an example's
tool scope fails seed's tool grammar. An agent therefore cannot start until a person
picks a level, and every later question the agent asks quotes the setting that caused it
([ADR-0003](../../docs/adr/0003-first-run-setup-and-no-default-autonomy.md)).

## Which parts of JSON Schema are checked

`scripts/lib/agent-setup.mjs` implements a documented subset with Node built-ins only: `type`,
`required`, `properties`, `additionalProperties`, `items`, `enum`, `const`, `pattern`,
`minLength`, `maxLength`, `minItems`, `maxItems`, `minimum`, `maximum`, `oneOf`, and local
`$ref` into `#/$defs/`. Anything outside that subset is not validated, so the schema here does
not use it. The module header lists what is unsupported and why.

## Adding a template

1. Copy the closest example and change the identity fields: `template`, `displayName`,
   `character`, `job`.
2. Leave `autonomy` as `"chosen-in-setup"`. A template never chooses for the person.
3. Keep `modelRoutes` to route kinds and labels. No keys, no endpoints, no account names.
4. Keep every `toolScope` id inside seed's tool grammar, and every instruction display-only.
5. Run `npm test`. A template that fails validation or the grammar is not committed.

## Using the setup script

`setup-script.json` is the whole first-run flow as data: eight steps, each with an `id`, a
`title`, an `explanationKey` for translation, the `explanation` copy itself, the `choices`, and
a `changeLaterAt` path. The setup screen renders the step, writes the answer under
`setup.answers`, and shows the `changeLaterAt` path as the Change link on the review screen.
bloom ships a byte-identical copy at its pin; the umbrella's `npm run check` fails if the two
drift. The prose version of the same eight screens is
[`docs/product/first-run-setup.md`](../../docs/product/first-run-setup.md).
