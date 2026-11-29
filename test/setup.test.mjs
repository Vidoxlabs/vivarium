import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { makeTree } from './helpers.mjs';
import { MINIMUM_NODE, nodeSatisfies, parseNodeVersion, runNpm, runSetup, systemDependencies } from '../scripts/lib/setup.mjs';

// The fixture's submodules use file URLs so Git reads the same config on each platform.
// Git only clones those with the local
// transport allowed. Real clones use https URLs and never see this. Env-based config
// reaches every git the fixture and the setup lib spawn; repo-local config would not.
process.env.GIT_CONFIG_COUNT = '1';
process.env.GIT_CONFIG_KEY_0 = 'protocol.file.allow';
process.env.GIT_CONFIG_VALUE_0 = 'always';

// The fixture systems borrow the real config's names and URLs, read at run time, so the
// test adds no address of its own.
const realConfig = JSON.parse(fs.readFileSync(new URL('../systems.config.json', import.meta.url), 'utf8'));
const urlOf = (name) => realConfig.systems.find((system) => system.name === name).url;

const gitIn = (cwd, args) => execFileSync('git', ['-c', 'user.email=fixture', '-c', 'user.name=fixture', ...args], { cwd });

/** A committed repository holding the given files; returns its root and head. */
function systemRepo(files) {
  const root = makeTree(files);
  gitIn(root, ['init', '-q']);
  gitIn(root, ['add', '-A']);
  gitIn(root, ['commit', '-q', '-m', 'system fixture']);
  return { root, head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim() };
}

/**
 * An umbrella with gitlinks for the given systems. `init: true` systems are materialized;
 * the others stay as bare gitlinks, the state a fresh clone has before setup.
 */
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

/** Records every call; answers with the exit code the test chooses per system name. */
function recordingRunner(codes = new Map()) {
  const calls = [];
  const runner = (command, args, options) => {
    calls.push({ command, args: [...args], cwd: options.cwd });
    const name = path.basename(options.cwd);
    return { status: codes.get(name) ?? 0, stdout: '', stderr: '' };
  };
  return { runner, calls };
}

test('node versions parse and compare against the floor', () => {
  assert.deepEqual(parseNodeVersion('22.13.1'), [22, 13, 1]);
  assert.deepEqual(parseNodeVersion('v24.1.0'), [24, 1, 0]);
  assert.equal(parseNodeVersion('not-a-version'), null);
  assert.ok(nodeSatisfies('22.13.0'));
  assert.ok(nodeSatisfies('24.0.1'));
  assert.ok(!nodeSatisfies('22.12.9'));
  assert.ok(!nodeSatisfies('nope'));
  const [major, minor] = MINIMUM_NODE;
  const engines = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).engines.node;
  assert.match(engines, new RegExp(`^>=${major}\\.${minor}`));
});

test('a system declares its dependencies, or none', () => {
  const root = makeTree({
    'with/package.json': packageJson({ dependencies: { a: '1' } }),
    'without/package.json': packageJson()
  });
  assert.deepEqual(systemDependencies(root, 'with'), ['a']);
  assert.deepEqual(systemDependencies(root, 'without'), []);
  assert.deepEqual(systemDependencies(root, 'missing'), []);
});

test('npm runs through the shell only where npm is a command shim', () => {
  const calls = [];
  const runner = (command, args, options) => {
    calls.push({ command, args: [...args], options: { ...options } });
    return { status: 0, stdout: '', stderr: '' };
  };
  runNpm({ runner, args: ['test'], cwd: 'systems-here', platform: 'win32' });
  runNpm({ runner, args: ['test'], cwd: 'systems-here', platform: 'darwin' });
  assert.equal(calls[0].command, 'npm');
  assert.deepEqual(calls[0].options, { cwd: 'systems-here', shell: true });
  assert.deepEqual(calls[1].options, { cwd: 'systems-here' });
});

test('setup brings every system to its pin, installs only what has dependencies, and prints the next step', () => {
  const seed = systemRepo({ 'package.json': packageJson({ version: '0.10.0' }) });
  const bloom = systemRepo({
    'package.json': packageJson({ version: '0.12.0', dependencies: { '@vidoxlabs/seed': '1.0.0' } })
  });
  const drosera = systemRepo({ 'package.json': packageJson({ version: '2.4.0' }) });
  const root = umbrella({
    systems: [
      { name: 'seed', layer: 'floor', role: 'floor', repo: seed, init: true },
      { name: 'drosera', layer: 'peer', role: 'peer', repo: drosera, init: false },
      { name: 'bloom', layer: 'composer', role: 'composer', repo: bloom, init: true }
    ]
  });
  const { runner, calls } = recordingRunner();
  const lines = [];
  const result = runSetup({ root, runner, log: (line) => lines.push(line) });

  assert.equal(result.ok, true);
  assert.deepEqual(result.installed, ['bloom']);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].command, 'npm');
  assert.deepEqual(calls[0].args, ['install', '--package-lock=false']);
  assert.ok(calls[0].cwd.endsWith('bloom'));
  assert.ok(lines.some((line) => line.startsWith('next: npm start')));
  // Every gitlink is materialized after setup, including the one that started bare.
  const status = execFileSync('git', ['submodule', 'status'], { cwd: root, encoding: 'utf8' });
  assert.ok(!/^-/.test(status.trim().split('\n')[0]) || !status.split('\n').some((line) => line.startsWith('-')));
  // Setup never modifies a tracked file inside a system.
  for (const system of ['seed', 'bloom']) {
    const dirt = execFileSync('git', ['status', '--porcelain'], {
      cwd: path.join(root, 'systems', system), encoding: 'utf8', stderr: ['ignore']
    });
    assert.equal(dirt.trim(), '');
  }
});

test('setup reports a failed install instead of claiming success', () => {
  const seed = systemRepo({ 'package.json': packageJson() });
  const bloom = systemRepo({ 'package.json': packageJson({ dependencies: { a: '1' } }) });
  const root = umbrella({
    systems: [
      { name: 'seed', layer: 'floor', role: 'floor', repo: seed, init: true },
      { name: 'bloom', layer: 'composer', role: 'composer', repo: bloom, init: true }
    ]
  });
  const { runner } = recordingRunner(new Map([['bloom', 1]]));
  const result = runSetup({ root, runner, log: () => {} });
  assert.equal(result.ok, false);
  assert.match(result.reason ?? '', /npm install failed for bloom/);
});

test('setup is idempotent: a second run finds nothing to change', () => {
  const seed = systemRepo({ 'package.json': packageJson() });
  const bloom = systemRepo({ 'package.json': packageJson({ dependencies: { a: '1' } }) });
  const root = umbrella({
    systems: [
      { name: 'seed', layer: 'floor', role: 'floor', repo: seed, init: true },
      { name: 'bloom', layer: 'composer', role: 'composer', repo: bloom, init: true }
    ]
  });
  const first = recordingRunner();
  const second = recordingRunner();
  assert.equal(runSetup({ root, runner: first.runner, log: () => {} }).ok, true);
  const before = execFileSync('git', ['submodule', 'status'], { cwd: root, encoding: 'utf8' });
  assert.equal(runSetup({ root, runner: second.runner, log: () => {} }).ok, true);
  const after = execFileSync('git', ['submodule', 'status'], { cwd: root, encoding: 'utf8' });
  assert.equal(after, before);
  assert.equal(second.calls.length, 1); // npm install stays a no-op, so exactly one call again
});
