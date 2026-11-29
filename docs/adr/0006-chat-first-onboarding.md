# 0006 — Chat-first onboarding

- **Status** Proposed
- **Date** 2026-11-29
- **Decided by** the owner for the product direction. The technical choices below are `specified`.
- **Amends** [ADR-0003](0003-first-run-setup-and-no-default-autonomy.md) on when the eight steps are required.

## Context

The pinned Bloom requires a person to finish setup before their first workspace turn. The
29 November 2026 owner brief calls for a usable starter agent with at most one click and
optional personalization in the chat. Putting every choice before the first turn makes it
hard to experience the workspace before deciding how to use it.

## Decision

Open the workspace into a chat with Guide. Bloom can check a local model route declared in
its launch settings. Discovery stays on the machine and sends no credentials or user content.
The workspace offers a manual local connection and a discovery off switch. The owner chose
**Use declared local routes (Recommended)** in the 29 November 2026 onboarding discussion.
When there is no model, show a labelled scripted demo and a **Connect a model** action.
The current cloud route stays in the terminal and the browser does not take a key.

Guide uses an explicit starter policy. It can read within a folder the person opened, and
needs approval for writes and commands. Spend and credential access always ask. External
actions cannot execute under starter safety. Selecting a level replaces the starter policy
with the person's explicit choice. The autonomy picker continues to start empty.

Guide offers personalization one question at a time with skip, pause, and resume. The
existing eight steps remain reachable as advanced setup. The [first-run product spec](../product/first-run-setup.md)
sets out the behavior and migration cases.

## Consequences

Bloom needs to distinguish a starter chat, the scripted demo, and a person's configured
workspace. The starter policy needs a distinct origin in Seed and scope enforcement in
Bloom. Existing users can continue with their current settings, and partial setup can resume
without blocking the first chat. The product reports which mode is in use.

## Alternatives

**Start with a chat-only agent.** This permits immediate use but prevents the starter from
reading a folder even after someone opens it. Scoped read access is part of the starter
policy.

**Probe bundled service defaults.** This makes probing work without a declared route.
Requiring the person to declare the route keeps the call predictable and leaves the demo
available immediately.

**Bundle a model.** This increases the install and hardware requirements. The scripted demo
provides a walk-through, and a user can connect a local model when they need inference.

## Changes

| Date | Change | By |
| --- | --- | --- |
| 2026-11-29 | Specify chat-first onboarding and a distinct starter policy | |
