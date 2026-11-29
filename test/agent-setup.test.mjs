import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { defaultsIn, readSetupSteps, validate } from '../scripts/lib/agent-setup.mjs';
import { REPO_ROOT } from '../scripts/lib/paths.mjs';

const DIR = path.join(REPO_ROOT, 'templates', 'agent-setup');
const schema = JSON.parse(fs.readFileSync(path.join(DIR, 'agent.schema.json'), 'utf8'));
const setupScript = JSON.parse(fs.readFileSync(path.join(DIR, 'setup-script.json'), 'utf8'));

const examples = ['planner', 'builder', 'researcher'].map((name) => ({
  name,
  document: JSON.parse(fs.readFileSync(path.join(DIR, `${name}.json`), 'utf8'))
}));

// The pinned seed's grammar is the authority for tool ids. A fresh clone without its
// submodules skips this check; the umbrella's own health check reports the missing
// submodule, and CI always runs with every system present.
const seedToolId = path.join(REPO_ROOT, 'systems', 'seed', 'src', 'tool-id.mjs');
const grammarAvailable = fs.existsSync(seedToolId);

test('every example template validates against the schema', () => {
  for (const { name, document } of examples) {
    const violations = validate(schema, document);
    assert.deepEqual(violations, [], `${name} does not validate`);
    assert.equal(document.schema, 1);
    assert.equal(document.kind, 'agent.template');
  }
});

test('the schema requires the placeholder autonomy and declares no default anywhere', () => {
  assert.ok(schema.required.includes('autonomy'));
  assert.equal(schema.properties.autonomy.const, 'chosen-in-setup');
  assert.deepEqual(defaultsIn(schema), []);
  assert.ok(!JSON.stringify(schema).includes('"default"'));
});

test('every example leaves the autonomy level to the person', () => {
  for (const { name, document } of examples) {
    assert.equal(document.autonomy, 'chosen-in-setup', name);
  }
});

test('a level a running agent could hold is refused in a template', () => {
  const document = JSON.parse(JSON.stringify(examples[0].document));
  document.autonomy = { level: 3 };
  assert.equal(validate(schema, document).length, 1, 'an object autonomy fails the const');
  document.autonomy = 3;
  assert.equal(validate(schema, document).length, 1, 'a bare number fails the const');
  document.autonomy = null;
  assert.equal(validate(schema, document).length, 1, 'null fails the const');
});

test('a key is not a route: modelRoutes carries a kind and a label only', () => {
  const document = JSON.parse(JSON.stringify(examples[0].document));
  document.modelRoutes[0] = { kind: 'api-key', label: 'Mine', key: 'placed-at-runtime' };
  const violations = validate(schema, document);
  assert.ok(violations.some((violation) => violation.message.includes('not an allowed property')));
});

test('a field that would hold a credential is refused by the closed shape', () => {
  const document = JSON.parse(JSON.stringify(examples[0].document));
  document.apiKey = 'placed-at-runtime';
  assert.ok(validate(schema, document).some((violation) => violation.path.endsWith('apiKey')));
  document.toolScope = ['repo.shell'];
  assert.ok(validate(schema, document).length >= 1, 'a two-segment id fails the grammar shape');
});

test('every tool scope id passes the pinned seed grammar', { skip: !grammarAvailable && 'the seed submodule is not initialized' }, async () => {
  const { parseToolId } = await import(`file://${seedToolId}`);
  for (const { name, document } of examples) {
    for (const id of document.toolScope) {
      assert.doesNotThrow(() => parseToolId(id), `${name} carries an id outside the grammar: ${id}`);
    }
  }
});

test('the setup script shipped here is the copy the pinned bloom renders', { skip: !fs.existsSync(path.join(REPO_ROOT, 'systems', 'bloom', 'src', 'setup', 'setup-script.json')) && 'the bloom submodule is not initialized' }, () => {
  const here = fs.readFileSync(path.join(DIR, 'setup-script.json'));
  const shipped = fs.readFileSync(path.join(REPO_ROOT, 'systems', 'bloom', 'src', 'setup', 'setup-script.json'));
  assert.ok(here.equals(shipped), 'the two setup scripts differ byte for byte');
});

test('setup lists the eight steps in order, each with a change-later path', () => {
  const steps = readSetupSteps(setupScript);
  assert.deepEqual(
    steps.map((step) => step.id),
    ['welcome', 'model-routes', 'workflow-style', 'autonomy', 'questions', 'context-routes', 'first-agent', 'review']
  );
  for (const step of steps) {
    assert.ok(step.changeLaterAt.startsWith('settings.'), step.id);
    assert.ok(step.explanationKey.startsWith('setup.'), step.id);
    assert.ok(step.choices.length > 0, step.id);
  }
});

test('the autonomy step offers five levels and preselects none', () => {
  const step = setupScript.steps.find((item) => item.id === 'autonomy');
  assert.deepEqual(step.choices.map((choice) => choice.value), [1, 2, 3, 4, 5]);
  assert.ok(!('selected' in step));
  assert.ok(!('default' in step));
});

test('the setup script names no secret and no endpoint', () => {
  const text = JSON.stringify(setupScript);
  assert.ok(!/(?:sk-|ghp_|gho_|github_pat_|AKIA|AIza|xox[bp]-)/.test(text));
  assert.ok(!text.includes('http://'));
});
