import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

import { submoduleStatus } from './git.mjs';
import { readConfig } from './config.mjs';
import { dependenciesInstalled, nodeSatisfies, runNpm, systemDependencies } from './setup.mjs';

/** The one system whose extra state the doctor reports: the composer, bloom. */
const COMPOSER = 'bloom';

/**
 * @param {string} root the umbrella root
 * @param {string} systemPath the system's repository-relative path
 * @param {string} field a package.json field
 * @returns {unknown} the field's value, or undefined when unreadable
 */
function packageField(root, systemPath, field) {
  const file = path.join(root, ...systemPath.split('/'), 'package.json');
  if (!fs.existsSync(file)) return undefined;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))[field];
  } catch {
    return undefined;
  }
}

/**
 * @param {string} root the umbrella root
 * @param {string} systemPath the system's repository-relative path
 * @returns {boolean} whether the pinned system has an initialized working tree
 */
function initialized(root, systemPath) {
  return fs.existsSync(path.join(root, ...systemPath.split('/'), 'package.json'));
}

/**
 * Run one system's own test command and report a verdict. Never echoes the test output:
 * a test can print local paths, and the doctor reports state, not logs.
 *
 * @param {{
 *   root: string,
 *   system: { name: string, path: string },
 *   runner?: (command: string, args: string[], options: { cwd: string, shell?: boolean }) => { status: number | null, stdout: string, stderr: string },
 *   platform?: string
 * }} input
 * @returns {{ tests: 'pass' | 'fail' | 'skipped', detail: string }}
 */
export function systemTestVerdict({ root, system, runner = spawnSync, platform = process.platform }) {
  if (!initialized(root, system.path)) {
    return { tests: 'skipped', detail: 'not initialized; run npm run setup' };
  }
  if (systemDependencies(root, system.path).length > 0 && !dependenciesInstalled(root, system.path)) {
    return { tests: 'skipped', detail: 'dependencies not installed; run npm run setup' };
  }
  const script = packageField(root, system.path, 'scripts');
  if (!script || typeof script.test !== 'string') {
    return { tests: 'skipped', detail: 'no test script' };
  }
  const result = runNpm({ runner, args: ['test'], cwd: path.join(root, ...system.path.split('/')), platform });
  return result.status === 0
    ? { tests: 'pass', detail: '' }
    : { tests: 'fail', detail: `npm test exited with ${result.status}` };
}

/**
 * The pinned-tree report: per system, its pin, its version, and whether its own tests pass
 * at that pin. For bloom it adds the install state and, once the pinned bloom grows a setup
 * command, the setup state. Nothing here prints an endpoint, a key, or a path outside the
 * repository's own layout.
 *
 * @param {{
 *   root: string,
 *   runner?: (command: string, args: string[], options: { cwd: string, encoding?: string }) => { status: number | null, stdout: string, stderr: string },
 *   log?: (line: string) => void
 * }} input
 * @returns {{
 *   node: { version: string, satisfies: boolean },
 *   systems: Array<{ name: string, pin: string, version: string, tests: string, detail: string }>,
 *   bloom: { installed: boolean, setup: string } | null
 * }}
 */
export function runDoctor({ root, runner = spawnSync, log = () => {} }) {
  const config = readConfig(root);
  const status = submoduleStatus(root);
  const systems = [];
  for (const system of config.systems) {
    const entry = status.find((item) => item.path === system.path);
    const pin = entry ? entry.commit.slice(0, 7) : 'unpinned';
    const version = String(packageField(root, system.path, 'version') ?? 'unknown');
    const verdict = entry && entry.state !== '-'
      ? systemTestVerdict({ root, system, runner })
      : { tests: 'skipped', detail: 'not initialized; run npm run setup' };
    systems.push({ name: system.name, pin, version, ...verdict });
  }
  const bloomSystem = config.systems.find((system) => system.name === COMPOSER);
  const bloom = bloomSystem
    ? {
        installed: initialized(root, bloomSystem.path)
          ? dependenciesInstalled(root, bloomSystem.path)
          : false,
        setup: 'not available at this pin'
      }
    : null;
  const report = {
    node: { version: process.versions.node, satisfies: nodeSatisfies(process.versions.node) },
    systems,
    bloom
  };
  log(renderDoctor(report));
  return report;
}

/**
 * Render the report as lines a person reads. No endpoint, key, or local path appears.
 * @param {ReturnType<typeof runDoctor>} report
 * @returns {string}
 */
export function renderDoctor(report) {
  const lines = ['vivarium doctor — the pinned tree, as it stands on this machine'];
  lines.push(`node ${report.node.version} (needs 22.13 or newer): ${report.node.satisfies ? 'ok' : 'too old'}`);
  lines.push('');
  lines.push('systems, at their pins:');
  const width = Math.max(...report.systems.map((system) => system.name.length));
  for (const system of report.systems) {
    lines.push(
      `  ${system.name.padEnd(width)}  pin ${system.pin}  version ${system.version}  tests: ${system.tests}` +
        (system.detail ? `  (${system.detail})` : '')
    );
    if (report.bloom && system.name === COMPOSER) {
      lines.push(`    installed: ${report.bloom.installed ? 'yes' : 'no'}  setup: ${report.bloom.setup}`);
    }
  }
  const count = (value) => report.systems.filter((system) => system.tests === value).length;
  lines.push('');
  lines.push(`${report.systems.length} systems: ${count('pass')} pass, ${count('fail')} fail, ${count('skipped')} skipped`);
  return lines.join('\n');
}
