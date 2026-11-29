import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

import { git } from './git.mjs';
import { readConfig } from './config.mjs';

/**
 * The Node floor, kept in step with `engines.node` in package.json (a test holds the tie).
 */
export const MINIMUM_NODE = [22, 13];

/**
 * @param {string} text a version like "22.13.1" or "v22.13.1"
 * @returns {number[] | null} the numeric parts, or null when unreadable
 */
export function parseNodeVersion(text) {
  const match = /^v?(\d+)\.(\d+)(?:\.(\d+))?/.exec(String(text ?? '').trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)];
}

/**
 * @param {string} versionText the running Node's version
 * @param {number[]} [minimum] major and minor floor
 * @returns {boolean}
 */
export function nodeSatisfies(versionText, minimum = MINIMUM_NODE) {
  const parsed = parseNodeVersion(versionText);
  if (!parsed) return false;
  const [major, minor] = parsed;
  const [needMajor, needMinor] = minimum;
  return major > needMajor || (major === needMajor && minor >= needMinor);
}

/**
 * The dependency names one pinned system declares, [] when it declares none.
 * @param {string} root the umbrella root
 * @param {string} systemPath the system's repository-relative path
 * @returns {string[]}
 */
export function systemDependencies(root, systemPath) {
  const file = path.join(root, ...systemPath.split('/'), 'package.json');
  if (!fs.existsSync(file)) return [];
  try {
    const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Object.keys(pkg.dependencies ?? {});
  } catch {
    return [];
  }
}

/**
 * @param {string} root the umbrella root
 * @param {string} systemPath the system's repository-relative path
 * @returns {boolean} whether the system's dependencies are installed
 */
export function dependenciesInstalled(root, systemPath) {
  const modules = path.join(root, ...systemPath.split('/'), 'node_modules');
  return fs.existsSync(modules);
}

/**
 * Run npm in a system directory. npm is a command shim on Windows, and spawning a shim
 * there needs the shell; everywhere else the direct spawn is the honest one.
 * @param {{
 *   runner?: (command: string, args: string[], options: { cwd: string, shell?: boolean }) => { status: number | null, stdout: string, stderr: string },
 *   args: string[],
 *   cwd: string,
 *   platform?: string
 * }} input
 */
export function runNpm({ runner = spawnSync, args, cwd, platform = process.platform }) {
  const options = platform === 'win32' ? { cwd, shell: true } : { cwd };
  return runner('npm', args, options);
}

/**
 * The one command a person runs after cloning. Checks Node, brings every submodule to its
 * recorded commit, installs the dependencies of the systems that have any, and prints the
 * next step. It needs no key, and running it again changes nothing: the submodule update
 * is a no-op at the gitlink and npm install is a no-op when its tree is current.
 *
 * @param {{
 *   root: string,
 *   runner?: (command: string, args: string[], options: { cwd: string, shell?: boolean }) => { status: number | null, stdout: string, stderr: string },
 *   log?: (line: string) => void
 * }} input
 * @returns {{ ok: boolean, reason?: string, installed: string[], next: string }}
 */
export function runSetup({ root, runner = spawnSync, log = () => {} }) {
  if (!nodeSatisfies(process.versions.node)) {
    return {
      ok: false,
      reason: `Node ${process.versions.node} is too old; install 22.13 or newer and run setup again.`,
      installed: [],
      next: ''
    };
  }
  log(`node ${process.versions.node} (needs 22.13 or newer)`);
  const config = readConfig(root);
  const update = git(['submodule', 'update', '--init', '--recursive'], { cwd: root, allowFailure: true });
  if (!update.ok) {
    return {
      ok: false,
      reason: 'git submodule update failed; run it again to see git\'s own message.',
      installed: [],
      next: ''
    };
  }
  log(`submodules: every system brought to its recorded commit`);
  const installed = [];
  for (const system of config.systems) {
    if (systemDependencies(root, system.path).length === 0) continue;
    const result = runNpm({ runner, args: ['install', '--package-lock=false'], cwd: path.join(root, ...system.path.split('/')) });
    if (result.status !== 0) {
      return {
        ok: false,
        reason: `npm install failed for ${system.name}; run setup again to retry.`,
        installed,
        next: ''
      };
    }
    installed.push(system.name);
    log(`${system.name}: dependencies installed`);
  }
  const next = [
    'next: npm run doctor reports every system, its pin, and whether its own tests pass',
    'then: run bloom\'s scripted demo — see "Run it" in README.md'
  ].join('\n');
  log(next);
  return { ok: true, installed, next };
}
