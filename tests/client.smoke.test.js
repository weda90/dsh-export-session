import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('package.json is a valid dual-face DSH plugin manifest', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.ok(pkg.name, 'package.json must declare a name');
  assert.ok(pkg.version, 'package.json must declare a version');
  assert.ok(pkg.dsh, 'package.json must declare a dsh block');
  assert.ok(pkg.dsh.bundle, 'dsh.bundle must declare the host entry');
  assert.strictEqual(pkg.dsh.bundle.main, 'lib/index.js');
  assert.ok(pkg.dsh.client, 'dsh.client must declare the web client');
  assert.strictEqual(pkg.dsh.client.platform, 'web');
  assert.strictEqual(pkg.dsh.client.immediately, true);
  assert.ok(Array.isArray(pkg.files) && pkg.files.includes('lib/**'), 'files must include the lib/** glob');
  assert.ok(pkg.scripts?.['bundle:client'], 'scripts.bundle:client must exist');
  assert.ok(pkg.scripts?.check, 'scripts.check must exist');
});

test('cordis.patch.yml registers the plugin bundle', () => {
  const yml = read('cordis.patch.yml');
  assert.ok(yml.includes('bundle'), 'cordis.patch.yml must reference a bundle');
  assert.ok(yml.includes('lib/index.js'), 'cordis.patch.yml must point at the host entry');
});

test('lib/client.js exists and is a generated bundle', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'lib/client.js')), 'lib/client.js must be committed');
  const client = read('lib/client.js');
  assert.ok(client.length > 0, 'lib/client.js must be non-empty');
  assert.ok(client.includes('GENERATED'), 'lib/client.js must carry a GENERATED header');
  assert.ok(client.includes('dsh-session-export'), 'lib/client.js must identify the plugin');
});

test('scripts/check.mjs runs clean when lib/client.js is current', () => {
  const result = execFileSync(process.execPath, ['scripts/check.mjs'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.ok(/check: ok/.test(result), `check.mjs should report ok, got: ${result}`);
});

test('scripts/bundle-client.mjs regenerates lib/client.js from lib/client/src', () => {
  const before = read('lib/client.js');
  execFileSync(process.execPath, ['scripts/bundle-client.mjs'], { cwd: ROOT, encoding: 'utf8' });
  const after = read('lib/client.js');
  assert.ok(after.length > 0, 'bundle:client must produce a non-empty lib/client.js');
  assert.ok(after.includes('Export'), 'bundled client must contain the dummy Export button');
  // Restore the committed bundle so the tree is left as bundle-client produced it.
  fs.writeFileSync(path.join(ROOT, 'lib/client.js'), before);
});
