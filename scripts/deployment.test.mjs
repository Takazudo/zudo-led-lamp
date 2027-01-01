import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkRemote, checkMain } from './deploy.mjs';

const sha = 'a'.repeat(40);
const version = { id: 'v1', annotations: { 'workers/message': 'zudo-led-lamp-docs ' + sha } };
const active = { version_id: 'v1', percentage: 100 };
const deployment = { source: 'api', versions: [active] };

test('accept current main and known single-version rollout', () => {
  checkMain(sha, sha);
  assert.equal(checkRemote(deployment, version), sha);
});
test('reject stale, conflicting or unidentified state', () => {
  assert.throws(() => checkMain('b'.repeat(40), sha));
  assert.throws(() => checkRemote(deployment, { ...version, id: 'v2' }));
  assert.throws(() => checkRemote(deployment, { id: 'v1' }));
  assert.throws(() => checkRemote({ ...deployment, source: 'dashboard' }, version));
  for (const versions of [[], [active, active], [{ ...active, percentage: 50 }]]) {
    assert.throws(() => checkRemote({ ...deployment, versions }, version));
  }
});
