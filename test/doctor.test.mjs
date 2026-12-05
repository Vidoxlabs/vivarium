import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { makeTree } from './helpers.mjs';
import { bloomSetupState, runDoctor, renderDoctor, systemTestVerdict } from '../scripts/lib/doctor.mjs';

// The fixture's submodules use file URLs so Git reads the same config on each platform.
// Git only clones those with the local
// transport allowed. Real clones use https URLs and never see this.
process.env.GIT_CONFIG_COUNT = '1';
process.env.GIT_CONFIG_KEY_0 = 'protocol.file.allow';
process.env.GIT_CONFIG_VALUE_0 = 'always';

// The fixture systems borrow the real config's names and URLs, read at run time, so the
// test adds no address of its own.
const realConfig = JSON.parse(fs.readFileSync(new URL('../systems.config.json', import.meta.url), 'utf8'));
const urlOf = (name) => realConfig.systems.find((system) => system.name === name).url;

const gitIn = (cwd, args) => execFileSync('git', ['-c', 'user.email=fixture', '-c', 'user.name=fixture', ...args], { cwd });

function systemRepo(files) {
  const root = makeTree(files);
  gitIn(root, ['init', '-q']);
  gitIn(root, ['add', '-A']);
  gitIn(root, ['commit', '-q', '-m', 'system fixture']);
  return { root, head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim() };
}

function umbrella({ systems }) {
  const config = {
    schema: 1,
    umbrella: 'vivarium',
    systems: systems.map(({ name, layer, role }) => ({
      name, path: `systems/${name}`, url: urlOf(name),
      branch: 'main', layer, role, owns: ['fixture']
    }))
  };
  const gitmodules = systems
    .map(({ name, repo }) => `[submodule "${name}"]\n\tpath = systems/${name}\n\turl = ${pathToFileURL(repo.root).href}`)
    .join('\n');
  const root = makeTree({ 'systems.config.json': JSON.stringify(config, null, 2), '.gitmodules': gitmodules + '\n' });
  gitIn(root, ['init', '-q']);
  gitIn(root, ['add', '-A']);
  for (const { name, repo } of systems) {
    execFileSync('git', ['update-index', '--add', '--cacheinfo', `160000,${repo.head},systems/${name}`], { cwd: root });
  }
  gitIn(root, ['commit', '-q', '-m', 'umbrella fixture']);
  for (const system of systems.filter((entry) => entry.init)) {
    execFileSync('git', ['submodule', 'update', '--init', `systems/${system.name}`], { cwd: root });
  }
  return root;
}

const packageJson = ({ version = '0.1.0', dependencies = {}, test = 'node --test' } = {}) =>
  JSON.stringify({ name: 'fixture', version, type: 'module', dependencies, scripts: { test } }, null, 2);

/** Answers with the exit status the test chooses per system name. */
function statusRunner(codes = new Map()) {
  return (command, args, options) => {
    const name = path.basename(options.cwd);
    return { status: codes.get(name) ?? 0, stdout: '', stderr: '' };
  };
}

function fixtureTree() {
  const seed = systemRepo({ 'package.json': packageJson({ version: '0.10.0' }) });
  const capillary = systemRepo({ 'package.json': packageJson({ version: '1.3.0' }) });
  const drosera = systemRepo({ 'package.json': packageJson({ version: '2.4.0' }) });
  const bloom = systemRepo({
    'package.json': packageJson({ version: '0.12.0', dependencies: { a: '1' } })
  });
  const root = umbrella({
    systems: [
      { name: 'seed', layer: 'floor', role: 'floor', repo: seed, init: true },
      { name: 'capillary', layer: 'peer', role: 'peer', repo: capillary, init: true },
      { name: 'drosera', layer: 'peer', role: 'peer', repo: drosera, init: false },
      { name: 'bloom', layer: 'composer', role: 'composer', repo: bloom, init: true }
    ]
  });
  return root;
}

test('the verdicts: pass, fail, skipped for missing dependencies, skipped for an uninitialized pin', () => {
  const root = fixtureTree();
  const runner = statusRunner(new Map([['seed', 0], ['capillary', 1]]));

  const pass = systemTestVerdict({ root, system: { name: 'seed', path: 'systems/seed' }, runner });
  assert.deepEqual(pass, { tests: 'pass', detail: '' });

  const fail = systemTestVerdict({ root, system: { name: 'capillary', path: 'systems/capillary' }, runner });
  assert.equal(fail.tests, 'fail');
  assert.match(fail.detail, /npm test exited with 1/);

  const noDeps = systemTestVerdict({ root, system: { name: 'bloom', path: 'systems/bloom' }, runner });
  assert.deepEqual(noDeps, { tests: 'skipped', detail: 'dependencies not installed; run npm run setup' });

  const notInitialized = systemTestVerdict({ root, system: { name: 'drosera', path: 'systems/drosera' }, runner });
  assert.deepEqual(notInitialized, { tests: 'skipped', detail: 'not initialized; run npm run setup' });
});

test('a system without a test script is skipped with its reason', () => {
  const root = makeTree({ 'systems/x/package.json': JSON.stringify({ name: 'x', version: '1.0.0', scripts: {} }) });
  const verdict = systemTestVerdict({ root, system: { name: 'x', path: 'systems/x' }, runner: statusRunner() });
  assert.deepEqual(verdict, { tests: 'skipped', detail: 'no test script' });
});

