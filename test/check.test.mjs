import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { runChecks } from '../scripts/lib/check.mjs';
import { indexGitlink } from '../scripts/lib/git.mjs';
import { gitTree } from './helpers.mjs';

const config = JSON.parse(fs.readFileSync(new URL('../systems.config.json', import.meta.url), 'utf8'));
config.systems = config.systems.filter(({ name }) => ['seed', 'bloom'].includes(name));

const seedPin = 'a'.repeat(40);
const stalePin = 'b'.repeat(40);
const bloomPin = 'c'.repeat(40);

function stagePin(root, name, pin) {
  execFileSync('git', ['update-index', '--add', '--cacheinfo', `160000,${pin},systems/${name}`], { cwd: root });
}

function pinFixture(t, pkg = {}) {
  const root = gitTree({
    'systems.config.json': JSON.stringify(config),
    '.gitmodules': config.systems.map(({ path, url, branch }) =>
      `[submodule "${path}"]\n\tpath = ${path}\n\turl = ${url}\n\tbranch = ${branch}\n`
    ).join(''),
    'scripts/scrub-needles.json': JSON.stringify({ tokenSha256: [], patterns: [] })
  });
  t.after(() => fs.rmSync(path.dirname(root), { recursive: true, force: true }));
  stagePin(root, 'seed', seedPin);
  stagePin(root, 'bloom', bloomPin);
  fs.mkdirSync(path.join(root, 'systems', 'seed'), { recursive: true });
  const bloomDir = path.join(root, 'systems', 'bloom');
  fs.mkdirSync(bloomDir, { recursive: true });
  fs.writeFileSync(path.join(bloomDir, 'package.json'), JSON.stringify(pkg));
  return root;
}

test('the umbrella check reports a stale dependency even when a second declaration agrees', (t) => {
  const root = pinFixture(t, {
    dependencies: { '@vidoxlabs/seed': `github:Vidoxlabs/seed#${stalePin}` },
    optionalDependencies: { 'other-seed': `github:Vidoxlabs/seed#${seedPin}` }
  });
  const { findings } = runChecks({ root });
  assert.deepEqual(findings.filter(({ rule }) => rule === 'dependency-pin'), [{
    file: 'systems/bloom/package.json',
    line: 0,
    rule: 'dependency-pin',
    message: `bloom imports seed at ${stalePin}, but Vivarium pins seed at ${seedPin}`
  }]);
});

test('the umbrella check accepts matching pins and ignores systems it does not pin', (t) => {
  const root = pinFixture(t, {
    dependencies: {
      '@vidoxlabs/seed': `github:Vidoxlabs/seed#${seedPin.slice(0, 7)}`,
      '@vidoxlabs/drosera': `github:Vidoxlabs/drosera#${stalePin}`
    }
  });
  const { findings } = runChecks({ root });
  assert.deepEqual(findings.filter(({ rule }) => rule === 'dependency-pin'), []);
});

test('the recorded gitlink is read from the index after staging a pin move', (t) => {
  const root = pinFixture(t);
  execFileSync('git', ['-c', 'user.email=fixture', '-c', 'user.name=fixture', 'commit', '-q', '-m', 'pin fixture'], { cwd: root });
  stagePin(root, 'seed', stalePin);
  assert.equal(indexGitlink(root, 'systems/seed'), stalePin);
});
