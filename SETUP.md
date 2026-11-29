# Setup and maintainer checklist

Use [Run it](README.md#run-it) to set up a checkout and open a session. The
[operability table](docs/operability.md) gives the current status and evidence for each
part of the path. The [development timeline](docs/docs-timeline.md) records the initial
pull request stack.

## Check a pin update

1. Change each system in its own repository and land its change first.
2. Update the umbrella gitlinks to the intended revisions on the systems' default branches.
   Regenerate the manifest and maps with `npm run map`. The scheduled bump workflow can
   open a pull request for this step.
3. Run `npm run setup`, `npm run doctor`, `npm test`, and `npm run check`. Doctor should
   report seven passing systems. From `systems/bloom`, run `npm ci` and `npm run smoke`.
4. Open the pull request against `main`. Review the umbrella checks, all seven system
   tests, and the pinned smoke on its current head. Follow the squash and review rules in
   [AGENTS.md](AGENTS.md).

## First use with your own model route

Follow [Run it](README.md#run-it). Choose your autonomy level during setup. If you choose
an own-key route, enter the key through your operating system's credential prompt. Use
`bloom doctor` to confirm the route and run the first session in a folder you chose for testing.

## Actions and owner settings

- The scheduled pin bump runs without extra credentials. It can open a pull request
  because Actions has permission to create and approve pull requests. The default
  workflow permission is read. The workflow dispatches CI for its own pull request.
- If an organisation policy changes those permissions, the owner can restore workflow
  permission or continue to move the pins through ordinary pull requests.
- The owner decides whether to configure cross-repository dispatch or a dedicated bump
  credential. The scheduled bump works without either. The optional dispatch workflow
  is in [templates/notify-vivarium.yml](templates/notify-vivarium.yml).
- Changes to required checks, code owner settings, and the organisation profile are
  owner decisions. The release review still checks the full set of current jobs.

Source documentation changes flow to the documentation hub through its sync. Record
capability and evidence changes in the repository that owns them.