test('the doctor reports every pin, version, and test verdict, and bloom install state', () => {
  const root = fixtureTree();
  const runner = statusRunner(new Map([['seed', 0], ['capillary', 1]]));
  const report = runDoctor({ root, runner, log: () => {} });

  assert.equal(report.systems.length, 4);
  const byName = Object.fromEntries(report.systems.map((system) => [system.name, system]));
  assert.equal(byName.seed.version, '0.10.0');
  assert.equal(byName.capillary.version, '1.3.0');
  assert.match(byName.seed.pin, /^[0-9a-f]{7}$/);
  assert.equal(byName.seed.tests, 'pass');
  assert.equal(byName.capillary.tests, 'fail');
  assert.equal(byName.drosera.tests, 'skipped');
  assert.equal(byName.bloom.tests, 'skipped');
  assert.equal(report.bloom.installed, false);
  assert.equal(report.bloom.setupComplete, 'unknown');
  assert.equal(report.bloom.level, 'unknown');

  fs.mkdirSync(path.join(root, 'systems', 'bloom', 'node_modules'));
  const installed = runDoctor({ root, runner, log: () => {} });
  assert.equal(installed.bloom.installed, true);
  // A pinned bloom without a setup command says so, plainly and without inventing an answer.
  assert.equal(installed.bloom.setupComplete, 'not available at this pin');
});

test('the bloom setup state comes from bloom own command, and carries no persona text', () => {
  // A tree where bloom is installed and ships its setup command; the runner stands in
  // for the command itself, so no real bloom is invoked.
  const root = makeTree({
    'systems/bloom/package.json': JSON.stringify({ name: 'bloom', version: '0.12.0' }),
    'systems/bloom/bin/bloom.mjs': '',
  });
  fs.mkdirSync(path.join(root, 'systems', 'bloom', 'node_modules'));
  const runner = (command, args, options) => {
    assert.equal(args.at(-2), '--status');
    // bloom answers with pretty JSON over several lines; the doctor reads the whole body.
    return {
      status: 0,
      stdout: JSON.stringify({
        complete: true,
        reasons: [],
        policy: { level: 2, id: 'policy-one' },
        definition: { displayName: 'A very personal name', character: 'private words' },
        routes: [{ kind: 'local-model', label: 'On this machine', runnable: true }]
      }, null, 2) + '\n',
      stderr: ''
    };
  };
  const state = bloomSetupState({ root, systemPath: 'systems/bloom', runner });
  assert.deepEqual(
    { installed: state.installed, setupComplete: state.setupComplete, runnableRoute: state.runnableRoute, level: state.level },
    { installed: true, setupComplete: true, runnableRoute: true, level: 2 }
  );
  const text = JSON.stringify(state);
  assert.ok(!text.includes('personal name') && !text.includes('private words'), 'no persona text crosses the seam');
});

test('an unrunnable bloom answers with its level and its reason only', () => {
  const root = makeTree({
    'systems/bloom/package.json': JSON.stringify({ name: 'bloom', version: '0.12.0' }),
    'systems/bloom/bin/bloom.mjs': '',
  });
  fs.mkdirSync(path.join(root, 'systems', 'bloom', 'node_modules'));
  const runner = () => ({
    status: 1,
    stdout: JSON.stringify({
      complete: false,
      reasons: [{ code: 'no-runnable-route', detail: 'no provider is configured in the private config file' }],
      policy: null,
      routes: []
    }) + '\n',
    stderr: ''
  });
  const state = bloomSetupState({ root, systemPath: 'systems/bloom', runner });
  assert.equal(state.setupComplete, false);
  assert.equal(state.runnableRoute, false);
  assert.equal(state.level, 'none');
  assert.equal(state.detail, 'no-runnable-route');
});

test('the rendered report reads as lines and prints no local path', () => {
  const root = fixtureTree();
  const runner = statusRunner(new Map([['seed', 0], ['capillary', 1]]));
  const report = runDoctor({ root, runner, log: () => {} });
  const text = renderDoctor(report);

  assert.match(text, /tests: pass/);
  assert.match(text, /tests: fail/);
  assert.match(text, /tests: skipped/);
  assert.match(text, /installed: no/);
  assert.match(text, /setup complete: unknown/);
  assert.match(text, /4 systems: 1 pass, 1 fail, 2 skipped/);
  assert.ok(!text.includes(root), 'the report never prints a local path');
  assert.ok(!text.includes(process.env.HOME ?? '/nope'), 'the report never prints a home path');
});

test('the doctor JSON shape is stable for tools that read it', () => {
  const root = fixtureTree();
  const report = runDoctor({ root, runner: statusRunner(new Map([['seed', 0], ['capillary', 1]])), log: () => {} });
  const parsed = JSON.parse(JSON.stringify(report));
  assert.equal(parsed.schema ?? 1, 1);
  assert.deepEqual(Object.keys(parsed.systems[0]), ['name', 'pin', 'version', 'tests', 'detail']);
  assert.deepEqual(Object.keys(parsed.bloom), ['installed', 'setupComplete', 'runnableRoute', 'level', 'detail']);
  assert.equal(typeof parsed.node.version, 'string');
  assert.equal(typeof parsed.node.satisfies, 'boolean');
});
